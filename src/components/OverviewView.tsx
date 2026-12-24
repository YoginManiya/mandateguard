import {
  AlertTriangle,
  ArrowRight,
  Plus,
  ScanText,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { daysUntilDate } from '../parser/reconciler'
import { formatInr } from '../parser/smsParser'
import type { AppView, Mandate } from '../types/mandate'
import { MandateRow } from './MandateRow'

interface OverviewViewProps {
  mandates: Mandate[]
  isDemoMode: boolean
  onSelectMandate: (m: Mandate) => void
  onNavigate: (view: AppView) => void
  onOpenAddModal: () => void
  onClearDemo: () => void
}

export function OverviewView({
  mandates,
  isDemoMode,
  onSelectMandate,
  onNavigate,
  onOpenAddModal,
  onClearDemo,
}: OverviewViewProps) {
  const activeMandates = mandates.filter((m) => m.status === 'active' || m.status === 'trial')
  const nonEssentialActive = activeMandates.filter((m) => !m.isEssential)
  const monthlySubscriptions = nonEssentialActive.reduce((sum, m) => sum + m.monthlyEquivalent, 0)
  const monthlyEssential = activeMandates
    .filter((m) => m.isEssential)
    .reduce((sum, m) => sum + m.monthlyEquivalent, 0)
  const yearlyDrain = nonEssentialActive.reduce((sum, m) => sum + m.yearlyCost, 0)

  const urgentItems = mandates.filter(
    (m) =>
      m.riskFlags.includes('zombie_charge') ||
      ((m.status === 'active' || m.status === 'trial') &&
        m.riskFlags.includes('pdn_24h_urgent'))
  )
  const urgentTotal = urgentItems.reduce((sum, m) => sum + m.amount, 0)
  const hasZombie = urgentItems.some((m) => m.riskFlags.includes('zombie_charge'))

  // Clean upcoming list: urgent first, then soonest due, max 5 rows
  const upcomingList = [...mandates]
    .filter((m) => m.status === 'active' || m.status === 'trial' || m.riskFlags.includes('zombie_charge'))
    .sort((a, b) => {
      const aZombie = a.riskFlags.includes('zombie_charge') ? -1 : 0
      const bZombie = b.riskFlags.includes('zombie_charge') ? -1 : 0
      if (aZombie !== bZombie) return aZombie - bZombie
      const aDays = daysUntilDate(a.nextDueDate) ?? 999
      const bDays = daysUntilDate(b.nextDueDate) ?? 999
      return aDays - bDays
    })
    .slice(0, 5)

  return (
    <div className="home-stack">
      {/* Calm Monthly Total Hero */}
      <section className="hero-card" aria-label="Monthly AutoPay summary">
        <div className="hero-top">
          <span className="hero-eyebrow">Monthly AutoPay</span>
          {isDemoMode && (
            <button type="button" className="hero-demo-pill" onClick={onClearDemo}>
              Demo · Clear
            </button>
          )}
        </div>
        <div className="hero-amount tabular">
          {formatInr(Math.round(monthlySubscriptions))}
          <span className="hero-unit">/mo</span>
        </div>
        <div className="hero-meta">
          <span className="tabular">{formatInr(Math.round(yearlyDrain))}/yr</span>
          <span>·</span>
          <span>{nonEssentialActive.length} active</span>
          {monthlyEssential > 0 && (
            <>
              <span>·</span>
              <span>+{formatInr(Math.round(monthlyEssential))} SIP</span>
            </>
          )}
        </div>
      </section>

      {/* Single-line Alert Strip (only when actionable) */}
      {urgentItems.length > 0 && (
        <button
          type="button"
          className={`alert-strip ${hasZombie ? 'danger' : 'warn'}`}
          onClick={() => onSelectMandate(urgentItems[0])}
        >
          <span className="alert-strip-text">
            <AlertTriangle size={15} />
            <strong>
              {urgentItems.length} alert{urgentItems.length === 1 ? '' : 's'}
            </strong>
            <span>· {formatInr(urgentTotal)} due soon or flagged</span>
          </span>
          <span className="alert-strip-cta">
            Review <ArrowRight size={14} />
          </span>
        </button>
      )}

      {/* 3 Quick Actions */}
      <section className="quick-actions" aria-label="Quick actions">
        <button type="button" className="quick-action-btn" onClick={onOpenAddModal}>
          <span className="quick-action-icon primary">
            <Plus size={18} />
          </span>
          <span>Add</span>
        </button>
        <button type="button" className="quick-action-btn" onClick={() => onNavigate('scanner')}>
          <span className="quick-action-icon">
            <ScanText size={18} />
          </span>
          <span>Scan</span>
        </button>
        <button type="button" className="quick-action-btn" onClick={() => onNavigate('cancel-hub')}>
          <span className="quick-action-icon">
            <Smartphone size={18} />
          </span>
          <span>MyUPI</span>
        </button>
      </section>

      {/* Upcoming List */}
      <section className="card clean-card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <h2 className="card-title">Upcoming</h2>
          {mandates.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('mandates')}>
              See all <ArrowRight size={13} />
            </button>
          )}
        </div>

        {upcomingList.length === 0 ? (
          <div className="empty-state" style={{ padding: '26px 14px' }}>
            <ShieldCheck size={34} color="#059669" />
            <h3>No AutoPays yet</h3>
            <p>Check your UPI apps via MyUPI or paste a bank SMS / email to start tracking.</p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate('cancel-hub')}>
                Open MyUPI
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('scanner')}>
                Scan Alert
              </button>
            </div>
          </div>
        ) : (
          <div className="mandate-list">
            {upcomingList.map((m) => (
              <MandateRow key={m.id} mandate={m} onSelect={onSelectMandate} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
