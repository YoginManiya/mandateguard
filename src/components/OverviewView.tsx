import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  ScanText,
} from 'lucide-react'
import { CATEGORY_COLORS } from '../data/merchants'
import { daysUntilDate } from '../parser/reconciler'
import { formatInr } from '../parser/smsParser'
import type { AppView, Category, Mandate, ShieldStats } from '../types/mandate'
import { MandateRow } from './MandateRow'

interface OverviewViewProps {
  mandates: Mandate[]
  shieldStats: ShieldStats
  isDemoMode: boolean
  onSelectMandate: (m: Mandate) => void
  onNavigate: (view: AppView) => void
  onClearDemo: () => void
}

export function OverviewView({
  mandates,
  shieldStats,
  isDemoMode,
  onSelectMandate,
  onNavigate,
  onClearDemo,
}: OverviewViewProps) {
  const activeMandates = mandates.filter((m) => m.status === 'active' || m.status === 'trial')
  const nonEssentialActive = activeMandates.filter((m) => !m.isEssential)

  const monthlySubscriptions = nonEssentialActive.reduce((sum, m) => sum + m.monthlyEquivalent, 0)
  const monthlyEssential = activeMandates
    .filter((m) => m.isEssential)
    .reduce((sum, m) => sum + m.monthlyEquivalent, 0)
  const yearlyDrain = nonEssentialActive.reduce((sum, m) => sum + m.yearlyCost, 0)

  const urgentMandates = mandates.filter(
    (m) =>
      m.riskFlags.includes('zombie_charge') ||
      (m.status !== 'cancelled' &&
        (m.riskFlags.includes('pdn_24h_urgent') ||
          m.riskFlags.includes('trial_converting') ||
          m.riskFlags.includes('price_hike') ||
          m.riskFlags.includes('duplicate')))
  )
  const urgent24h = activeMandates.filter((m) => m.riskFlags.includes('pdn_24h_urgent'))
  const atRiskTotal = urgentMandates.reduce((sum, m) => sum + m.amount, 0)

  // Category spend breakdown (yearly)
  const catTotals = new Map<Category, number>()
  for (const m of activeMandates) {
    catTotals.set(m.category, (catTotals.get(m.category) ?? 0) + m.yearlyCost)
  }
  const catEntries = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1])
  const maxCat = catEntries[0]?.[1] || 1

  // Upcoming next 7 days
  const upcoming7 = activeMandates
    .map((m) => ({ mandate: m, days: daysUntilDate(m.nextDueDate) }))
    .filter((item) => item.days !== null && item.days >= 0 && item.days <= 7)
    .sort((a, b) => (a.days ?? 99) - (b.days ?? 99))

  return (
    <div className="stack-lg">
      {isDemoMode && (
        <div className="demo-banner">
          <span>
            <strong>Demo inbox loaded:</strong> Realistic Indian bank &amp; UPI AutoPay SMS (including blocked OTPs &amp; loan spam) are pre-loaded so you can test every detector immediately.
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('scanner')}>
              <ScanText size={13} /> Paste My SMS
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onClearDemo}>
              Clear Demo
            </button>
          </div>
        </div>
      )}

      {mandates.length === 0 && (
        <section className="urgent-banner">
          <div>
            <div className="urgent-banner-eyebrow">
              <Sparkles size={14} /> Ready to Track Your Real Mandates
            </div>
            <h2>Find all active UPI &amp; Card AutoPays in 2 minutes</h2>
            <p>
              Launch <strong style={{ color: '#fff' }}>MyUPI Hub</strong> (BHIM, PhonePe, Paytm, SIHUB) to see every mandate across all your apps, then paste or import them right here.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={() => onNavigate('cancel-hub')}>
              Open MyUPI Hub <ArrowRight size={15} />
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('scanner')}>
              Scan SMS / Email
            </button>
          </div>
        </section>
      )}

      {urgent24h.length > 0 && (
        <section className="urgent-banner" aria-label="24-hour pre-debit alerts">
          <div>
            <div className="urgent-banner-eyebrow">
              <AlertTriangle size={14} /> RBI 24-Hour Pre-Debit Alert Window
            </div>
            <h2>
              {urgent24h.length} AutoPay {urgent24h.length === 1 ? 'debit' : 'debits'} hitting within 48 hours (
              <span className="mono">{formatInr(urgent24h.reduce((s, m) => s + m.amount, 0))}</span>)
            </h2>
            <p>
              Revoke unwanted trials or mandates BEFORE the non-peak execution window via{' '}
              <strong style={{ color: '#fff' }}>MyUPI Hub</strong> (BHIM, PhonePe, Paytm) or your bank SIHUB portal.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onSelectMandate(urgent24h[0])}
            >
              Review Urgent <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onNavigate('cancel-hub')}
            >
              Cancel Hub
            </button>
          </div>
        </section>
      )}

      {/* KPI Strip */}
      <section className="kpi-grid" aria-label="Key financial metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Monthly Subscriptions</span>
            <IndianRupee size={15} />
          </div>
          <div className="kpi-value tabular">{formatInr(monthlySubscriptions)}</div>
          <div className="kpi-note">
            {nonEssentialActive.length} active • +{formatInr(monthlyEssential)} essential/SIP
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Yearly Silent Drain</span>
            <CalendarClock size={15} />
          </div>
          <div className="kpi-value tabular">{formatInr(yearlyDrain)}</div>
          <div className="kpi-note">Non-essential recurring total/year</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Flagged At Risk</span>
            <Sparkles size={15} />
          </div>
          <div className={`kpi-value tabular ${urgentMandates.length > 0 ? 'warn' : 'safe'}`}>
            {formatInr(atRiskTotal)}
          </div>
          <div className="kpi-note">{urgentMandates.length} items need review</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Privacy Shield</span>
            <ShieldCheck size={15} color="#059669" />
          </div>
          <div className="kpi-value safe tabular">{shieldStats.otpsBlocked + shieldStats.promosBlocked}</div>
          <div className="kpi-note">
            {shieldStats.otpsBlocked} OTPs &amp; {shieldStats.promosBlocked} spam blocked locally
          </div>
        </div>
      </section>

      <div className="two-col">
        {/* Needs Action Now */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Needs Action Now</h2>
              <p className="card-subtitle">
                24h pre-debits, converting trials, price hikes, duplicates &amp; zombie charges
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('mandates')}>
              View All <ArrowRight size={13} />
            </button>
          </div>

          {urgentMandates.length === 0 ? (
            <div className="empty-state">
              <ShieldCheck size={36} color="#059669" />
              <h3>All clear!</h3>
              <p>No urgent pre-debit alerts, zombie charges, or price hikes detected.</p>
            </div>
          ) : (
            <div className="mandate-list">
              {urgentMandates.slice(0, 6).map((m) => (
                <MandateRow key={m.id} mandate={m} onSelect={onSelectMandate} />
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Upcoming 7 Days + Category Breakdown */}
        <div className="stack-lg">
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Upcoming in 7 Days</h2>
                <p className="card-subtitle">Avoid low-balance bounce charges</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('calendar')}>
                Calendar <ArrowRight size={13} />
              </button>
            </div>
            {upcoming7.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>
                No AutoPay debits scheduled in the next 7 days.
              </p>
            ) : (
              <div className="stack">
                {upcoming7.map(({ mandate, days }) => (
                  <button
                    key={mandate.id}
                    type="button"
                    onClick={() => onSelectMandate(mandate)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-subtle)',
                      background: 'var(--bg-surface-alt)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{mandate.merchantName}</div>
                      <div style={{ fontSize: 11.5, color: days !== null && days <= 1 ? 'var(--amber-700)' : 'var(--ink-muted)', fontWeight: 600 }}>
                        {days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`}
                        {mandate.executionWindow ? ` • ${mandate.executionWindow}` : ''}
                      </div>
                    </div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: 14 }}>
                      {formatInr(mandate.amount)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Yearly Spend by Category</h2>
                <p className="card-subtitle">Active mandates (including essential SIPs)</p>
              </div>
            </div>
            {catEntries.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)', margin: 0 }}>
                Scan an SMS or add a subscription to see your breakdown.
              </p>
            ) : (
              <div className="cat-bar-list">
                {catEntries.map(([cat, total]) => (
                  <div key={cat} className="cat-bar-row">
                    <div className="cat-bar-head">
                      <span>{cat}</span>
                      <span className="mono">{formatInr(total)}/yr</span>
                    </div>
                    <div className="cat-bar-track">
                      <div
                        className="cat-bar-fill"
                        style={{
                          width: `${Math.max(4, Math.round((total / maxCat) * 100))}%`,
                          background: CATEGORY_COLORS[cat],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
