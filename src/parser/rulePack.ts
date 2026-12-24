import type { SmsEventType } from '../types/mandate'

/**
 * Hot-updatable declarative rule pack.
 * Can be updated via JSON import or static release feed WITHOUT waiting for
 * Google Play Store or Apple App Store app review when banks alter alert templates.
 */
export interface RulePack {
  version: string
  updatedAt: string
  description: string
  bankSenders: Array<{ pattern: string; issuer: string }>
  otpKeywords: string[]
  promoKeywords: string[]
  balanceDecoyKeywords: string[]
  mandateSignals: string[]
  currencyTokens: Array<{ code: string; regex: string; symbol: string }>
  intentRules: Record<
    Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>,
    Array<{ pattern: string; weight: number }>
  >
  merchantStopWords: string[]
}

export const DEFAULT_RULE_PACK: RulePack = {
  version: '2026.12.1',
  updatedAt: '2026-12-24',
  description:
    'Built-in resilient pack covering Indian banks, UPI AutoPay, Card SI, eNACH, bank email alerts (RBI Jan 2027 <=₹500 SMS rule), Hinglish alerts, and global USD/EUR/GBP subscriptions.',
  bankSenders: [
    { pattern: 'HDFC', issuer: 'HDFC Bank' },
    { pattern: 'ICICI', issuer: 'ICICI Bank' },
    { pattern: 'SBICRD', issuer: 'SBI Card' },
    { pattern: 'SBI', issuer: 'State Bank of India' },
    { pattern: 'AXIS', issuer: 'Axis Bank' },
    { pattern: 'KOTAK', issuer: 'Kotak Mahindra Bank' },
    { pattern: 'IDFC', issuer: 'IDFC FIRST Bank' },
    { pattern: 'INDUS', issuer: 'IndusInd Bank' },
    { pattern: 'YESBNK|YESB', issuer: 'Yes Bank' },
    { pattern: 'FEDBNK|FEDER', issuer: 'Federal Bank' },
    { pattern: 'PNB', issuer: 'Punjab National Bank' },
    { pattern: 'BOB', issuer: 'Bank of Baroda' },
    { pattern: 'CANBNK|CANAR', issuer: 'Canara Bank' },
    { pattern: 'AIRP|AIRTEL.*BANK', issuer: 'Airtel Payments Bank' },
    { pattern: 'AMEX', issuer: 'American Express' },
    { pattern: 'PHONPE|PHONEPE', issuer: 'PhonePe' },
    { pattern: 'GPAY|GOOGLE', issuer: 'Google Pay' },
    { pattern: 'PAYTM', issuer: 'Paytm' },
    { pattern: 'BHIM|NPCI', issuer: 'NPCI / BHIM' },
    { pattern: 'UNIONB', issuer: 'Union Bank' },
    { pattern: 'AUBANK', issuer: 'AU Small Finance' },
    { pattern: 'AMAZON', issuer: 'Amazon Pay' },
    { pattern: 'APPLE', issuer: 'Apple' },
  ],
  otpKeywords: [
    '\\botp\\b',
    'one[\\s-]?time[\\s-]?password',
    'verification\\s+code',
    'login\\s+code',
    'security\\s+code',
    'do\\s+not\\s+share',
    'secret\\s+code',
    'passcode',
    '\\bmpin\\b',
    '\\bcvv\\b',
    'use\\s+code\\s+\\d{4,8}',
  ],
  promoKeywords: [
    'pre[\\s-]?approved',
    'instant\\s+(personal\\s+)?loan',
    'personal\\s+loan\\s+upto',
    'flat\\s+\\d+%?\\s+off',
    'win\\s+cashback',
    'claim\\s+(your\\s+)?voucher',
    'congratulations',
    'bonus\\s+points',
    'apply\\s+now',
    'zero\\s+processing\\s+fee',
    'limited\\s+period\\s+offer',
    'exclusive\\s+deal',
  ],
  balanceDecoyKeywords: [
    'avl\\.?\\s*bal(?:ance)?',
    'avail(?:able)?\\s+bal(?:ance)?',
    'total\\s+bal(?:ance)?',
    'closing\\s+bal(?:ance)?',
    'clear\\s+bal(?:ance)?',
    'updated\\s+bal(?:ance)?',
    'a/c\\s+bal(?:ance)?',
    'credit\\s+limit',
    'avail(?:able)?\\s+limit',
    'avl\\.?\\s*lmt',
    'total\\s+limit',
    'reward\\s+points?',
    'min(?:imum)?\\s+due',
  ],
  mandateSignals: [
    'autopay',
    'auto[\\s-]?pay',
    'auto[\\s-]?debit',
    'auto[\\s-]?renew(?:al|s|ed)?',
    'e[\\s-]?mandate',
    'mandate',
    'pre[\\s-]?debit',
    'standing\\s+inst(?:ruction|r\\.?)?',
    '\\bsi\\b',
    'recurring',
    'enach',
    '\\bnach\\b',
    '\\becs\\b',
    'sihub',
    'subscription',
    'sub(?:scription)?\\s+renew',
    'renew(?:al|ed|s)?',
    '\\bumn\\b',
    '\\bumrn\\b',
    '\\bpdn\\b',
    'kat\\s+jayega',
    'katne\\s+wala',
    'trial\\s+(?:ends|period|offer|renewal)',
    'membership\\s+(?:fee|renewal|charge)',
    'monthly\\s+plan',
    'yearly\\s+plan',
    'annual\\s+plan',
  ],
  currencyTokens: [
    { code: 'INR', regex: '(?:rs\\.?|inr|₹)', symbol: '₹' },
    { code: 'USD', regex: '(?:usd|\\$)', symbol: '$' },
    { code: 'EUR', regex: '(?:eur|€)', symbol: '€' },
    { code: 'GBP', regex: '(?:gbp|£)', symbol: '£' },
  ],
  intentRules: {
    pre_debit: [
      { pattern: 'pre[\\s-]?debit', weight: 6 },
      { pattern: 'will\\s+be\\s+(?:auto[\\s-]?)?(?:debited|charged|deducted)', weight: 5 },
      { pattern: 'scheduled\\s+(?:for|on|to\\s+be\\s+debited|debit|payment)', weight: 5 },
      { pattern: 'upcoming\\s+(?:auto[\\s-]?)?(?:debit|autopay|charge|payment|renewal)', weight: 5 },
      { pattern: 'is\\s+due\\s+(?:on|tomorrow|today)', weight: 4 },
      { pattern: 'will\\s+(?:auto[\\s-]?)?renew\\s+on', weight: 5 },
      { pattern: 'price\\s+will\\s+increase|revised\\s+to', weight: 5 },
      { pattern: 'kal\\s+kat\\s+jayega|katne\\s+wala\\s+hai|kat\\s+jayega', weight: 5 },
      { pattern: 'set\\s+to\\s+renew|auto[\\s-]?renewal\\s+(?:of|on|tomorrow)', weight: 4 },
      { pattern: 'opt[\\s-]?out|modify\\s+or\\s+cancel\\s+before', weight: 3 },
      { pattern: 'non[\\s-]?peak|before\\s*10[:.]?00\\s*am|after\\s*9[:.]?30\\s*pm', weight: 2 },
      { pattern: '\\b(?:tomorrow|next\\s+24\\s*h|within\\s+24\\s*h)\\b', weight: 2 },
      { pattern: '\\brecurring\\s+[a-z0-9]', weight: 4 },
    ],
    mandate_revoked: [
      { pattern: '\\b(?:revoked|cancelled|canceled|deleted|terminated|deactivated|stopped|removed)\\b', weight: 6 },
      { pattern: 'band\\s+ho\\s+gaya|cancel\\s+ho\\s+gaya', weight: 5 },
      { pattern: 'no\\s+longer\\s+active', weight: 4 },
    ],
    mandate_paused: [
      { pattern: '\\b(?:paused|suspended|put\\s+on\\s+hold|temporarily\\s+stopped)\\b', weight: 6 },
      { pattern: 'pause\\s+ho\\s+gaya', weight: 5 },
    ],
    debit_failed: [
      { pattern: '\\b(?:failed|declined|insufficient\\s+funds?|bounced|unsuccessful|rejected)\\b', weight: 6 },
      { pattern: 'could\\s+not\\s+be\\s+processed|low\\s+balance|unable\\s+to\\s+debit', weight: 5 },
    ],
    mandate_created: [
      { pattern: '\\b(?:created|registered|approved|enabled|set\\s*up|activated|authorized|authorised|initiated|modified)\\b', weight: 5 },
      { pattern: 'mandate\\s+live|autopay\\s+(?:is\\s+)?active|free\\s+trial\\s+started', weight: 5 },
      { pattern: 'chalu\\s+ho\\s+gaya|start\\s+ho\\s+gaya', weight: 4 },
    ],
    debit_executed: [
      { pattern: '\\b(?:auto[\\s-]?)?(?:debited|deducted|charged|paid|processed|completed)\\b', weight: 5 },
      { pattern: 'executed\\s+successfully|payment\\s+successful|debited\\s+successfully', weight: 5 },
      { pattern: 'kat\\s+gaye|kat\\s+gaya', weight: 4 },
      { pattern: 'received\\s+payment\\s+for|thank\\s+you\\s+for\\s+your\\s+payment', weight: 3 },
    ],
  },
  merchantStopWords: [
    'upi',
    'autopay',
    'auto',
    'mandate',
    'your',
    'account',
    'acct',
    'a/c',
    'card',
    'bank',
    'rs',
    'inr',
    'usd',
    'eur',
    'gbp',
    'debit',
    'payment',
    'customer',
    'user',
    'dear',
    'alert',
    'notification',
    'india',
    'plan',
    'monthly',
    'yearly',
    'annual',
    'quarterly',
    'recurring',
    'processed',
    'scheduled',
    'tomorrow',
    'today',
    'successfully',
  ],
}

const RULE_PACK_KEY = 'mandateguard_rule_pack_v1'

export function validateRulePack(input: unknown): RulePack | null {
  if (!input || typeof input !== 'object') return null
  const obj = input as Partial<RulePack>
  if (
    typeof obj.version !== 'string' ||
    !Array.isArray(obj.bankSenders) ||
    !Array.isArray(obj.mandateSignals) ||
    !obj.intentRules ||
    typeof obj.intentRules !== 'object'
  ) {
    return null
  }
  return {
    ...DEFAULT_RULE_PACK,
    ...obj,
    intentRules: {
      ...DEFAULT_RULE_PACK.intentRules,
      ...obj.intentRules,
    },
  }
}

export function loadActiveRulePack(): RulePack {
  try {
    const raw = localStorage.getItem(RULE_PACK_KEY)
    if (!raw) return DEFAULT_RULE_PACK
    const parsed = validateRulePack(JSON.parse(raw))
    return parsed || DEFAULT_RULE_PACK
  } catch {
    return DEFAULT_RULE_PACK
  }
}

export function saveActiveRulePack(pack: RulePack): void {
  try {
    localStorage.setItem(RULE_PACK_KEY, JSON.stringify(pack))
  } catch {
    // Ignore storage errors
  }
}

export function resetRulePack(): RulePack {
  try {
    localStorage.removeItem(RULE_PACK_KEY)
  } catch {
    // Ignore
  }
  return DEFAULT_RULE_PACK
}
