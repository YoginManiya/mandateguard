import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Clock } from 'lucide-react'
import { toIsoDate } from '../parser/reconciler'
import { formatInr } from '../parser/smsParser'
import type { Mandate } from '../types/mandate'
import { MandateRow } from './MandateRow'

interface CalendarViewProps {
  mandates: Mandate[]
  onSelectMandate: (m: Mandate) => void
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function CalendarView({ mandates, onSelectMandate }: CalendarViewProps) {
  const [today] = useState(() => new Date())
  const todayIso = toIsoDate(today)
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedIso, setSelectedIso] = useState<string>(todayIso)

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const monthLabel = cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const activeMandates = useMemo(
    () => mandates.filter((m) => m.status === 'active' || m.status === 'trial'),
    [mandates]
  )

  const byDate = useMemo(() => {
    const map = new Map<string, Mandate[]>()
    for (const m of activeMandates) {
      if (!m.nextDueDate) continue
      const bucket = map.get(m.nextDueDate) ?? []
      bucket.push(m)
      map.set(m.nextDueDate, bucket)
    }
    return map
  }, [activeMandates])

  const cells = useMemo(() => {
    const firstDow = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const list: Array<{ iso: string | null; day: number | null }> = []
    for (let i = 0; i < firstDow; i += 1) list.push({ iso: null, day: null })
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      list.push({ iso, day: d })
    }
    return list
  }, [year, month])

  const monthTotal = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`
    return activeMandates
      .filter((m) => m.nextDueDate?.startsWith(prefix))
      .reduce((sum, m) => sum + m.amount, 0)
  }, [activeMandates, year, month])

  const selectedList = byDate.get(selectedIso) ?? []

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{monthLabel}</h2>
            <p className="card-subtitle">
              Scheduled outflows this month:{' '}
              <strong className="mono" style={{ color: 'var(--ink-primary)' }}>
                {formatInr(monthTotal)}
              </strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="Previous month"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setCursor(new Date(today.getFullYear(), today.getMonth(), 1))
                setSelectedIso(todayIso)
              }}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="Next month"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>

        <div className="cal-grid">
          {DOW.map((d) => (
            <div key={d} className="cal-dow">
              {d}
            </div>
          ))}
          {cells.map((cell, idx) => {
            if (!cell.iso) return <div key={`e-${idx}`} className="cal-cell empty" />
            const items = byDate.get(cell.iso) ?? []
            const isToday = cell.iso === todayIso
            const isSelected = cell.iso === selectedIso
            return (
              <button
                key={cell.iso}
                type="button"
                className={`cal-cell ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`}
                style={{ cursor: 'pointer', textAlign: 'left' }}
                onClick={() => setSelectedIso(cell.iso!)}
              >
                <div className="cal-day-num">
                  <span>{cell.day}</span>
                  {items.length > 0 && (
                    <span className="mono" style={{ fontSize: 10, color: 'var(--emerald-700)' }}>
                      {items.length}
                    </span>
                  )}
                </div>
                <div className="cal-desktop-pills">
                  {items.slice(0, 2).map((m) => (
                    <div
                      key={m.id}
                      className={`cal-pill ${
                        m.riskFlags.includes('pdn_24h_urgent')
                          ? 'urgent'
                          : m.riskFlags.includes('price_hike')
                          ? 'danger'
                          : m.isEssential
                          ? 'safe'
                          : ''
                      }`}
                    >
                      {m.merchantName.split(' ')[0]} {formatInr(m.amount)}
                    </div>
                  ))}
                  {items.length > 2 && (
                    <div style={{ fontSize: 10, color: 'var(--ink-muted)', fontWeight: 700 }}>
                      +{items.length - 2} more
                    </div>
                  )}
                </div>
                {items.length > 0 && (
                  <div className="cal-mobile-dots" aria-hidden="true">
                    {items.slice(0, 3).map((m) => (
                      <span
                        key={m.id}
                        className={`cal-dot ${
                          m.riskFlags.includes('pdn_24h_urgent')
                            ? 'urgent'
                            : m.riskFlags.includes('price_hike')
                            ? 'danger'
                            : m.isEssential
                            ? 'safe'
                            : ''
                        }`}
                      />
                    ))}
                  </div>
                )}
              </button>
            )
          })}
        </div>

        <div
          style={{
            marginTop: 14,
            padding: '10px 12px',
            background: 'var(--bg-surface-alt)',
            borderRadius: 'var(--radius-md)',
            fontSize: 12.5,
            color: 'var(--ink-secondary)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Clock size={15} color="#059669" />
          <span>
            <strong>RBI Non-Peak Windows:</strong> UPI AutoPay debits execute only before 10:00 AM, between 1:00 PM–5:00 PM, or after 9:30 PM.
          </span>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <h2 className="card-title">Due on {selectedIso}</h2>
          <span className="mono" style={{ fontWeight: 700, fontSize: 14 }}>
            {formatInr(selectedList.reduce((s, m) => s + m.amount, 0))}
          </span>
        </div>
        {selectedList.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>
            No AutoPay debits scheduled on this date.
          </p>
        ) : (
          <div className="mandate-list">
            {selectedList.map((m) => (
              <MandateRow key={m.id} mandate={m} onSelect={onSelectMandate} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
