import { matchMerchantProfile, normalizeDisplayName, slugifyMerchant } from '../data/merchants'
import type {
  Frequency,
  ParsedSmsEvent,
  PaymentRail,
  RawSmsInput,
  SmsEventType,
} from '../types/mandate'

const BANK_SENDER_MAP: Array<{ pattern: RegExp; issuer: string }> = [
  { pattern: /HDFC/i, issuer: 'HDFC Bank' },
  { pattern: /ICICI/i, issuer: 'ICICI Bank' },
  { pattern: /SBICRD/i, issuer: 'SBI Card' },
  { pattern: /SBI/i, issuer: 'State Bank of India' },
  { pattern: /AXIS/i, issuer: 'Axis Bank' },
  { pattern: /KOTAK/i, issuer: 'Kotak Mahindra Bank' },
  { pattern: /IDFC/i, issuer: 'IDFC FIRST Bank' },
  { pattern: /INDUS/i, issuer: 'IndusInd Bank' },
  { pattern: /YESBNK|YESB/i, issuer: 'Yes Bank' },
  { pattern: /FEDBNK|FEDER/i, issuer: 'Federal Bank' },
  { pattern: /PNB/i, issuer: 'Punjab National Bank' },
  { pattern: /BOB/i, issuer: 'Bank of Baroda' },
  { pattern: /CANBNK|CANAR/i, issuer: 'Canara Bank' },
  { pattern: /AMEX/i, issuer: 'American Express' },
  { pattern: /PHONPE|PHONEPE/i, issuer: 'PhonePe' },
  { pattern: /GPAY|GOOGLE/i, issuer: 'Google Pay' },
  { pattern: /PAYTM/i, issuer: 'Paytm' },
  { pattern: /BHIM|NPCI/i, issuer: 'NPCI / BHIM' },
  { pattern: /UNIONB/i, issuer: 'Union Bank' },
  { pattern: /AUBANK/i, issuer: 'AU Small Finance' },
  { pattern: /AMAZON/i, issuer: 'Amazon Pay' },
  { pattern: /APPLE/i, issuer: 'Apple' },
]

const OTP_PATTERN =
  /\b(otp|one[\s-]?time[\s-]?password|verification\s+code|login\s+code|security\s+code|do\s+not\s+share|secret\s+code|passcode|mpin|cvv)\b/i

const PROMO_PATTERN =
  /\b(pre[\s-]?approved|instant\s+(personal\s+)?loan|personal\s+loan\s+upto|flat\s+\d+%?\s+off|win\s+cashback|claim\s+(your\s+)?voucher|congratulations|bonus\s+points|apply\s+now|zero\s+processing\s+fee|limited\s+period\s+offer)\b/i

const MANDATE_SIGNAL_PATTERN =
  /\b(autopay|auto[\s-]?pay|auto[\s-]?debit|e[\s-]?mandate|mandate|pre[\s-]?debit|standing\s+instruction|\bsi\b|recurring|enach|nach|sihub|subscription|renew(al|ed|s)?|umn|pdn)\b/i

const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
}

export function hashString(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

export function redactSensitiveText(body: string): { redacted: string; count: number } {
  let count = 0
  let redacted = body

  // Redact email addresses
  redacted = redacted.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (match) => {
    // Keep UPI VPAs intact if they look like bank handles (e.g. okhdfcbank, ybl, ibl, axl, paytm, icici)
    if (/@(okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|icici|hdfcbank|sbi|apl|upi|fbl|indus|kotak)$/i.test(match)) {
      return match
    }
    count += 1
    return '[email-redacted]'
  })

  // Mask long account / card / phone numbers (10-16 digits) keeping last 4
  redacted = redacted.replace(/\b(\d{6,12})(\d{4})\b/g, (_m, _prefix, last4) => {
    count += 1
    return `••••${last4}`
  })

  // Redact any stray PIN/OTP digits if present alongside keyword
  redacted = redacted.replace(/\b(otp|pin|code)([\s:=-]+)(\d{4,8})\b/gi, (_m, kw, sep) => {
    count += 1
    return `${kw}${sep}[REDACTED]`
  })

  return { redacted: redacted.trim(), count }
}

export function detectIssuer(sender: string, body: string): string {
  const combined = `${sender} ${body}`
  for (const entry of BANK_SENDER_MAP) {
    if (entry.pattern.test(sender)) return entry.issuer
  }
  for (const entry of BANK_SENDER_MAP) {
    if (entry.pattern.test(combined)) return entry.issuer
  }
  return sender ? sender.replace(/^[A-Z]{2}-/i, '').slice(0, 14) || 'Bank / Issuer' : 'Bank / Issuer'
}

export function detectUpiApp(sender: string, body: string): string | null {
  const text = `${sender} ${body}`.toLowerCase()
  if (text.includes('google pay') || text.includes('gpay') || /@ok(hdfcbank|axis|icici|sbi)/i.test(text)) {
    return 'Google Pay'
  }
  if (text.includes('phonepe') || /@(ybl|ibl|axl)\b/i.test(text)) {
    return 'PhonePe'
  }
  if (text.includes('paytm') || /@paytm\b/i.test(text)) {
    return 'Paytm'
  }
  if (text.includes('bhim') || /@upi\b/i.test(text)) {
    return 'BHIM UPI'
  }
  if (text.includes('amazon pay') || /@apl\b/i.test(text)) {
    return 'Amazon Pay'
  }
  return null
}

export function detectRail(body: string, sender: string): PaymentRail {
  const lower = `${sender} ${body}`.toLowerCase()
  if (/\b(upi[\s-]?autopay|upi[\s-]?mandate|autopay\s+via\s+upi|umn\b|@[a-z]{2,})/i.test(lower)) {
    return 'upi_autopay'
  }
  if (/\b(credit\s+card|cc\s+ending|sbicrd|amex|card\s+xx\d{4}.*standing)\b/i.test(lower)) {
    return 'credit_card_si'
  }
  if (/\b(debit\s+card|dc\s+ending)\b/i.test(lower)) {
    return 'debit_card_si'
  }
  if (/\b(enach|e-nach|\bnach\b|\becs\b|umrn\b)\b/i.test(lower)) {
    return 'enach'
  }
  if (/\b(google\s+play|play\s+store|app\s+store|itunes|apple\s+media)\b/i.test(lower)) {
    return 'app_store'
  }
  if (/\b(standing\s+instruction|\bsi\b|sihub|e[\s-]?mandate)\b/i.test(lower)) {
    return 'credit_card_si'
  }
  if (/\bautopay|auto[\s-]?debit|mandate\b/i.test(lower)) {
    return 'upi_autopay'
  }
  return 'unknown'
}

export function extractMaskedAccount(body: string): string | null {
  const match =
    body.match(/(?:a\/c|acct|account|card|ending|xx|x+|\*+)[\s.:#-]*(?:with\s+)?[xX*•]*(\d{4})\b/i) ||
    body.match(/[xX*•]{2,}(\d{4})\b/)
  return match ? `••${match[1]}` : null
}

function parseAmountValue(raw: string): number | null {
  const clean = raw.replace(/,/g, '').trim()
  const value = Number.parseFloat(clean)
  if (!Number.isFinite(value) || value < 0 || value > 10_000_000) return null
  return Math.round(value * 100) / 100
}

export function extractAmounts(body: string): {
  amount: number | null
  maxAmount: number | null
  previousAmountHint: number | null
} {
  const currencyRegex = /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/gi
  const allMatches = Array.from(body.matchAll(currencyRegex)).map((m) => ({
    value: parseAmountValue(m[1]),
    index: m.index ?? 0,
    raw: m[0],
  }))

  let maxAmount: number | null = null
  const maxMatch = body.match(
    /(?:max(?:imum)?|up\s*to|upto|limit|ceiling|cap)(?:\s+of|\s+amt|\s+amount)?[\s:.-]*(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i
  )
  if (maxMatch) {
    maxAmount = parseAmountValue(maxMatch[1])
  }

  let previousAmountHint: number | null = null
  const prevMatch = body.match(
    /(?:from|previously|was|old\s+price)[\s:.-]*(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i
  )
  if (prevMatch) {
    previousAmountHint = parseAmountValue(prevMatch[1])
  }

  // Pick the primary transaction / renewal amount (excluding maxAmount match if another exists)
  let amount: number | null = null
  const nonMax = allMatches.filter((m) => m.value !== null && m.value !== maxAmount && m.value !== previousAmountHint)

  if (nonMax.length > 0) {
    amount = nonMax[0].value
  } else if (allMatches.length > 0 && allMatches[0].value !== null) {
    amount = allMatches[0].value
  }

  // Handle explicit "Rs 1950" or "to Rs.799" when previousAmountHint existed
  const toMatch = body.match(
    /(?:to|now|revised\s+to|will\s+be\s+debited\s+(?:with|of|for)?|debit\s+of|charge\s+of)[\s:.-]*(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i
  )
  if (toMatch) {
    const parsedTo = parseAmountValue(toMatch[1])
    if (parsedTo !== null) amount = parsedTo
  }

  return { amount, maxAmount, previousAmountHint }
}

export function formatIsoDate(year: number, monthIndex: number, day: number): string | null {
  const d = new Date(year, monthIndex, day)
  if (Number.isNaN(d.getTime()) || d.getDate() !== day || d.getMonth() !== monthIndex) return null
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dy = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dy}`
}

export function extractDate(body: string, fallbackTimestamp: number): string | null {
  const refYear = new Date(fallbackTimestamp).getFullYear()

  // Pattern 1: YYYY-MM-DD
  const iso = body.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)
  if (iso) {
    return formatIsoDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))
  }

  // Pattern 2: DD-MMM-YYYY or DD MMM YYYY or DD-MMM-YY
  const dmyAlpha = body.match(
    /\b(\d{1,2})[\s/-](jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s,/-]*(20\d{2}|\d{2})?\b/i
  )
  if (dmyAlpha) {
    const day = Number(dmyAlpha[1])
    const monthIndex = MONTH_MAP[dmyAlpha[2].toLowerCase()]
    let year = refYear
    if (dmyAlpha[3]) {
      year = dmyAlpha[3].length === 2 ? 2000 + Number(dmyAlpha[3]) : Number(dmyAlpha[3])
    }
    const isoStr = formatIsoDate(year, monthIndex, day)
    if (isoStr) return isoStr
  }

  // Pattern 3: DD/MM/YYYY or DD-MM-YY or DD/MM/YY
  const dmyNum = body.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|\d{2})\b/)
  if (dmyNum) {
    const day = Number(dmyNum[1])
    const month = Number(dmyNum[2]) - 1
    const year = dmyNum[3].length === 2 ? 2000 + Number(dmyNum[3]) : Number(dmyNum[3])
    const isoStr = formatIsoDate(year, month, day)
    if (isoStr) return isoStr
  }

  // Pattern 4: relative words ("tomorrow", "today", "in 24 hours")
  if (/\b(tomorrow|next\s+24\s*h(?:ou)?rs|within\s+24\s*h(?:ou)?rs|in\s+24\s*h(?:ou)?rs)\b/i.test(body)) {
    const tmr = new Date(fallbackTimestamp + 24 * 60 * 60 * 1000)
    return formatIsoDate(tmr.getFullYear(), tmr.getMonth(), tmr.getDate())
  }
  if (/\btoday\b/i.test(body)) {
    const td = new Date(fallbackTimestamp)
    return formatIsoDate(td.getFullYear(), td.getMonth(), td.getDate())
  }

  return null
}

export function extractExecutionWindow(body: string): string | null {
  const lower = body.toLowerCase()
  if (/before\s*10[:.]?00\s*am/i.test(lower)) return 'Before 10:00 AM (non-peak)'
  if (/1[:.]?00\s*pm\s*(?:to|-|–)\s*5[:.]?00\s*pm/i.test(lower)) return '1:00 PM – 5:00 PM (non-peak)'
  if (/after\s*9[:.]?30\s*pm/i.test(lower)) return 'After 9:30 PM (non-peak)'
  const generic = body.match(/between\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*(?:to|-|and)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)/i)
  if (generic) return generic[0]
  return null
}

export function extractMandateRef(body: string): string | null {
  const m = body.match(/(?:umn|umrn|mandate\s*(?:id|ref|no\.?)|si\s*ref|ref(?:\s*no\.?|\s*id)?)[\s:#-]*([a-z0-9@._-]{6,32})/i)
  if (!m) return null
  return m[1].replace(/[.,;)]$/, '')
}

export function extractFrequency(body: string): Frequency | null {
  const lower = body.toLowerCase()
  if (/\b(weekly|every\s+week|per\s+week|7\s*days)\b/.test(lower)) return 'weekly'
  if (/\b(quarterly|every\s+3\s+months|every\s+quarter|3\s*months)\b/.test(lower)) return 'quarterly'
  if (/\b(yearly|annual|annually|every\s+year|per\s+year|12\s*months)\b/.test(lower)) return 'yearly'
  if (/\b(monthly|every\s+month|per\s+month|30\s*days)\b/.test(lower)) return 'monthly'
  if (/\b(as\s+presented|as\s+and\s+when)\b/.test(lower)) return 'as_presented'
  return null
}

export function extractMerchantRaw(body: string): string | null {
  const patterns = [
    /(?:towards|favoring|in\s+favour\s+of|merchant\s*:?|payee\s*:?)\s+([A-Za-z0-9&.+@_ -]{2,42}?)(?=\s+(?:for|on|via|vide|from|ref|umn|umrn|has|is|will|amount|max|upto|worth|of|due|dated|successfully|bearing|mandate|a\/c|card)\b|[.,;]|$)/i,
    /(?:autopay|e-mandate|mandate|standing\s+instruction)\s+(?:for|to)\s+([A-Za-z0-9&.+@_ -]{2,42}?)(?=\s+(?:of|for|on|via|from|ref|umn|has|is|will|debit|amt|rs|inr|₹|successfully|is\s+set|created|paused|revoked|cancelled|canceled)\b|[.,;]|$)/i,
    /(?:paid\s+to|debited\s+(?:for|towards|to))\s+([A-Za-z0-9&.+@_ -]{2,42}?)(?=\s+(?:on|via|from|ref|umn|a\/c|card|through)\b|[.,;]|$)/i,
    /([a-z0-9._-]+@(?:okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|icici|hdfcbank|sbi|apl|upi))/i,
  ]

  for (const regex of patterns) {
    const m = body.match(regex)
    if (m && m[1]) {
      const candidate = m[1].trim().replace(/^(rs\.?|inr|₹)\s*\d+(?:\.\d+)?\s*/i, '').trim()
      if (candidate.length >= 2 && !/^(upi|autopay|mandate|your|account|card|bank|rs|inr|a\/c|debit|payment)$/i.test(candidate)) {
        return candidate
      }
    }
  }
  return null
}

function classifyEvent(body: string): {
  eventType: SmsEventType
  confidence: number
  ignoreReason?: string
} {
  const lower = body.toLowerCase()

  // Strict Privacy Shield — block OTPs first even if a bank name appears
  if (OTP_PATTERN.test(body)) {
    return {
      eventType: 'ignored_otp',
      confidence: 0.99,
      ignoreReason: 'OTP / verification code automatically blocked and never stored',
    }
  }

  const hasMandateSignal = MANDATE_SIGNAL_PATTERN.test(body)
  if (PROMO_PATTERN.test(body) && !hasMandateSignal) {
    return {
      eventType: 'ignored_promo',
      confidence: 0.95,
      ignoreReason: 'Promotional / loan spam filtered by Privacy Shield',
    }
  }

  if (!hasMandateSignal && !/(?:rs\.?|inr|₹)\s*\d+/i.test(body)) {
    return {
      eventType: 'unknown',
      confidence: 0.1,
      ignoreReason: 'No AutoPay mandate or recurring debit signature found',
    }
  }

  // Order matters: Pre-Debit Notification BEFORE generic "debit"
  if (
    /\b(pre[\s-]?debit|will\s+be\s+debited|scheduled\s+(?:for|to\s+be\s+debited|debit)|upcoming\s+(?:auto[\s-]?debit|debit|autopay|charge|payment|renewal)|is\s+due\s+on|will\s+renew\s+on|price\s+will\s+increase|revised\s+to)\b/i.test(
      lower
    )
  ) {
    return { eventType: 'pre_debit', confidence: 0.94 }
  }

  if (/\b(revoked|cancelled|canceled|deleted|terminated|deactivated|stopped|removed)\b/i.test(lower)) {
    return { eventType: 'mandate_revoked', confidence: 0.92 }
  }

  if (/\b(paused|suspended|put\s+on\s+hold)\b/i.test(lower)) {
    return { eventType: 'mandate_paused', confidence: 0.9 }
  }

  if (/\b(failed|declined|insufficient\s+funds?|bounced|unsuccessful|could\s+not\s+be\s+processed)\b/i.test(lower)) {
    return { eventType: 'debit_failed', confidence: 0.9 }
  }

  if (
    /\b(created|registered|approved|enabled|set\s*up|activated|modified|authorized|authorised)\b/i.test(lower) &&
    hasMandateSignal
  ) {
    return { eventType: 'mandate_created', confidence: 0.91 }
  }

  if (/\b(debited|auto[\s-]?debited|charged|paid|deducted|executed\s+successfully)\b/i.test(lower) && hasMandateSignal) {
    return { eventType: 'debit_executed', confidence: 0.89 }
  }

  if (hasMandateSignal) {
    return { eventType: 'pre_debit', confidence: 0.6 }
  }

  return {
    eventType: 'unknown',
    confidence: 0.25,
    ignoreReason: 'Regular transaction (not tagged as AutoPay or recurring mandate)',
  }
}

export function parseSmsMessage(input: RawSmsInput): ParsedSmsEvent {
  const timestamp = input.timestamp || Date.now()
  const sender = (input.sender || 'SMS').trim()
  const body = (input.body || '').trim()
  const classification = classifyEvent(body)

  const id = input.id || `sms_${hashString(`${sender}|${timestamp}|${body}`)}`
  const issuer = detectIssuer(sender, body)
  const source = input.source || 'paste'

  if (classification.eventType === 'ignored_otp' || classification.eventType === 'ignored_promo') {
    return {
      id,
      sender,
      issuer,
      maskedAccount: null,
      redactedBody:
        classification.eventType === 'ignored_otp'
          ? '[OTP message dropped in memory — never stored]'
          : '[Promotional SMS dropped by Privacy Shield]',
      privacyRedactions: 1,
      timestamp,
      eventType: classification.eventType,
      rail: 'unknown',
      merchantRaw: null,
      merchantNormalized: null,
      merchantKey: null,
      amount: null,
      previousAmountHint: null,
      maxAmount: null,
      dueDate: null,
      executionWindow: null,
      mandateRef: null,
      upiApp: null,
      frequency: null,
      isTrialHint: false,
      confidence: classification.confidence,
      source,
      ignoreReason: classification.ignoreReason,
    }
  }

  const { redacted, count: privacyRedactions } = redactSensitiveText(body)
  const rail = detectRail(body, sender)
  const maskedAccount = extractMaskedAccount(body)
  const { amount, maxAmount, previousAmountHint } = extractAmounts(body)
  const dueDate = extractDate(body, timestamp)
  const executionWindow = extractExecutionWindow(body)
  const mandateRef = extractMandateRef(body)
  const upiApp = detectUpiApp(sender, body)
  const frequency = extractFrequency(body)
  const merchantRaw = extractMerchantRaw(body)
  const profile = matchMerchantProfile(merchantRaw, body)

  const merchantNormalized = profile ? profile.name : merchantRaw ? normalizeDisplayName(merchantRaw) : null
  const merchantKey = profile ? profile.key : merchantRaw ? slugifyMerchant(merchantRaw) : null

  const isTrialHint =
    /\b(trial|free\s+trial|verification|student\s+offer|intro\s+offer|first\s+month\s+free|mandate\s+auth)\b/i.test(body) ||
    (classification.eventType === 'mandate_created' && amount !== null && amount > 0 && amount <= 5)

  return {
    id,
    sender,
    issuer,
    maskedAccount,
    redactedBody: redacted,
    privacyRedactions,
    timestamp,
    eventType: classification.eventType,
    rail,
    merchantRaw,
    merchantNormalized,
    merchantKey,
    amount,
    previousAmountHint,
    maxAmount,
    dueDate,
    executionWindow,
    mandateRef,
    upiApp,
    frequency: frequency ?? profile?.defaultFrequency ?? null,
    isTrialHint,
    confidence: classification.confidence,
    source,
    ignoreReason: classification.ignoreReason,
  }
}

export function parseRawBatch(rawText: string, source: 'paste' | 'json_import' | 'xml_import' = 'paste'): ParsedSmsEvent[] {
  const trimmed = rawText.trim()
  if (!trimmed) return []

  // Android SMS Backup & Restore XML format
  if (trimmed.includes('<sms ') && trimmed.includes('body=')) {
    return parseAndroidBackupXml(trimmed)
  }

  // JSON array or object format
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed)
      const list = Array.isArray(parsed) ? parsed : [parsed]
      return list
        .filter((item) => item && typeof item.body === 'string')
        .map((item, idx) =>
          parseSmsMessage({
            sender: typeof item.sender === 'string' ? item.sender : item.address || 'SMS',
            body: item.body,
            timestamp: Number(item.timestamp || item.date) || Date.now() - idx * 1000,
            source: 'json_import',
          })
        )
    } catch {
      // Fall through to plain text parsing
    }
  }

  // Split multi-SMS pasted blocks by --- or blank lines
  const blocks = trimmed
    .split(/\n\s*---+\s*\n|\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean)

  return blocks.map((block, idx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
    let sender = 'SMS'
    let body = block
    if (lines.length >= 2 && /^(from|sender)\s*:/i.test(lines[0])) {
      sender = lines[0].replace(/^(from|sender)\s*:/i, '').trim()
      body = lines.slice(1).join(' ')
    } else if (/^([A-Z]{2}-[A-Z0-9]{4,10}):\s+/i.test(block)) {
      const m = block.match(/^([A-Z]{2}-[A-Z0-9]{4,10}):\s+([\s\S]+)$/i)
      if (m) {
        sender = m[1]
        body = m[2]
      }
    }
    return parseSmsMessage({
      sender,
      body,
      timestamp: Date.now() - idx * 1000,
      source,
    })
  })
}

export function parseAndroidBackupXml(xmlText: string): ParsedSmsEvent[] {
  const results: ParsedSmsEvent[] = []
  const smsTagRegex = /<sms\b[^>]*>/gi
  const tags = xmlText.match(smsTagRegex) || []

  for (const tag of tags) {
    const addressMatch = tag.match(/\baddress="([^"]*)"/i)
    const bodyMatch = tag.match(/\bbody="([^"]*)"/i)
    const dateMatch = tag.match(/\bdate="([^"]*)"/i)
    if (!bodyMatch) continue

    const decodedBody = decodeXmlEntities(bodyMatch[1])
    results.push(
      parseSmsMessage({
        sender: addressMatch ? decodeXmlEntities(addressMatch[1]) : 'SMS',
        body: decodedBody,
        timestamp: dateMatch ? Number(dateMatch[1]) || Date.now() : Date.now(),
        source: 'xml_import',
      })
    )
  }

  return results
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#10;/g, '\n')
    .replace(/&#13;/g, ' ')
}

export function formatInr(amount: number): string {
  const hasDecimals = Math.abs(amount % 1) > 0.001
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount)
}
