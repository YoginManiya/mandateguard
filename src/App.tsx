import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard,
  Layers,
  CalendarDays,
  ScanText,
  LifeBuoy,
  ShieldCheck,
  Plus,
  Lock,
  ClipboardPaste,
} from 'lucide-react'
import { AddManualModal } from './components/AddManualModal'
import { CancelHubView } from './components/CancelHubView'
import { CalendarView } from './components/CalendarView'
import { MandateDrawer } from './components/MandateDrawer'
import { MandatesView } from './components/MandatesView'
import { OnboardingModal } from './components/OnboardingModal'
import { OverviewView } from './components/OverviewView'
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal'
import { ScannerView } from './components/ScannerView'
import { computeShieldStats, reconcileMandates } from './parser/reconciler'
import { parseSmsMessage } from './parser/smsParser'
import type { AppView, Mandate, ParsedSmsEvent, RawSmsInput } from './types/mandate'
import {
  attachMobileListeners,
  checkClipboardForAutoPaySms,
  drainAndroidPendingAlerts,
  initNativeChrome,
} from './utils/mobileBridge'
import {
  clearAllStorage,
  createInitialDemoState,
  exportAsJson,
  exportMandatesAsCsv,
  loadState,
  saveState,
  type PersistedState,
} from './utils/storage'

const ONBOARDING_KEY = 'mandateguard_onboarded_v1'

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
    subtitle: 'NPCI Kill Switch, bank SIHUB portals, mobile setup & local backup',
  },
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadState())
  const [view, setView] = useState<AppView>('overview')
  const [selectedMandateId, setSelectedMandateId] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_KEY) !== '1'
    } catch {
      return false
    }
  })
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false)
  const [disputeMandateId, setDisputeMandateId] = useState<string | null>(null)
  const [clipboardCandidate, setClipboardCandidate] = useState<RawSmsInput | null>(null)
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

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur))
    }, 2600)
  }, [])

  const ingestRawInputs = useCallback((inputs: RawSmsInput[], toastLabel?: string): number => {
    if (inputs.length === 0) return 0
    const parsedList = inputs.map((input) => parseSmsMessage(input))
    let addedCount = 0
    setState((prev) => {
      const existingIds = new Set(prev.events.map((e) => e.id))
      const fresh = parsedList.filter((e) => !existingIds.has(e.id))
      addedCount = fresh.length
      if (fresh.length === 0) return prev
      const nextEvents = [...prev.events, ...fresh]
      const nextMandates = reconcileMandates(nextEvents, prev.mandates)
      return {
        events: nextEvents,
        mandates: nextMandates,
        isDemoMode: false,
        lastSyncedAt: Date.now(),
      }
    })
    if (toastLabel) showToast(toastLabel)
    return addedCount
  }, [showToast])

  const syncAndroidBackgroundQueue = useCallback(async (): Promise<number> => {
    const queued = await drainAndroidPendingAlerts()
    if (queued.length === 0) return 0
    return ingestRawInputs(queued, `Synced ${queued.length} AutoPay alert(s) from Android`)
  }, [ingestRawInputs])

  const handleCheckClipboard = useCallback(async (): Promise<void> => {
    const candidate = await checkClipboardForAutoPaySms()
    if (!candidate) {
      showToast('No AutoPay SMS found in clipboard (OTPs are ignored)')
      return
    }
    setClipboardCandidate(candidate)
  }, [showToast])

  useEffect(() => {
    saveState(state)
  }, [state])

  // Cross-platform native setup: status bar, Android queue drain, iOS Shortcuts URL scheme
  useEffect(() => {
    void initNativeChrome()

    let cancelled = false
    void drainAndroidPendingAlerts().then((queued) => {
      if (!cancelled && queued.length > 0) {
        ingestRawInputs(queued, `Synced ${queued.length} AutoPay alert(s) from Android`)
      }
    })

    let cleanup = () => {}
    void attachMobileListeners({
      onDeepLinkSms: (input) => {
        ingestRawInputs([input], 'Captured AutoPay SMS from Shortcut')
        setView('overview')
      },
      onResume: () => {
        void syncAndroidBackgroundQueue()
      },
    }).then((fn) => {
      cleanup = fn
    })

    window.mandateGuardIngest = (payload) => {
      if (!payload || typeof payload.body !== 'string') return
      ingestRawInputs([
        {
          sender: payload.sender || 'SMS',
          body: payload.body,
          timestamp: payload.timestamp || Date.now(),
          source: 'paste',
        },
      ])
    }

    return () => {
      cancelled = true
      cleanup()
      delete window.mandateGuardIngest
    }
  }, [ingestRawInputs, syncAndroidBackgroundQueue])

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
          {clipboardCandidate && (
            <div className="demo-banner" style={{ background: 'var(--emerald-bg)', borderColor: 'var(--emerald-border)', color: 'var(--emerald-700)' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ClipboardPaste size={15} />
                <strong>AutoPay SMS detected in clipboard:</strong>{' '}
                <span>{clipboardCandidate.body.slice(0, 80)}{clipboardCandidate.body.length > 80 ? '…' : ''}</span>
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    ingestRawInputs([clipboardCandidate], 'Scanned copied AutoPay SMS locally')
                    setClipboardCandidate(null)
                  }}
                >
                  Scan &amp; Save
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setClipboardCandidate(null)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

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
              onSyncAndroid={syncAndroidBackgroundQueue}
              onCheckClipboard={handleCheckClipboard}
              onOpenWizard={() => setShowOnboarding(true)}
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

      {/* First-Launch Onboarding & Permission Setup Wizard */}
      {showOnboarding && (
        <OnboardingModal
          mandates={state.mandates}
          onViewPrivacyPolicy={() => setShowPrivacyPolicy(true)}
          onToast={showToast}
          onComplete={({ startFresh, navigateTo }) => {
            try {
              localStorage.setItem(ONBOARDING_KEY, '1')
            } catch {
              // Ignore
            }
            setShowOnboarding(false)
            if (startFresh) {
              setState({ events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() })
              showToast('Started fresh — ready for your real AutoPay alerts')
            }
            if (navigateTo) setView(navigateTo)
          }}
        />
      )}

      {showPrivacyPolicy && (
        <PrivacyPolicyModal onClose={() => setShowPrivacyPolicy(false)} />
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
