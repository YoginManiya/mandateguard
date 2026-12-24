import {
  AlertTriangle,
  Ban,
  Clock,
  Copy,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { daysUntilDate } from '../parser/reconciler'
import type { Mandate, RiskFlag } from '../types/mandate'

export const RAIL_LABEL: Record<Mandate['rail'], string> = {
  upi_autopay: 'UPI AutoPay',
  credit_card_si: 'Credit Card SI',
  debit_card_si: 'Debit Card SI',
  enach: 'eNACH / NACH',
  app_store: 'App Store',
  unknown: 'Recurring',
}

export const FREQ_SHORT: Record<Mandate['frequency'], string> = {
  weekly: '/wk',
  monthly: '/mo',
  quarterly: '/qtr',
  yearly: '/yr',
  as_presented: '/var',
}

export function getRiskBadge(flag: RiskFlag): {
  label: string
  className: string
  icon: typeof AlertTriangle
} {
  switch (flag) {
    case 'zombie_charge':
      return { label: 'Zombie Debit', className: 'badge badge-danger', icon: Ban }
    case 'pdn_24h_urgent':
      return { label: '24h Pre-Debit', className: 'badge badge-warn', icon: Clock }
    case 'price_hike':
      return { label: 'Price Hike', className: 'badge badge-danger', icon: TrendingUp }
    case 'trial_converting':
      return { label: 'Trial Converting', className: 'badge badge-info', icon: Sparkles }
    case 'duplicate':
      return { label: 'Duplicate', className: 'badge badge-info', icon: Copy }
    case 'high_max_cap':
      return { label: 'High Cap Limit', className: 'badge badge-warn', icon: AlertTriangle }
    case 'unrecognized_merchant':
    default:
      return { label: 'Unverified Merchant', className: 'badge badge-neutral', icon: AlertTriangle }
  }
}

export function formatDueLabel(nextDueDate: string | null, status: Mandate['status']): {
  text: string
  tone: '' | 'urgent' | 'danger'
} {
  if (status === 'cancelled') return { text: 'Cancelled', tone: '' }
  if (status === 'paused') return { text: 'Paused', tone: '' }
  if (!nextDueDate) return { text: 'Date pending', tone: '' }

  const days = daysUntilDate(nextDueDate)
  if (days === null) return { text: nextDueDate, tone: '' }
  if (days < 0) return { text: `${Math.abs(days)}d ago`, tone: '' }
  if (days === 0) return { text: 'Due today', tone: 'danger' }
  if (days === 1) return { text: 'Due tomorrow', tone: 'urgent' }
  if (days <= 2) return { text: `In ${days} days`, tone: 'urgent' }
  if (days <= 7) return { text: `In ${days} days`, tone: '' }

  const dt = new Date(`${nextDueDate}T00:00:00`)
  return {
    text: dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    tone: '',
  }
}
