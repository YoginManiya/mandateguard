import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard,
  Layers,
  CalendarDays,
  ScanText,
  LifeBuoy,
  ShieldCheck,
  Plus,
  Lock,
} from 'lucide-react'
import { AddManualModal } from './components/AddManualModal'
import { CancelHubView } from './components/CancelHubView'
import { CalendarView } from './components/CalendarView'
import { MandateDrawer } from './components/MandateDrawer'
import { MandatesView } from './components/MandatesView'
import { OverviewView } from './components/OverviewView'
import { ScannerView } from './components/ScannerView'
import { computeShieldStats, reconcileMandates } from './parser/reconciler'
import { parseSmsMessage } from './parser/smsParser'
import type { AppView, Mandate, ParsedSmsEvent } from './types/mandate'
import {
  clearAllStorage,
  createInitialDemoState,
  exportAsJson,
  exportMandatesAsCsv,
  loadState,
  saveState,
  type PersistedState,
} from './utils/storage'

declare global {
  interface Window {
    mandateGuardIngest?: (payload: { sender: string; body: string; timestamp?: number }) => void
  }
}

const VIEW_META: Record<AppView, { title: string; subtitle: string }> = {
  overview: {
    title: 'AutoPay Radar',
    subtitle: '24-hour RBI pre-debit alerts, trials, price hikes & silent drain',
  },
  mandates: {
    title: 'Mandate Vault',
    subtitle: 'Every active UPI AutoPay, Card SI, eNACH & manual subscription',
  },
  calendar: {
    title: 'Renewal Calendar',
    subtitle: 'Upcoming debits & RBI non-peak execution windows',
  },
  scanner: {
    title: 'SMS Scanner',
    subtitle: '100% on-device parser with automatic OTP & promo blocking',
  },
  'cancel-hub': {
    title: 'Cancel Hub',
    subtitle: 'NPCI Kill Switch, bank SIHUB portals, dispute letters & local backup',
  },
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadState())
  const [view, setView] = useState<AppView>('overview')
  const [selectedMandateId, setSelectedMandateId] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [disputeMandateId, setDisputeMandateId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const shieldStats = useMemo(() => computeShieldStats(state.events), [state.events])
  const selectedMandate = useMemo(
    () => state.mandates.find((m) => m.id === selectedMandateId) || null,
    [state.mandates, selectedMandateId]
  )

  const urgentCount = useMemo(
    () =>
      state.mandates.filter(
        (m) =>
          (m.status === 'active' || m.status === 'trial') &&
          m.riskFlags.includes('pdn_24h_urgent')
      ).length,
    [state.mandates]
  )
  const zombieCount = useMemo(
    () => state.mandates.filter((m) => m.riskFlags.includes('zombie_charge')).length,
    [state.mandates]
  )

  function showToast(msg: string) {
    setToast(msg)
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 2600)
  }

  useEffect(() => {
    saveState(state)
  }, [state])

  // Native Android bridge hook (Kotlin NotificationListenerService / SmsReceiver -> WebView)
  useEffect(() => {
    window.mandateGuardIngest = (payload) => {
      if (!payload || typeof payload.body !== 'string') return
      const parsed = parseSmsMessage({
        sender: payload.sender || 'SMS',
        body: payload.body,
        timestamp: payload.timestamp || Date.now(),
        source: 'paste',
      })
      setState((prev) => {
        if (prev.events.some((e) => e.id === parsed.id)) return prev
        const nextEvents = [...prev.events, parsed]
        const nextMandates = reconcileMandates(nextEvents, prev.mandates)
        return {
          events: nextEvents,
          mandates: nextMandates,
          isDemoMode: false,
          lastSyncedAt: Date.now(),
        }
      })
    }
    return () => {
      delete window.mandateGuardIngest
    }
  }, [])

  function handleIngestEvents(newEvents: ParsedSmsEvent[]) {
    setState((prev) => {
      const existingIds = new Set(prev.events.map((e) => e.id))
      const fresh = newEvents.filter((e) => !existingIds.has(e.id))
      const mergedEvents = [...prev.events, ...fresh]
      const nextMandates = reconcileMandates(mergedEvents, prev.mandates)
      return {
        events: mergedEvents,
        mandates: nextMandates,
        isDemoMode: prev.isDemoMode && fresh.every((e) => e.source === 'demo'),
        lastSyncedAt: Date.now(),
      }
    })
    showToast(`Scanned ${newEvents.length} SMS locally`)
  }

  function handleUpdateMandate(id: string, patch: Partial<Mandate>) {
    setState((prev) => ({
      ...prev,
      mandates: prev.mandates.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      lastSyncedAt: Date.now(),
    }))
    showToast('Mandate updated')
  }

  function handleDeleteMandate(id: string) {
    setState((prev) => ({
      ...prev,
      mandates: prev.mandates.filter((m) => m.id !== id),
      lastSyncedAt: Date.now(),
    }))
    setSelectedMandateId(null)
    showToast('Mandate removed')
  }

  function handleAddManual(mandate: Mandate) {
    setState((prev) => ({
      ...prev,
      mandates: [mandate, ...prev.mandates],
      isDemoMode: false,
      lastSyncedAt: Date.now(),
    }))
    showToast(`Added ${mandate.merchantName}`)
  }

  function handleClearDemo() {
    setState({ events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() })
    showToast('Demo inbox cleared — ready for your SMS')
  }

  function handleResetDemo() {
    const demo = createInitialDemoState()
    setState(demo)
    setSelectedMandateId(null)
    showToast('Demo inbox reloaded')
  }

  function handleClearAll() {
    clearAllStorage()
    setState({ events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() })
    setSelectedMandateId(null)
    showToast('All local data wiped')
  }

  const navItems: Array<{ id: AppView; label: string; icon: typeof LayoutDashboard; badge?: number; danger?: boolean }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard, badge: urgentCount + zombieCount || undefined, danger: zombieCount > 0 },
    { id: 'mandates', label: 'Mandates', icon: Layers },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'scanner', label: 'SMS Scan', icon: ScanText },
    { id: 'cancel-hub', label: 'Cancel Hub', icon: LifeBuoy },
  ]

  const meta = VIEW_META[view]

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} strokeWidth={2.5} />
          </div>
          <div>
            <div className="brand-name">MandateGuard</div>
            <div className="brand-sub">Local SMS AutoPay Guard</div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${view === item.id ? 'active' : ''}`}
                onClick={() => setView(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className={`nav-badge ${item.danger ? 'danger' : ''}`}>{item.badge}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="privacy-pill-card">
          <div className="privacy-pill-head">
            <Lock size={13} /> Zero-Cloud Privacy
          </div>
          <p>
            SMS parsing runs 100% locally in memory. No login, no ads, no loan upsells. OTPs are dropped immediately.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <div className="mobile-brand">
              <div className="brand-mark" style={{ width: 26, height: 26, borderRadius: 7 }}>
                <ShieldCheck size={15} />
              </div>
              <span>MandateGuard</span>
            </div>
            <h1>{meta.title}</h1>
            <div className="topbar-sub">{meta.subtitle}</div>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm hide-sm"
              onClick={() => setView('scanner')}
            >
              <ScanText size={14} /> Scan SMS
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={14} /> Add
            </button>
          </div>
        </header>

        <main className="content">
          {view === 'overview' && (
            <OverviewView
              mandates={state.mandates}
              shieldStats={shieldStats}
              isDemoMode={state.isDemoMode}
              onSelectMandate={(m) => setSelectedMandateId(m.id)}
              onNavigate={setView}
              onClearDemo={handleClearDemo}
            />
          )}

          {view === 'mandates' && (
            <MandatesView
              mandates={state.mandates}
              onSelectMandate={(m) => setSelectedMandateId(m.id)}
              onOpenAddModal={() => setShowAddModal(true)}
            />
          )}

          {view === 'calendar' && (
            <CalendarView
              mandates={state.mandates}
              onSelectMandate={(m) => setSelectedMandateId(m.id)}
            />
          )}

          {view === 'scanner' && (
            <ScannerView
              events={state.events}
              shieldStats={shieldStats}
              onIngestEvents={handleIngestEvents}
            />
          )}

          {view === 'cancel-hub' && (
            <CancelHubView
              mandates={state.mandates}
              initialDisputeMandateId={disputeMandateId}
              onExportJson={() => {
                exportAsJson(state)
                showToast('JSON backup exported')
              }}
              onExportCsv={() => {
                exportMandatesAsCsv(state.mandates)
                showToast('CSV exported')
              }}
              onResetDemo={handleResetDemo}
              onClearAll={handleClearAll}
              onToast={showToast}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`bnav-btn ${view === item.id ? 'active' : ''}`}
              onClick={() => setView(item.id)}
            >
              <Icon size={19} />
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="bnav-dot" aria-hidden="true" />}
            </button>
          )
        })}
      </nav>

      {/* Detail Slide-over Drawer */}
      {selectedMandate && (
        <MandateDrawer
          mandate={selectedMandate}
          events={state.events}
          onClose={() => setSelectedMandateId(null)}
          onUpdate={handleUpdateMandate}
          onDelete={handleDeleteMandate}
          onOpenDispute={(m) => {
            setDisputeMandateId(m.id)
            setSelectedMandateId(null)
            setView('cancel-hub')
            window.setTimeout(() => {
              document.getElementById('dispute-generator')?.scrollIntoView({ behavior: 'smooth' })
            }, 80)
          }}
        />
      )}

      {/* Add Manual Subscription Modal */}
      {showAddModal && (
        <AddManualModal onClose={() => setShowAddModal(false)} onAdd={handleAddManual} />
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="toast" role="status">
          <ShieldCheck size={15} color="#34d399" /> {toast}
        </div>
      )}
    </div>
  )
}

export default App
