import { useMemo, useState } from 'react'
import { Plus, Search, ShieldCheck } from 'lucide-react'
import { formatInr } from '../parser/smsParser'
import type { Category, Mandate } from '../types/mandate'
import { MandateRow } from './MandateRow'

interface MandatesViewProps {
  mandates: Mandate[]
  onSelectMandate: (m: Mandate) => void
  onOpenAddModal: () => void
}

type FilterTab = 'all' | 'urgent' | 'trials' | 'active' | 'risky' | 'essential' | 'paused' | 'cancelled'

const TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'urgent', label: '24h Urgent' },
  { id: 'trials', label: 'Trials' },
  { id: 'risky', label: 'Price Hike / Dup / Zombie' },
  { id: 'active', label: 'Active' },
  { id: 'essential', label: 'Essential / SIP' },
  { id: 'paused', label: 'Paused' },
  { id: 'cancelled', label: 'Cancelled' },
]

export function MandatesView({ mandates, onSelectMandate, onOpenAddModal }: MandatesViewProps) {
  const [tab, setTab] = useState<FilterTab>('all')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All')
  const [sortBy, setSortBy] = useState<'priority' | 'amount_desc' | 'due_soon'>('priority')

  const categories = useMemo(() => {
    const set = new Set<Category>()
    mandates.forEach((m) => set.add(m.category))
    return Array.from(set).sort()
  }, [mandates])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = mandates.filter((m) => {
      if (tab === 'urgent' && !m.riskFlags.includes('pdn_24h_urgent')) return false
      if (tab === 'trials' && m.status !== 'trial' && !m.riskFlags.includes('trial_converting')) return false
      if (
        tab === 'risky' &&
        !m.riskFlags.some((f) => ['price_hike', 'duplicate', 'zombie_charge', 'high_max_cap'].includes(f))
      ) {
        return false
      }
      if (tab === 'active' && m.status !== 'active' && m.status !== 'trial') return false
      if (tab === 'essential' && !m.isEssential) return false
      if (tab === 'paused' && m.status !== 'paused') return false
      if (tab === 'cancelled' && m.status !== 'cancelled') return false
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false

      if (q) {
        const hay = `${m.merchantName} ${m.issuer} ${m.upiApp || ''} ${m.category} ${m.mandateRef || ''} ${m.maskedAccount || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    if (sortBy === 'amount_desc') return [...list].sort((a, b) => b.yearlyCost - a.yearlyCost)
    if (sortBy === 'due_soon') {
      return [...list].sort((a, b) => (a.nextDueDate || '9999-99-99').localeCompare(b.nextDueDate || '9999-99-99'))
    }
    return list
  }, [mandates, tab, search, categoryFilter, sortBy])

  const totalYearly = filtered.reduce((sum, m) => sum + (m.status === 'cancelled' ? 0 : m.yearlyCost), 0)

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="toolbar">
          <div className="search-wrap">
            <Search size={16} />
            <input
              type="search"
              className="input"
              placeholder="Search merchant, bank, GPay/PhonePe, UMN ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="select"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as Category | 'All')}
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            className="select"
            aria-label="Sort mandates"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          >
            <option value="priority">Sort: Risk Priority</option>
            <option value="amount_desc">Sort: Highest Yearly Cost</option>
            <option value="due_soon">Sort: Soonest Due</option>
          </select>
          <button type="button" className="btn btn-primary" onClick={onOpenAddModal}>
            <Plus size={15} /> Add Manual
          </button>
        </div>

        <div className="chip-bar" style={{ marginBottom: 14 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginBottom: 12 }}>
          Showing <strong style={{ color: 'var(--ink-primary)' }}>{filtered.length}</strong> mandate
          {filtered.length === 1 ? '' : 's'} • Active yearly total:{' '}
          <strong className="mono" style={{ color: 'var(--ink-primary)' }}>
            {formatInr(totalYearly)}
          </strong>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <ShieldCheck size={34} color="#64748b" />
            <h3>No mandates match this filter</h3>
            <p>Try clearing your search or scan a new bank / UPI AutoPay SMS.</p>
          </div>
        ) : (
          <div className="mandate-list">
            {filtered.map((m) => (
              <MandateRow key={m.id} mandate={m} onSelect={onSelectMandate} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
