export type PaymentRail =
  | 'upi_autopay'
  | 'credit_card_si'
  | 'debit_card_si'
  | 'enach'
  | 'app_store'
  | 'unknown'

export type MandateStatus =
  | 'active'
  | 'trial'
  | 'paused'
  | 'cancelled'
  | 'failed'
  | 'expired'

export type Frequency =
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'yearly'
  | 'as_presented'

export type Category =
  | 'Entertainment'
  | 'AI & Productivity'
  | 'Cloud & Dev'
  | 'Food & Shopping'
  | 'Finance & SIP'
  | 'Fitness & Health'
  | 'Telecom & Bills'
  | 'Education'
  | 'Other'

export type SmsEventType =
  | 'pre_debit'
  | 'mandate_created'
  | 'debit_executed'
  | 'mandate_paused'
  | 'mandate_revoked'
  | 'debit_failed'
  | 'ignored_otp'
  | 'ignored_promo'
  | 'unknown'

export type RiskFlag =
  | 'pdn_24h_urgent'
  | 'trial_converting'
  | 'price_hike'
  | 'zombie_charge'
  | 'duplicate'
  | 'high_max_cap'
  | 'unrecognized_merchant'

export interface RawSmsInput {
  id?: string
  sender: string
  body: string
  timestamp: number
  source?: 'paste' | 'xml_import' | 'json_import' | 'demo' | 'manual'
}

export interface ParsedSmsEvent {
  id: string
  sender: string
  issuer: string
  maskedAccount: string | null
  redactedBody: string
  privacyRedactions: number
  timestamp: number
  eventType: SmsEventType
  rail: PaymentRail
  merchantRaw: string | null
  merchantNormalized: string | null
  merchantKey: string | null
  amount: number | null
  previousAmountHint: number | null
  maxAmount: number | null
  dueDate: string | null // YYYY-MM-DD
  executionWindow: string | null
  mandateRef: string | null
  upiApp: string | null
  frequency: Frequency | null
  isTrialHint: boolean
  confidence: number // 0 to 1
  currency?: 'INR' | 'USD' | 'EUR' | 'GBP'
  needsReview?: boolean
  parseMethod?: 'rule_pack' | 'learned_template' | 'structural_scorer' | 'privacy_shield'
  channel?: 'sms' | 'email' | 'push'
  source: 'paste' | 'xml_import' | 'json_import' | 'demo' | 'manual'
  ignoreReason?: string
}

export interface PricePoint {
  date: string // ISO YYYY-MM-DD
  amount: number
  eventType: 'debit_executed' | 'pre_debit' | 'mandate_created'
}

export interface Mandate {
  id: string
  merchantKey: string
  merchantName: string
  category: Category
  rail: PaymentRail
  issuer: string
  maskedAccount: string | null
  upiApp: string | null
  mandateRef: string | null
  status: MandateStatus
  frequency: Frequency
  amount: number
  previousAmount: number | null
  maxAmount: number | null
  nextDueDate: string | null // YYYY-MM-DD
  lastDebitDate: string | null // YYYY-MM-DD
  executionWindow: string | null
  monthlyEquivalent: number
  yearlyCost: number
  isEssential: boolean
  isDemo: boolean
  userNote: string
  markedCancelledAt: string | null
  riskFlags: RiskFlag[]
  priceHistory: PricePoint[]
  eventIds: string[]
  cancelGuideId: string
  updatedAt: number
}

export interface CancelPlaybook {
  id: string
  title: string
  shortLabel: string
  portalName: string
  url: string
  railGroup: 'upi' | 'card' | 'store' | 'merchant' | 'dispute'
  estimatedTime: string
  steps: string[]
  tip: string
}

export interface MerchantProfile {
  key: string
  name: string
  category: Category
  aliases: string[]
  defaultFrequency: Frequency
  cancelGuideId: string
  officialCancelUrl?: string
  accent: string
  monogram: string
}

export interface ShieldStats {
  totalScanned: number
  mandateEventsParsed: number
  otpsBlocked: number
  promosBlocked: number
  fieldsRedacted: number
}

export type AppView = 'overview' | 'mandates' | 'calendar' | 'scanner' | 'cancel-hub'
