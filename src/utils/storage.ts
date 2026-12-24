import { parseSmsMessage } from '../parser/smsParser'
import { reconcileMandates } from '../parser/reconciler'
import { buildSampleSmsInbox } from '../data/sampleSms'
import type { Mandate, ParsedSmsEvent } from '../types/mandate'

const EVENTS_KEY = 'mandateguard_events_v1'
const MANDATES_KEY = 'mandateguard_mandates_v1'
const META_KEY = 'mandateguard_meta_v1'

export interface PersistedState {
  events: ParsedSmsEvent[]
  mandates: Mandate[]
  isDemoMode: boolean
  lastSyncedAt: number
}

export function createInitialDemoState(): PersistedState {
  const events = buildSampleSmsInbox().map((raw) => parseSmsMessage(raw))
  const mandates = reconcileMandates(events, [])
  return {
    events,
    mandates,
    isDemoMode: true,
    lastSyncedAt: Date.now(),
  }
}

export function loadState(): PersistedState {
  try {
    const rawEvents = localStorage.getItem(EVENTS_KEY)
    const rawMandates = localStorage.getItem(MANDATES_KEY)
    const rawMeta = localStorage.getItem(META_KEY)
    if (rawEvents && rawMandates) {
      const events = JSON.parse(rawEvents) as ParsedSmsEvent[]
      const mandates = JSON.parse(rawMandates) as Mandate[]
      const meta = rawMeta ? JSON.parse(rawMeta) : {}
      return {
        events: Array.isArray(events) ? events : [],
        mandates: Array.isArray(mandates) ? mandates : [],
        isDemoMode: Boolean(meta.isDemoMode),
        lastSyncedAt: Number(meta.lastSyncedAt) || Date.now(),
      }
    }
  } catch {
    // Corrupted storage falls back cleanly to demo data
  }
  const demo = createInitialDemoState()
  saveState(demo)
  return demo
}

export function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(EVENTS_KEY, JSON.stringify(state.events))
    localStorage.setItem(MANDATES_KEY, JSON.stringify(state.mandates))
    localStorage.setItem(
      META_KEY,
      JSON.stringify({ isDemoMode: state.isDemoMode, lastSyncedAt: state.lastSyncedAt })
    )
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function clearAllStorage(): void {
  localStorage.removeItem(EVENTS_KEY)
  localStorage.removeItem(MANDATES_KEY)
  localStorage.removeItem(META_KEY)
}

export function exportAsJson(state: PersistedState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
  triggerDownload(blob, `mandateguard-backup-${new Date().toISOString().slice(0, 10)}.json`)
}

export function exportMandatesAsCsv(mandates: Mandate[]): void {
  const header = [
    'Merchant',
    'Category',
    'Status',
    'Rail',
    'Issuer',
    'Account',
    'UPI App',
    'Amount (INR)',
    'Frequency',
    'Yearly Cost (INR)',
    'Next Due Date',
    'Risk Flags',
    'Mandate Ref',
  ]
  const rows = mandates.map((m) => [
    csvCell(m.merchantName),
    csvCell(m.category),
    csvCell(m.status),
    csvCell(m.rail),
    csvCell(m.issuer),
    csvCell(m.maskedAccount || ''),
    csvCell(m.upiApp || ''),
    String(m.amount),
    csvCell(m.frequency),
    String(m.yearlyCost),
    csvCell(m.nextDueDate || ''),
    csvCell(m.riskFlags.join('; ')),
    csvCell(m.mandateRef || ''),
  ])
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  triggerDownload(blob, `mandateguard-mandates-${new Date().toISOString().slice(0, 10)}.csv`)
}

function csvCell(value: string): string {
  const escaped = value.replace(/"/g, '""')
  return `"${escaped}"`
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
