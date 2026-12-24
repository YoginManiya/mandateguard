import { getDefaultPlaybookForRail } from '../data/cancelGuides'
import { matchMerchantProfile, normalizeDisplayName, slugifyMerchant } from '../data/merchants'
import { daysUntilDate, toIsoDate, toMonthlyEquivalent, toYearlyCost } from './reconciler'
import type { Frequency, Mandate, PaymentRail } from '../types/mandate'

export interface ImportedMandateDraft {
  id: string
  merchantName: string
  amount: number
  frequency: Frequency
  status: Mandate['status']
  upiApp: string | null
  issuer: string
  rail: PaymentRail
  nextDueDate: string | null
  rawLine: string
}

function parseFreq(text: string): Frequency {
  const lower = text.toLowerCase()
  if (/\b(week|weekly|7\s*days|\/wk)\b/.test(lower)) return 'weekly'
  if (/\b(quarter|quarterly|3\s*months|\/qtr)\b/.test(lower)) return 'quarterly'
  if (/\b(year|yearly|annual|annually|12\s*months|\/yr)\b/.test(lower)) return 'yearly'
  if (/\b(as\s*presented|variable)\b/.test(lower)) return 'as_presented'
  return 'monthly'
}

function parseStatus(text: string): Mandate['status'] {
  const lower = text.toLowerCase()
  if (/\b(paused|suspended|hold)\b/.test(lower)) return 'paused'
  if (/\b(revoked|cancelled|canceled|stopped|inactive|expired|deleted)\b/.test(lower)) return 'cancelled'
  if (/\b(trial|free\s+trial)\b/.test(lower)) return 'trial'
  return 'active'
}

function parseChannel(text: string, fallbackApp: string): { upiApp: string | null; rail: PaymentRail; issuer: string } {
  const lower = text.toLowerCase()
  if (lower.includes('phonepe')) return { upiApp: 'PhonePe', rail: 'upi_autopay', issuer: 'PhonePe' }
  if (lower.includes('gpay') || lower.includes('google pay')) return { upiApp: 'Google Pay', rail: 'upi_autopay', issuer: 'Google Pay' }
  if (lower.includes('paytm')) return { upiApp: 'Paytm', rail: 'upi_autopay', issuer: 'Paytm' }
  if (lower.includes('bhim')) return { upiApp: 'BHIM UPI', rail: 'upi_autopay', issuer: 'BHIM UPI' }
  if (lower.includes('amazon')) return { upiApp: 'Amazon Pay', rail: 'upi_autopay', issuer: 'Amazon Pay' }
  if (lower.includes('card') || lower.includes('sihub')) {
    return { upiApp: null, rail: 'credit_card_si', issuer: fallbackApp || 'Card SI' }
  }
  if (lower.includes('nach') || lower.includes('enach')) {
    return { upiApp: null, rail: 'enach', issuer: fallbackApp || 'Bank eNACH' }
  }
  if (lower.includes('play store') || lower.includes('app store') || lower.includes('apple')) {
    return { upiApp: null, rail: 'app_store', issuer: fallbackApp || 'App Store' }
  }
  return {
    upiApp: fallbackApp && !/sihub|card|store/i.test(fallbackApp) ? fallbackApp : null,
    rail: /sihub|card/i.test(fallbackApp) ? 'credit_card_si' : /store/i.test(fallbackApp) ? 'app_store' : 'upi_autopay',
    issuer: fallbackApp || 'Imported Portal',
  }
}

function parseLineDate(text: string): string | null {
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
  if (iso) return iso[1]
  const dmy = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2}|\d{2})\b/)
  if (dmy) {
    const day = Number(dmy[1])
    const month = Number(dmy[2]) - 1
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3])
    const dt = new Date(year, month, day)
    if (!Number.isNaN(dt.getTime())) return toIsoDate(dt)
  }
  return null
}

/**
 * Parses copied lines from MyUPI / GPay / PhonePe / Paytm / SIHUB / CSV / spreadsheets
 * into ready-to-import Mandate drafts! Example inputs:
 * - "Netflix - ₹649 - Monthly - Active"
 * - "Spotify, 119, monthly, Paytm"
 * - "ZEE5 Rs 1199 yearly paused"
 * - "Canva Pro | 500 | PhonePe | 2026-12-28"
 */
export function parsePortalMandateList(rawText: string, sourceApp = 'MyUPI'): ImportedMandateDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 4 && !/^(merchant|name|service|app|amount|status|#,)/i.test(l))

  const results: ImportedMandateDraft[] = []

  lines.forEach((line, idx) => {
    // Strip bullet / numbering prefixes
    const cleaned = line.replace(/^[\d]+[.)]\s*|^[-•*]\s*/, '').trim()

    // Extract amount (with or without ₹/Rs. when delimited by | , - tab)
    const currencyMatch = cleaned.match(/(?:rs\.?|inr|₹|\$|usd)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i)
    let amount: number | null = currencyMatch
      ? Number.parseFloat(currencyMatch[1].replace(/,/g, ''))
      : null

    if (amount === null) {
      const bareNum = cleaned.match(/(?:[-|,;\t]\s*|\s)([0-9][0-9,]*(?:\.[0-9]{1,2})?)(?=\s*(?:[-|,;\t/]|mo|yr|monthly|yearly|quarterly|weekly|active|paused|cancel|$))/i)
      if (bareNum) {
        const val = Number.parseFloat(bareNum[1].replace(/,/g, ''))
        if (Number.isFinite(val) && val > 0 && val < 500_000) amount = val
      }
    }

    if (amount === null || !Number.isFinite(amount) || amount <= 0) return

    // Extract merchant name from before first separator or amount
    let merchantCandidate = cleaned
      .split(/\s*(?:\||,|\t|–|—|\s-\s)\s*/)[0]
      .replace(/(?:rs\.?|inr|₹|\$|usd)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?.*/i, '')
      .replace(/\b(monthly|yearly|quarterly|weekly|active|paused|revoked|cancelled|canceled|trial|via|upi|autopay|mandate|live)\b.*/i, '')
      .replace(/[0-9.,/]+$/, '')
      .trim()

    if (merchantCandidate.length < 2) return

    const profile = matchMerchantProfile(merchantCandidate, cleaned)
    const merchantName = profile ? profile.name : normalizeDisplayName(merchantCandidate)
    const frequency = parseFreq(cleaned)
    const status = parseStatus(cleaned)
    const { upiApp, rail, issuer } = parseChannel(cleaned, sourceApp)
    const nextDueDate = parseLineDate(cleaned)

    results.push({
      id: `imp_${Date.now().toString(36)}_${idx}`,
      merchantName,
      amount: Math.round(amount * 100) / 100,
      frequency,
      status,
      upiApp,
      issuer,
      rail,
      nextDueDate,
      rawLine: cleaned,
    })
  })

  return results
}

export function draftsToMandates(drafts: ImportedMandateDraft[]): Mandate[] {
  return drafts.map((d) => {
    const profile = matchMerchantProfile(d.merchantName, d.rawLine)
    const merchantKey = profile ? profile.key : slugifyMerchant(d.merchantName)
    const days = daysUntilDate(d.nextDueDate)
    const riskFlags: Mandate['riskFlags'] = []
    if ((d.status === 'active' || d.status === 'trial') && days !== null && days >= 0 && days <= 2) {
      riskFlags.push('pdn_24h_urgent')
    }
    if (d.status === 'trial') riskFlags.push('trial_converting')

    return {
      id: `mnd_imp_${merchantKey}_${(d.upiApp || d.issuer).toLowerCase().replace(/\s+/g, '-')}_${Math.random().toString(36).slice(2, 6)}`,
      merchantKey,
      merchantName: d.merchantName,
      category: profile?.category ?? 'Other',
      rail: d.rail,
      issuer: d.issuer,
      maskedAccount: null,
      upiApp: d.upiApp,
      mandateRef: null,
      status: d.status,
      frequency: d.frequency,
      amount: d.amount,
      previousAmount: null,
      maxAmount: null,
      nextDueDate: d.nextDueDate,
      lastDebitDate: null,
      executionWindow: null,
      monthlyEquivalent: toMonthlyEquivalent(d.amount, d.frequency),
      yearlyCost: toYearlyCost(d.amount, d.frequency),
      isEssential: profile?.category === 'Finance & SIP' || profile?.category === 'Telecom & Bills',
      isDemo: false,
      userNote: `Imported from ${d.issuer}`,
      markedCancelledAt: d.status === 'cancelled' ? toIsoDate(new Date()) : null,
      riskFlags,
      priceHistory: [{ date: d.nextDueDate || toIsoDate(new Date()), amount: d.amount, eventType: 'mandate_created' }],
      eventIds: [],
      cancelGuideId: profile?.cancelGuideId || getDefaultPlaybookForRail(d.rail, d.issuer, d.upiApp),
      updatedAt: Date.now(),
    }
  })
}
