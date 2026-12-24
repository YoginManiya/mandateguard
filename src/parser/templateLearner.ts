import type { Frequency, SmsEventType } from '../types/mandate'

/**
 * Self-learning PII-free structural template.
 * Created when a user corrects/confirms an unseen or low-confidence bank SMS format.
 * Stores ZERO real amounts, account digits, or raw SMS text — only structural skeleton tokens.
 */
export interface LearnedTemplate {
  id: string
  senderPattern: string // e.g. "HDFCBK" or "NEWBANK"
  skeleton: string // Normalized structure with {AMT}, {DATE}, {ACCT}, {MERCHANT}
  keywords: string[] // Distinctive non-PII words from the bank wording
  eventType: Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>
  merchantName: string
  frequency: Frequency | null
  createdAt: number
  hitCount: number
}

const LEARNED_KEY = 'mandateguard_learned_templates_v1'

const STOP = new Set([
  'the', 'and', 'for', 'your', 'from', 'with', 'this', 'that', 'will', 'been',
  'have', 'has', 'are', 'was', 'dear', 'user', 'customer', 'amt', 'date', 'acct',
  'rs', 'inr', 'usd', 'eur', 'gbp', 'via', 'per', 'our', 'please', 'thank',
])

export function normalizeToSkeleton(body: string): string {
  return body
    .toLowerCase()
    .replace(/(?:rs\.?|inr|₹|usd|\$|eur|€|gbp|£)\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?/gi, '{amt}')
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, '{date}')
    .replace(/\b\d{1,2}[\s/-](?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s,/-]*(?:20\d{2}|\d{2})?\b/gi, '{date}')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-](?:20\d{2}|\d{2}))?\b/g, '{date}')
    .replace(/(?:x+|•+|\*+)\d{3,4}\b/gi, '{acct}')
    .replace(/\b\d{6,}\b/g, '{num}')
    .replace(/[^a-z0-9{}_\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractDistinctiveKeywords(skeleton: string): string[] {
  return Array.from(
    new Set(
      skeleton
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !w.startsWith('{') && !STOP.has(w))
    )
  ).slice(0, 14)
}

export function loadLearnedTemplates(): LearnedTemplate[] {
  try {
    const raw = localStorage.getItem(LEARNED_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveLearnedTemplates(templates: LearnedTemplate[]): void {
  try {
    localStorage.setItem(LEARNED_KEY, JSON.stringify(templates))
  } catch {
    // Ignore storage errors
  }
}

export function createLearnedTemplate(params: {
  sender: string
  body: string
  eventType: Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>
  merchantName: string
  frequency: Frequency | null
}): LearnedTemplate {
  const senderPattern = params.sender
    .toUpperCase()
    .replace(/^[A-Z]{2}-/, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12) || 'ANY'
  const skeleton = normalizeToSkeleton(params.body)
  const keywords = extractDistinctiveKeywords(skeleton)

  return {
    id: `tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    senderPattern,
    skeleton,
    keywords,
    eventType: params.eventType,
    merchantName: params.merchantName.trim(),
    frequency: params.frequency,
    createdAt: Date.now(),
    hitCount: 0,
  }
}

/**
 * Matches a new incoming SMS against user-learned PII-free templates using
 * token Jaccard similarity — survives word-order tweaks, new amounts, and new dates!
 */
export function matchLearnedTemplate(
  sender: string,
  body: string,
  templates: LearnedTemplate[]
): LearnedTemplate | null {
  if (templates.length === 0) return null
  const senderNorm = sender.toUpperCase().replace(/^[A-Z]{2}-/, '').replace(/[^A-Z0-9]/g, '')
  const incomingSkeleton = normalizeToSkeleton(body)
  const incomingWords = new Set(extractDistinctiveKeywords(incomingSkeleton))

  let best: LearnedTemplate | null = null
  let bestScore = 0

  for (const tpl of templates) {
    if (tpl.keywords.length === 0) continue
    const senderMatch =
      tpl.senderPattern === 'ANY' ||
      senderNorm.includes(tpl.senderPattern) ||
      tpl.senderPattern.includes(senderNorm)

    const intersection = tpl.keywords.filter((kw) => incomingWords.has(kw)).length
    const union = new Set([...tpl.keywords, ...incomingWords]).size || 1
    let score = intersection / union
    if (senderMatch) score += 0.25
    // Require strong overlap so unrelated bank messages never false-match
    if (intersection >= 2 && score >= 0.55 && score > bestScore) {
      bestScore = score
      best = tpl
    }
  }

  return best
}
