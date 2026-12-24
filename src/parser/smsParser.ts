import { matchMerchantProfile, normalizeDisplayName, slugifyMerchant } from '../data/merchants'
import type {
  Frequency,
  ParsedSmsEvent,
  PaymentRail,
  RawSmsInput,
  SmsEventType,
} from '../types/mandate'
import { loadActiveRulePack, type RulePack } from './rulePack'
import {
  loadLearnedTemplates,
  matchLearnedTemplate,
  type LearnedTemplate,
} from './templateLearner'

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

export interface ParseOptions {
  rulePack?: RulePack
  learnedTemplates?: LearnedTemplate[]
}

export function hashString(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}

/**
 * Cleans pasted bank alert emails / .eml content (RBI June 2026 rules shift <= ₹500
 * UPI alerts from SMS to email starting Jan 2027).
 */
export function cleanAlertText(raw: string): { text: string; channel: 'sms' | 'email' | 'push' } {
  const looksLikeEmail =
    /<\/?(html|body|div|table|tr|td|p|br|span)\b/i.test(raw) ||
    /^(subject|from|to|mime-version|content-type):/im.test(raw)

  if (!looksLikeEmail) {
    return { text: raw.trim(), channel: 'sms' }
  }

  let subject = ''
  const subjMatch = raw.match(/^subject:\s*(.+)$/im)
  if (subjMatch) subject = subjMatch[1].trim()

  const cleaned = raw
    // Quoted-printable soft line breaks & hex
    .replace(/=\r?\n/g, '')
    .replace(/=3D/gi, '=')
    .replace(/=20/g, ' ')
    // Strip style/script blocks
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    // Strip HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode HTML entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#8377;|&#x20b9;/gi, '₹')
    .replace(/&#39;|&apos;/gi, "'")
    // Strip email routing headers after extracting Subject
    .replace(/^(?:from|to|cc|bcc|date|message-id|mime-version|content-type|content-transfer-encoding|received|return-path):.*$/gim, '')
    .replace(/\s+/g, ' ')
    .trim()

  const merged = subject && !cleaned.toLowerCase().includes(subject.toLowerCase())
    ? `${subject} — ${cleaned}`
    : cleaned

  return { text: merged.slice(0, 2000), channel: 'email' }
}

export function redactSensitiveText(body: string): { redacted: string; count: number } {
  let count = 0
  let redacted = body

  // Redact email addresses (preserve UPI VPAs!)
  redacted = redacted.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, (match) => {
    if (
      /@(okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|icici|hdfcbank|sbi|apl|upi|fbl|indus|kotak|airtel)$/i.test(
        match
      )
    ) {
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

/**
 * Strips decoy balances and credit limits BEFORE picking the transaction amount
 * so a bank template reordering never mistakes "Avl Bal: ₹85,420" for the debit charge!
 */
export function stripBalanceDecoys(body: string, pack: RulePack): string {
  let safe = body
  for (const kw of pack.balanceDecoyKeywords) {
    const regex = new RegExp(
      `(?:${kw})(?:\\s+is|\\s+of|\\s*:|\\s*-|\\s*=)?\\s*(?:rs\\.?|inr|₹|usd|\\$|eur|€|gbp|£)?\\s*[0-9][0-9,]*(?:\\.[0-9]{1,2})?(?:\\s*/-)?`,
      'gi'
    )
    safe = safe.replace(regex, ' [bal-ignored] ')
  }
  return safe
}

export function detectIssuer(sender: string, body: string, pack: RulePack): string {
  for (const entry of pack.bankSenders) {
    if (new RegExp(entry.pattern, 'i').test(sender)) return entry.issuer
  }
  const combined = `${sender} ${body}`
  for (const entry of pack.bankSenders) {
    if (new RegExp(entry.pattern, 'i').test(combined)) return entry.issuer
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
  if (/\b(upi[\s-]?autopay|upi[\s-]?mandate|autopay\s+via\s+upi|\bumn\b|@[a-z]{2,})/i.test(lower)) {
    return 'upi_autopay'
  }
  if (/\b(credit\s+card|cc\s+ending|sbicrd|amex|card\s+xx\d{4}.*standing)\b/i.test(lower)) {
    return 'credit_card_si'
  }
  if (/\b(debit\s+card|dc\s+ending)\b/i.test(lower)) {
    return 'debit_card_si'
  }
  if (/\b(enach|e-nach|\bnach\b|\becs\b|\bumrn\b)\b/i.test(lower)) {
    return 'enach'
  }
  if (/\b(google\s+play|play\s+store|app\s+store|itunes|apple\s+media|apple\.com\/bill)\b/i.test(lower)) {
    return 'app_store'
  }
  if (/\b(standing\s+inst(?:ruction|r\.?)?|\bsi\b|sihub|e[\s-]?mandate)\b/i.test(lower)) {
    return 'credit_card_si'
  }
  if (/\bautopay|auto[\s-]?debit|auto[\s-]?renew|mandate\b/i.test(lower)) {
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
  const clean = raw.replace(/,/g, '').replace(/\/-$/, '').trim()
  const value = Number.parseFloat(clean)
  if (!Number.isFinite(value) || value < 0 || value > 10_000_000) return null
  return Math.round(value * 100) / 100
}

/**
 * Format-independent multi-currency slot extractor with context scoring.
 * Never picks balance decoys, reward points, or OTP digits.
 */
export function extractAmounts(
  body: string,
  pack: RulePack
): {
  amount: number | null
  maxAmount: number | null
  previousAmountHint: number | null
  currency: 'INR' | 'USD' | 'EUR' | 'GBP'
} {
  const cleaned = stripBalanceDecoys(body, pack)
  const currencyAlt = pack.currencyTokens.map((c) => c.regex).join('|')
  const moneyRegex = new RegExp(`(${currencyAlt})\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)(?:\\s*/-)?`, 'gi')

  const candidates: Array<{
    value: number
    currency: 'INR' | 'USD' | 'EUR' | 'GBP'
    index: number
    before: string
    after: string
    score: number
    role: 'charge' | 'max' | 'previous'
  }> = []

  for (const m of cleaned.matchAll(moneyRegex)) {
    const token = m[1].toLowerCase()
    const val = parseAmountValue(m[2])
    if (val === null) continue
    const idx = m.index ?? 0
    const before = cleaned.slice(Math.max(0, idx - 32), idx).toLowerCase()
    const after = cleaned.slice(idx + m[0].length, idx + m[0].length + 24).toLowerCase()

    let currency: 'INR' | 'USD' | 'EUR' | 'GBP' = 'INR'
    if (/usd|\$/.test(token)) currency = 'USD'
    else if (/eur|€/.test(token)) currency = 'EUR'
    else if (/gbp|£/.test(token)) currency = 'GBP'

    let role: 'charge' | 'max' | 'previous' = 'charge'
    let score = 10

    if (/(?:max(?:imum)?|up\s*to|upto|limit|ceiling|cap)(?:\s+of|\s+amt|\s+amount)?[\s:.-]*$/i.test(before)) {
      role = 'max'
      score = 2
    } else if (/(?:from|previously|was|old\s+price)[\s:.-]*$/i.test(before)) {
      role = 'previous'
      score = 1
    } else {
      if (/(?:revised\s+to|will\s+be\s+debited|auto[\\s-]?debit|debit\s+of|charge\s+of|amount|amt|pay|renew(?:al)?\s+(?:of|for)|for|of|to|now)[\s:.-]*$/i.test(before)) {
        score += 6
      }
      if (/^(?:\s*(?:debited|deducted|charged|scheduled|due|will\s+be|kat))/.test(after)) {
        score += 5
      }
      if (val >= 1 && val <= 5 && /\b(trial|verification|mandate\s+auth)\b/i.test(cleaned)) {
        score += 4
      }
    }

    candidates.push({ value: val, currency, index: idx, before, after, score, role })
  }

  const maxCandidate = candidates.find((c) => c.role === 'max') ?? null
  const prevCandidate = candidates.find((c) => c.role === 'previous') ?? null
  const chargeCandidates = candidates
    .filter((c) => c.role === 'charge')
    .sort((a, b) => b.score - a.score || a.index - b.index)

  const primary = chargeCandidates[0] ?? candidates[0] ?? null
  return {
    amount: primary ? primary.value : null,
    maxAmount: maxCandidate ? maxCandidate.value : null,
    previousAmountHint: prevCandidate ? prevCandidate.value : null,
    currency: primary ? primary.currency : 'INR',
  }
}

export function formatIsoDate(year: number, monthIndex: number, day: number): string | null {
  const d = new Date(year, monthIndex, day)
  if (Number.isNaN(d.getTime()) || d.getDate() !== day || d.getMonth() !== monthIndex) return null
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function extractDate(body: string, fallbackTimestamp: number): string | null {
  const refYear = new Date(fallbackTimestamp).getFullYear()

  // Pattern 1: YYYY-MM-DD
  const iso = body.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/)
  if (iso) return formatIsoDate(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]))

  // Pattern 2: DD-MMM-YYYY / DDMMM / 25th Dec 2026 / 28Dec
  const dmyAlpha = body.match(
    /\b(\d{1,2})(?:st|nd|rd|th)?[\s/-]?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s,/-]*(20\d{2}|\d{2})?\b/i
  )
  if (dmyAlpha) {
    const day = Number(dmyAlpha[1])
    const monthIndex = MONTH_MAP[dmyAlpha[2].toLowerCase()]
    let year = refYear
    if (dmyAlpha[3]) year = dmyAlpha[3].length === 2 ? 2000 + Number(dmyAlpha[3]) : Number(dmyAlpha[3])
    const isoStr = formatIsoDate(year, monthIndex, day)
    if (isoStr) return isoStr
  }

  // Pattern 3: MMM DD, YYYY (US / Email style: "Dec 28, 2026")
  const mdyAlpha = body.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?(?:[\s,]+(20\d{2}))?\b/i
  )
  if (mdyAlpha) {
    const monthIndex = MONTH_MAP[mdyAlpha[1].toLowerCase()]
    const day = Number(mdyAlpha[2])
    const year = mdyAlpha[3] ? Number(mdyAlpha[3]) : refYear
    const isoStr = formatIsoDate(year, monthIndex, day)
    if (isoStr) return isoStr
  }

  // Pattern 4: DD/MM/YYYY or DD-MM-YY or DD/MM
  const dmyNum = body.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](20\d{2}|\d{2}))?\b/)
  if (dmyNum) {
    const day = Number(dmyNum[1])
    const month = Number(dmyNum[2]) - 1
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      const year = dmyNum[3] ? (dmyNum[3].length === 2 ? 2000 + Number(dmyNum[3]) : Number(dmyNum[3])) : refYear
      const isoStr = formatIsoDate(year, month, day)
      if (isoStr) return isoStr
    }
  }

  // Pattern 5: Relative words (English + Hinglish!)
  const inDays = body.match(/\b(?:in|within)\s+(\d+)\s*days?\b/i)
  if (inDays) {
    const target = new Date(fallbackTimestamp + Number(inDays[1]) * 24 * 60 * 60 * 1000)
    return formatIsoDate(target.getFullYear(), target.getMonth(), target.getDate())
  }
  if (/\b(tomorrow|kal\s+kat|kal\b|next\s+24\s*h(?:ou)?rs|within\s+24\s*h(?:ou)?rs|in\s+24\s*h(?:ou)?rs)\b/i.test(body)) {
    const tmr = new Date(fallbackTimestamp + 24 * 60 * 60 * 1000)
    return formatIsoDate(tmr.getFullYear(), tmr.getMonth(), tmr.getDate())
  }
  if (/\b(today|aaj\b)\b/i.test(body)) {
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
  const m = body.match(
    /(?:umn|umrn|mandate\s*(?:id|ref|no\.?)|si\s*ref|ref(?:\s*no\.?|\s*id)?|txn\s*id)[\s:#-]*([a-z0-9@._-]{6,32})/i
  )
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

/**
 * Consensus merchant extraction: works across reordered templates, terse 2027 alerts,
 * emails, quoted entities, and UPI VPAs — rejects junk stop words.
 */
export function extractMerchantRaw(body: string, pack: RulePack): string | null {
  const stopSet = new Set(pack.merchantStopWords.map((s) => s.toLowerCase()))

  const isValidCandidate = (candidate: string) => {
    const clean = candidate.trim()
    if (clean.length < 2 || clean.length > 44) return false
    if (/^\d+$/.test(clean)) return false
    const words = clean.toLowerCase().split(/\s+/).filter(Boolean)
    if (words.every((w) => stopSet.has(w))) return false
    return true
  }

  // Strategy 1: Context anchors
  const patterns = [
    /(?:towards|favoring|in\s+favour\s+of|merchant\s*:?|payee\s*:?|beneficiary\s*:?|vendor\s*:?)\s+([A-Za-z0-9&.+@_ -]{2,42}?)(?=\s+(?:for|on|via|vide|from|ref|umn|umrn|has|is|will|amount|max|upto|worth|of|due|dated|successfully|bearing|mandate|a\/c|card|processed|scheduled|kat)\b|[.,;]|$)/i,
    /(?:autopay|e-mandate|mandate|standing\s+inst(?:ruction|r\.?)?|subscription|auto-renewal)\s+(?:for|to|at|of|—|-)\s+([A-Za-z0-9&.+@_ -]{2,42}?)(?=\s+(?:of|for|on|via|from|ref|umn|has|is|will|debit|amt|rs|inr|usd|₹|\$|successfully|is\s+set|created|paused|revoked|cancelled|canceled|kal|scheduled|processed)\b|[.,;]|$)/i,
    /(?:paid\s+to|debited\s+(?:for|towards|to|at)|charged\s+(?:by|at|for))\s+([A-Za-z0-9&.+@_ -]{2,42}?)(?=\s+(?:on|via|from|ref|umn|a\/c|card|through|tomorrow|today)\b|[.,;]|$)/i,
    // Hinglish: "Aapka Netflix autopay Rs 649 kal kat jayega"
    /\baapka\s+([A-Za-z0-9&.+_ -]{2,32}?)\s+(?:autopay|mandate|subscription|plan|bill)\b/i,
    // Terse 2027 style: "HDFC: ₹799 recurring Netflix 28Dec"
    /\b(?:recurring|autopay|renewal)\s+([A-Za-z][A-Za-z0-9&.+_ -]{1,28}?)(?=\s+(?:\d{1,2}[\s/-]?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|\d{1,2}[/-]\d{1,2}|rs\.?|inr|₹|tomorrow|on\b)|[.,;]|$)/i,
    // UPI VPA handle
    /([a-z0-9._-]+@(?:okhdfcbank|okaxis|okicici|oksbi|ybl|ibl|axl|paytm|icici|hdfcbank|sbi|apl|upi|airtel))/i,
    // Quoted entity ("Netflix", 'ZEE5')
    /["']([A-Za-z0-9&.+_ -]{2,30})["']/,
  ]

  for (const regex of patterns) {
    const m = body.match(regex)
    if (m && m[1]) {
      const candidate = m[1]
        .trim()
        .replace(/^(?:rs\.?|inr|₹|usd|\$)\s*\d+(?:\.\d+)?\s*/i, '')
        .replace(/^(?:the|your|a|an)\s+/i, '')
        .trim()
      if (isValidCandidate(candidate)) return candidate
    }
  }
  return null
}

/**
 * Weighted multi-signal intent classifier driven by the hot-updatable RulePack.
 * Survives banks dropping specific trigger words like "Pre-Debit Notification".
 */
function classifyEventWithScoring(
  body: string,
  pack: RulePack
): {
  eventType: SmsEventType
  confidence: number
  ignoreReason?: string
  method: 'rule_pack' | 'structural_scorer' | 'privacy_shield'
} {
  // 1. Strict Privacy Shield — block OTPs first even if a bank name appears
  const otpHit = pack.otpKeywords.some((kw) => new RegExp(kw, 'i').test(body))
  if (otpHit) {
    return {
      eventType: 'ignored_otp',
      confidence: 0.99,
      ignoreReason: 'OTP / verification code automatically blocked and never stored',
      method: 'privacy_shield',
    }
  }

  const hasMandateSignal = pack.mandateSignals.some((kw) => new RegExp(kw, 'i').test(body))
  const promoHit = pack.promoKeywords.some((kw) => new RegExp(kw, 'i').test(body))
  if (promoHit && !hasMandateSignal) {
    return {
      eventType: 'ignored_promo',
      confidence: 0.95,
      ignoreReason: 'Promotional / loan spam filtered by Privacy Shield',
      method: 'privacy_shield',
    }
  }

  const hasMoney = new RegExp(
    `(?:${pack.currencyTokens.map((c) => c.regex).join('|')})\\s*[0-9]`,
    'i'
  ).test(body)

  if (!hasMandateSignal && !hasMoney) {
    return {
      eventType: 'unknown',
      confidence: 0.1,
      ignoreReason: 'No AutoPay mandate or recurring debit signature found',
      method: 'structural_scorer',
    }
  }

  // 2. Score every intent bucket independently
  const scores: Array<{ type: Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>; score: number }> = []
  const intentEntries = Object.entries(pack.intentRules) as Array<
    [Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>, Array<{ pattern: string; weight: number }>]
  >

  for (const [type, rules] of intentEntries) {
    let score = 0
    for (const rule of rules) {
      if (new RegExp(rule.pattern, 'i').test(body)) {
        score += rule.weight
      }
    }
    if (score > 0) scores.push({ type, score })
  }

  scores.sort((a, b) => b.score - a.score)

  if (scores.length > 0) {
    const top = scores[0]
    const runnerUp = scores[1]?.score ?? 0
    const margin = top.score - runnerUp

    // If non-mandate regular payment with weak score, mark unknown so user isn't spammed
    if (!hasMandateSignal && top.score < 5) {
      return {
        eventType: 'unknown',
        confidence: 0.25,
        ignoreReason: 'Regular transaction (not tagged as AutoPay or recurring mandate)',
        method: 'structural_scorer',
      }
    }

    const rawConf = Math.min(0.96, 0.58 + top.score * 0.04 + Math.min(margin, 5) * 0.03)
    return {
      eventType: top.type,
      confidence: Math.round(rawConf * 100) / 100,
      method: top.score >= 5 ? 'rule_pack' : 'structural_scorer',
    }
  }

  // Has mandate keyword + money, but brand-new unseen bank phrasing!
  // Surface with LOW confidence so user can review & teach the app in 1 tap.
  if (hasMandateSignal) {
    return {
      eventType: 'pre_debit',
      confidence: 0.48,
      method: 'structural_scorer',
      ignoreReason: 'New/unseen bank wording — tap "Fix & Teach" once so MandateGuard remembers it.',
    }
  }

  return {
    eventType: 'unknown',
    confidence: 0.25,
    ignoreReason: 'Regular transaction (not tagged as AutoPay or recurring mandate)',
    method: 'structural_scorer',
  }
}

export function parseSmsMessage(input: RawSmsInput, options: ParseOptions = {}): ParsedSmsEvent {
  const pack = options.rulePack ?? loadActiveRulePack()
  const templates = options.learnedTemplates ?? loadLearnedTemplates()

  const timestamp = input.timestamp || Date.now()
  const sender = (input.sender || 'SMS').trim()
  const { text: body, channel } = cleanAlertText(input.body || '')
  const id = input.id || `sms_${hashString(`${sender}|${timestamp}|${input.body || ''}`)}`
  const issuer = detectIssuer(sender, body, pack)
  const source = input.source || 'paste'

  // First check Privacy Shield (OTP & Promo) even before learned templates
  const baseClassification = classifyEventWithScoring(body, pack)
  if (baseClassification.eventType === 'ignored_otp' || baseClassification.eventType === 'ignored_promo') {
    return {
      id,
      sender,
      issuer,
      maskedAccount: null,
      redactedBody:
        baseClassification.eventType === 'ignored_otp'
          ? '[OTP message dropped in memory — never stored]'
          : '[Promotional SMS dropped by Privacy Shield]',
      privacyRedactions: 1,
      timestamp,
      eventType: baseClassification.eventType,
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
      confidence: baseClassification.confidence,
      needsReview: false,
      parseMethod: 'privacy_shield',
      channel,
      source,
      ignoreReason: baseClassification.ignoreReason,
    }
  }

  const { redacted, count: privacyRedactions } = redactSensitiveText(body)
  const rail = detectRail(body, sender)
  const maskedAccount = extractMaskedAccount(body)
  const { amount, maxAmount, previousAmountHint, currency } = extractAmounts(body, pack)
  const dueDate = extractDate(body, timestamp)
  const executionWindow = extractExecutionWindow(body)
  const mandateRef = extractMandateRef(body)
  const upiApp = detectUpiApp(sender, body)
  const frequency = extractFrequency(body)

  // Check Self-Learning User Templates (overrides unseen/low-confidence bank formats!)
  const learned = matchLearnedTemplate(sender, body, templates)
  const merchantRaw = extractMerchantRaw(body, pack)
  const profile = matchMerchantProfile(learned?.merchantName || merchantRaw, body)

  const eventType = learned ? learned.eventType : baseClassification.eventType
  const confidence = learned ? 0.96 : baseClassification.confidence
  const parseMethod = learned ? 'learned_template' : baseClassification.method

  const merchantNormalized = learned?.merchantName
    ? learned.merchantName
    : profile
    ? profile.name
    : merchantRaw
    ? normalizeDisplayName(merchantRaw)
    : null
  const merchantKey = profile
    ? profile.key
    : merchantNormalized
    ? slugifyMerchant(merchantNormalized)
    : null

  const isTrialHint =
    /\b(trial|free\s+trial|verification|student\s+offer|intro\s+offer|first\s+month\s+free|mandate\s+auth)\b/i.test(
      body
    ) ||
    (eventType === 'mandate_created' && amount !== null && amount > 0 && amount <= 5)

  const isMandateEvent = [
    'pre_debit',
    'mandate_created',
    'debit_executed',
    'mandate_paused',
    'mandate_revoked',
    'debit_failed',
  ].includes(eventType)

  const needsReview =
    isMandateEvent &&
    !learned &&
    (confidence < 0.7 || !merchantNormalized || amount === null)

  return {
    id,
    sender,
    issuer,
    maskedAccount,
    redactedBody: redacted,
    privacyRedactions,
    timestamp,
    eventType,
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
    frequency: learned?.frequency ?? frequency ?? profile?.defaultFrequency ?? null,
    isTrialHint,
    confidence,
    currency,
    needsReview,
    parseMethod,
    channel,
    source,
    ignoreReason: learned ? undefined : baseClassification.ignoreReason,
  }
}

export function parseRawBatch(
  rawText: string,
  source: 'paste' | 'json_import' | 'xml_import' = 'paste',
  options: ParseOptions = {}
): ParsedSmsEvent[] {
  const trimmed = rawText.trim()
  if (!trimmed) return []

  if (trimmed.includes('<sms ') && trimmed.includes('body=')) {
    return parseAndroidBackupXml(trimmed, options)
  }

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed)
      const list = Array.isArray(parsed) ? parsed : [parsed]
      return list
        .filter((item) => item && typeof item.body === 'string')
        .map((item, idx) =>
          parseSmsMessage(
            {
              sender: typeof item.sender === 'string' ? item.sender : item.address || 'SMS',
              body: item.body,
              timestamp: Number(item.timestamp || item.date) || Date.now() - idx * 1000,
              source: 'json_import',
            },
            options
          )
        )
    } catch {
      // Fall through to plain text parsing
    }
  }

  // Raw HTML email dump → treat as a single email message rather than splitting on blank lines
  if (/<\/?(html|body|table)\b/i.test(trimmed)) {
    const fromMatch = trimmed.match(/^from:\s*(.+)$/im)
    return [
      parseSmsMessage(
        {
          sender: fromMatch ? fromMatch[1].trim().slice(0, 32) : 'EMAIL-ALERT',
          body: trimmed,
          timestamp: Date.now(),
          source,
        },
        options
      ),
    ]
  }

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
    return parseSmsMessage(
      {
        sender,
        body,
        timestamp: Date.now() - idx * 1000,
        source,
      },
      options
    )
  })
}

export function parseAndroidBackupXml(xmlText: string, options: ParseOptions = {}): ParsedSmsEvent[] {
  const results: ParsedSmsEvent[] = []
  const smsTagRegex = /<sms\b[^>]*>/gi
  const tags = xmlText.match(smsTagRegex) || []

  for (const tag of tags) {
    const addressMatch = tag.match(/\baddress="([^"]*)"/i)
    const bodyMatch = tag.match(/\bbody="([^"]*)"/i)
    const dateMatch = tag.match(/\bdate="([^"]*)"/i)
    if (!bodyMatch) continue

    results.push(
      parseSmsMessage(
        {
          sender: addressMatch ? decodeXmlEntities(addressMatch[1]) : 'SMS',
          body: decodeXmlEntities(bodyMatch[1]),
          timestamp: dateMatch ? Number(dateMatch[1]) || Date.now() : Date.now(),
          source: 'xml_import',
        },
        options
      )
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

export function formatInr(amount: number, currency: 'INR' | 'USD' | 'EUR' | 'GBP' = 'INR'): string {
  const hasDecimals = Math.abs(amount % 1) > 0.001
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount)
}
