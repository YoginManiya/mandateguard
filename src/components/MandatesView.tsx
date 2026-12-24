import { useMemo } from 'react'
import { CalendarDays, List, Plus, Search, ShieldCheck } from 'lucide-react'
import { formatInr } from '../parser/smsParser'
import type { Mandate } from '../types/mandate'
import type { SubsFilterTab, SubsMode } from '../utils/uiState'
import { CalendarView } from './CalendarView'
import { MandateRow } from './MandateRow'

interface MandatesViewProps {
  mandates: Mandate[]
  tab: SubsFilterTab
  search: string
  mode: SubsMode
  onTabChange: (tab: SubsFilterTab) => void
  onSearchChange: (search: string) => void
  onModeChange: (mode: SubsMode) => void
  onSelectMandate: (m: Mandate) => void
  onOpenAddModal: () => void
}

const TABS: Array<{ id: SubsFilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'trials', label: 'Trials' },
  { id: 'issues', label: 'Issues' },
  { id: 'paused', label: 'Paused' },
  { id: 'stopped', label: 'Stopped' },
]

export function MandatesView({
  mandates,
  tab,
  search,
  mode,
  onTabChange,
  onSearchChange,
  onModeChange,
  onSelectMandate,
  onOpenAddModal,
}: MandatesViewProps) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = mandates.filter((m) => {
      if (
        tab === 'upcoming' &&
        !((m.status === 'active' || m.status === 'trial') && Boolean(m.nextDueDate))
      ) {
        return false
      }
      if (tab === 'trials' && m.status !== 'trial' && !m.riskFlags.includes('trial_converting')) {
        return false
      }
      if (
        tab === 'issues' &&
        !m.riskFlags.some((f) =>
          ['pdn_24h_urgent', 'price_hike', 'duplicate', 'zombie_charge', 'high_max_cap'].includes(f)
        )
      ) {
        return false
      }
      if (tab === 'paused' && m.status !== 'paused') return false
      if (tab === 'stopped' && m.status !== 'cancelled') return false

      if (q) {
        const hay = `${m.merchantName} ${m.issuer} ${m.upiApp || ''} ${m.category} ${m.maskedAccount || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    if (tab === 'upcoming') {
      return [...list].sort((a, b) =>
        (a.nextDueDate || '9999-99-99').localeCompare(b.nextDueDate || '9999-99-99')
      )
    }
    return list
  }, [mandates, tab, search])

  const totalYearly = filtered.reduce(
    (sum, m) => sum + (m.status === 'cancelled' ? 0 : m.yearlyCost),
    0
  )

  return (
    <div className="stack">
      <div className="subs-controls">
        <div className="search-wrap" style={{ minWidth: 0 }}>
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Search subscriptions..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <div className="segmented" role="group" aria-label="View mode">
          <button
            type="button"
            className={`seg-btn ${mode === 'list' ? 'active' : ''}`}
            onClick={() => onModeChange('list')}
            aria-pressed={mode === 'list'}
          >
            <List size={14} /> List
          </button>
          <button
            type="button"
            className={`seg-btn ${mode === 'calendar' ? 'active' : ''}`}
            onClick={() => onModeChange('calendar')}
            aria-pressed={mode === 'calendar'}
          >
            <CalendarDays size={14} /> Calendar
          </button>
        </div>
      </div>

      {mode === 'calendar' ? (
        <CalendarView mandates={mandates} onSelectMandate={onSelectMandate} />
      ) : (
        <section className="card clean-card">
          <div className="chip-bar scroll-chips" style={{ marginBottom: 12 }}>
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`chip ${tab === t.id ? 'active' : ''}`}
                onClick={() => onTabChange(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="subs-summary">
            <span>
              <strong>{filtered.length}</strong> subscription{filtered.length === 1 ? '' : 's'}
            </span>
            <span className="mono">{formatInr(totalYearly)}/yr</span>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state" style={{ padding: '26px 12px' }}>
              <ShieldCheck size={32} color="#64748b" />
              <h3>Nothing here</h3>
              <p>Try another filter or add a subscription.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAddModal}>
                <Plus size={14} /> Add Subscription
              </button>
            </div>
          ) : (
            <div className="mandate-list">
              {filtered.map((m) => (
                <MandateRow key={m.id} mandate={m} onSelect={onSelectMandate} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
