import { getDefaultPlaybookForRail } from '../data/cancelGuides'
import { getMerchantProfileByKey, matchMerchantProfile } from '../data/merchants'
import type {
  Frequency,
  Mandate,
  ParsedSmsEvent,
  PricePoint,
  RiskFlag,
  ShieldStats,
} from '../types/mandate'

export function toMonthlyEquivalent(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case 'weekly':
      return Math.round(((amount * 52) / 12) * 100) / 100
    case 'quarterly':
      return Math.round((amount / 3) * 100) / 100
    case 'yearly':
      return Math.round((amount / 12) * 100) / 100
    case 'monthly':
    case 'as_presented':
    default:
      return Math.round(amount * 100) / 100
  }
}

export function toYearlyCost(amount: number, frequency: Frequency): number {
  switch (frequency) {
    case 'weekly':
      return Math.round(amount * 52 * 100) / 100
    case 'quarterly':
      return Math.round(amount * 4 * 100) / 100
    case 'yearly':
      return Math.round(amount * 100) / 100
    case 'monthly':
    case 'as_presented':
    default:
      return Math.round(amount * 12 * 100) / 100
  }
}

export function daysUntilDate(dateStr: string | null, now = new Date()): number | null {
  if (!dateStr) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return null
  const target = new Date(y, m - 1, d)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  return toIsoDate(dt)
}

export function advanceNextDueDate(lastDateIso: string, frequency: Frequency, now = new Date()): string {
  const [y, m, d] = lastDateIso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let guard = 0
  while (dt < today && guard < 60) {
    if (frequency === 'weekly') dt.setDate(dt.getDate() + 7)
    else if (frequency === 'quarterly') dt.setMonth(dt.getMonth() + 3)
    else if (frequency === 'yearly') dt.setFullYear(dt.getFullYear() + 1)
    else dt.setMonth(dt.getMonth() + 1)
    guard += 1
  }
  return toIsoDate(dt)
}

function getEventGroupKey(ev: ParsedSmsEvent): string {
  const merchantKey = ev.merchantKey || 'unknown-merchant'
  // Keep separate mandates if different UPI apps or masked accounts exist (enables Duplicate Detection!)
  const channel = ev.upiApp || ev.maskedAccount || ev.issuer || 'default'
  return `${merchantKey}::${channel.toLowerCase().replace(/\s+/g, '-')}`
}

export function reconcileMandates(
  events: ParsedSmsEvent[],
  existingMandates: Mandate[] = [],
  now = new Date()
): Mandate[] {
  const manualOrPreserved = existingMandates.filter((m) => m.eventIds.length === 0)
  const existingById = new Map(existingMandates.map((m) => [m.id, m]))

  const actionable = events
    .filter((ev) =>
      ['pre_debit', 'mandate_created', 'debit_executed', 'mandate_paused', 'mandate_revoked', 'debit_failed'].includes(
        ev.eventType
      )
    )
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp)

  const grouped = new Map<string, ParsedSmsEvent[]>()
  for (const ev of actionable) {
    const key = getEventGroupKey(ev)
    const bucket = grouped.get(key) ?? []
    bucket.push(ev)
    grouped.set(key, bucket)
  }

  const mandates: Mandate[] = []

  for (const [groupKey, groupEvents] of grouped.entries()) {
    const id = `mnd_${groupKey}`
    const prev = existingById.get(id)
    const latest = groupEvents[groupEvents.length - 1]
    const merchantKey = latest.merchantKey || 'unknown-merchant'
    const profile = getMerchantProfileByKey(merchantKey) || matchMerchantProfile(latest.merchantRaw, latest.redactedBody)

    const priceHistory: PricePoint[] = []
    let status: Mandate['status'] = 'active'
    let amount = prev?.amount ?? 0
    let previousAmount: number | null = prev?.previousAmount ?? null
    let maxAmount: number | null = prev?.maxAmount ?? null
    let nextDueDate: string | null = prev?.nextDueDate ?? null
    let lastDebitDate: string | null = prev?.lastDebitDate ?? null
    let executionWindow: string | null = prev?.executionWindow ?? null
    let mandateRef: string | null = prev?.mandateRef ?? null
    let maskedAccount: string | null = prev?.maskedAccount ?? null
    let upiApp: string | null = prev?.upiApp ?? null
    let frequency: Frequency = prev?.frequency ?? profile?.defaultFrequency ?? 'monthly'
    let sawTrialCreation = false
    let markedCancelledAt: string | null = prev?.markedCancelledAt ?? null
    let zombieAfterCancel = false

    for (const ev of groupEvents) {
      const evIso = toIsoDate(new Date(ev.timestamp))
      if (ev.maxAmount && (!maxAmount || ev.maxAmount > maxAmount)) maxAmount = ev.maxAmount
      if (ev.mandateRef) mandateRef = ev.mandateRef
      if (ev.maskedAccount) maskedAccount = ev.maskedAccount
      if (ev.upiApp) upiApp = ev.upiApp
      if (ev.executionWindow) executionWindow = ev.executionWindow
      if (ev.frequency) frequency = ev.frequency
      if (ev.previousAmountHint && ev.previousAmountHint !== ev.amount) {
        previousAmount = ev.previousAmountHint
      }

      if (ev.eventType === 'mandate_created') {
        if (ev.isTrialHint || (ev.amount !== null && ev.amount <= 5)) {
          sawTrialCreation = true
          status = 'trial'
        } else {
          status = 'active'
        }
        if (ev.amount !== null && ev.amount > 0) {
          if (amount === 0 || !sawTrialCreation) amount = ev.amount
          priceHistory.push({ date: ev.dueDate || evIso, amount: ev.amount, eventType: 'mandate_created' })
        }
        if (ev.dueDate) nextDueDate = ev.dueDate
      } else if (ev.eventType === 'debit_executed') {
        if (markedCancelledAt && evIso >= markedCancelledAt) {
          zombieAfterCancel = true
        }
        if (ev.amount !== null && ev.amount > 0) {
          if (amount > 5 && amount !== ev.amount && !ev.previousAmountHint) {
            previousAmount = amount
          }
          amount = ev.amount
          priceHistory.push({ date: ev.dueDate || evIso, amount: ev.amount, eventType: 'debit_executed' })
        }
        lastDebitDate = ev.dueDate || evIso
        if (!markedCancelledAt) status = 'active'
        nextDueDate = advanceNextDueDate(lastDebitDate, frequency, now)
      } else if (ev.eventType === 'pre_debit') {
        if (markedCancelledAt && evIso >= markedCancelledAt) {
          zombieAfterCancel = true
        }
        if (ev.amount !== null && ev.amount > 0) {
          if (amount > 5 && amount !== ev.amount && !ev.previousAmountHint) {
            previousAmount = amount
          }
          amount = ev.amount
          priceHistory.push({ date: ev.dueDate || evIso, amount: ev.amount, eventType: 'pre_debit' })
        }
        if (ev.dueDate) nextDueDate = ev.dueDate
        if (status !== 'cancelled') {
          status = sawTrialCreation && (ev.amount ?? 0) > 5 ? 'trial' : 'active'
        }
      } else if (ev.eventType === 'mandate_paused') {
        status = 'paused'
      } else if (ev.eventType === 'mandate_revoked') {
        status = 'cancelled'
        markedCancelledAt = evIso
      } else if (ev.eventType === 'debit_failed') {
        status = 'failed'
        if (ev.dueDate) nextDueDate = ev.dueDate
      }
    }

    // Preserve user override status if they manually marked cancelled/essential in app
    if (prev?.markedCancelledAt && !markedCancelledAt) {
      markedCancelledAt = prev.markedCancelledAt
    }
    if (prev?.status === 'cancelled' && !zombieAfterCancel) {
      const latestDate = toIsoDate(new Date(latest.timestamp))
      if (markedCancelledAt && latestDate >= markedCancelledAt && (latest.eventType === 'debit_executed' || latest.eventType === 'pre_debit')) {
        zombieAfterCancel = true
      } else {
        status = 'cancelled'
      }
    } else if (prev?.status === 'paused' && latest.timestamp <= prev.updatedAt) {
      status = 'paused'
    }

    const rail = latest.rail !== 'unknown' ? latest.rail : prev?.rail ?? 'upi_autopay'
    const issuer = latest.issuer || prev?.issuer || 'Bank / Issuer'
    const cancelGuideId =
      prev?.cancelGuideId ||
      profile?.cancelGuideId ||
      getDefaultPlaybookForRail(rail, issuer, upiApp)

    const riskFlags: RiskFlag[] = []
    const daysLeft = daysUntilDate(nextDueDate, now)
    if (
      (status === 'active' || status === 'trial') &&
      daysLeft !== null &&
      daysLeft >= 0 &&
      daysLeft <= 2
    ) {
      riskFlags.push('pdn_24h_urgent')
    }
    if (sawTrialCreation && (amount > 5 || status === 'trial')) {
      riskFlags.push('trial_converting')
    }
    if (
      previousAmount !== null &&
      amount > previousAmount &&
      (amount - previousAmount >= 10 || (amount - previousAmount) / previousAmount >= 0.05)
    ) {
      riskFlags.push('price_hike')
    }
    if (zombieAfterCancel) {
      riskFlags.push('zombie_charge')
    }
    if (maxAmount !== null && amount > 0 && maxAmount >= amount * 2 && maxAmount >= 1000) {
      riskFlags.push('high_max_cap')
    }
    if (!profile && merchantKey === 'unknown-merchant') {
      riskFlags.push('unrecognized_merchant')
    }

    const isEssential =
      prev?.isEssential ?? (profile?.category === 'Finance & SIP' || profile?.category === 'Telecom & Bills')

    mandates.push({
      id,
      merchantKey,
      merchantName: prev?.merchantName || profile?.name || latest.merchantNormalized || 'Unknown Merchant',
      category: prev?.category || profile?.category || 'Other',
      rail,
      issuer,
      maskedAccount,
      upiApp,
      mandateRef,
      status,
      frequency,
      amount: Math.max(amount, 0),
      previousAmount,
      maxAmount,
      nextDueDate,
      lastDebitDate,
      executionWindow,
      monthlyEquivalent: toMonthlyEquivalent(Math.max(amount, 0), frequency),
      yearlyCost: toYearlyCost(Math.max(amount, 0), frequency),
      isEssential,
      isDemo: groupEvents.every((e) => e.source === 'demo'),
      userNote: prev?.userNote || '',
      markedCancelledAt,
      riskFlags,
      priceHistory,
      eventIds: groupEvents.map((e) => e.id),
      cancelGuideId,
      updatedAt: latest.timestamp,
    })
  }

  // Merge manual mandates
  const allMandates = [...mandates, ...manualOrPreserved]

  // Pass 2: Duplicate mandate detection across active/trial mandates sharing the same normalized merchant
  const counts = new Map<string, number>()
  for (const m of allMandates) {
    if (m.status === 'active' || m.status === 'trial') {
      counts.set(m.merchantKey, (counts.get(m.merchantKey) ?? 0) + 1)
    }
  }
  for (const m of allMandates) {
    if (
      (m.status === 'active' || m.status === 'trial') &&
      m.merchantKey !== 'unknown-merchant' &&
      (counts.get(m.merchantKey) ?? 0) > 1
    ) {
      if (!m.riskFlags.includes('duplicate')) {
        m.riskFlags.push('duplicate')
      }
    }
  }

  // Sort: urgent/zombie/price_hike first, then soonest due date, then highest yearly cost
  return allMandates.sort((a, b) => {
    const score = (m: Mandate) => {
      if (m.status === 'cancelled' && !m.riskFlags.includes('zombie_charge')) return 1000
      if (m.status === 'paused') return 800
      let s = 500
      if (m.riskFlags.includes('zombie_charge')) s -= 400
      if (m.riskFlags.includes('pdn_24h_urgent')) s -= 300
      if (m.riskFlags.includes('trial_converting')) s -= 120
      if (m.riskFlags.includes('duplicate')) s -= 90
      if (m.riskFlags.includes('price_hike')) s -= 70
      const d = daysUntilDate(m.nextDueDate, now)
      if (d !== null && d >= 0) s += Math.min(d, 40)
      return s
    }
    return score(a) - score(b) || b.yearlyCost - a.yearlyCost
  })
}

export function computeShieldStats(events: ParsedSmsEvent[]): ShieldStats {
  return events.reduce<ShieldStats>(
    (acc, ev) => {
      acc.totalScanned += 1
      acc.fieldsRedacted += ev.privacyRedactions
      if (ev.eventType === 'ignored_otp') acc.otpsBlocked += 1
      else if (ev.eventType === 'ignored_promo') acc.promosBlocked += 1
      else if (ev.eventType !== 'unknown') acc.mandateEventsParsed += 1
      return acc
    },
    { totalScanned: 0, mandateEventsParsed: 0, otpsBlocked: 0, promosBlocked: 0, fieldsRedacted: 0 }
  )
}
