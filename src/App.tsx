import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
    title: 'MyUPI Hub',
    subtitle: 'Official MyUPI 20-app launcher, SIHUB portals, importer & dispute letters',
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
  const toastTimerRef = useRef<number | null>(null)
  const stateRef = useRef<PersistedState>(state)

  useEffect(() => {
    stateRef.current = state
    saveState(state)
  }, [state])

  const backStateRef = useRef({
    selectedMandateId,
    showAddModal,
    showOnboarding,
    showPrivacyPolicy,
    view,
  })
  useEffect(() => {
    backStateRef.current = {
      selectedMandateId,
      showAddModal,
      showOnboarding,
      showPrivacyPolicy,
      view,
    }
  }, [selectedMandateId, showAddModal, showOnboarding, showPrivacyPolicy, view])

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
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    setToast(msg)
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 2800)
  }, [])

  const ingestRawInputs = useCallback(
    (inputs: RawSmsInput[], toastLabel?: string): number => {
      if (inputs.length === 0) return 0
      const parsedList = inputs.map((input) => parseSmsMessage(input))
      const prev = stateRef.current
      const existingIds = new Set(prev.events.map((e) => e.id))
      const fresh = parsedList.filter((e) => !existingIds.has(e.id))
      if (fresh.length === 0) {
        if (toastLabel) showToast('Already saved — 0 duplicates added')
        return 0
      }
      const nextEvents = [...prev.events, ...fresh]
      const nextState: PersistedState = {
        events: nextEvents,
        mandates: reconcileMandates(nextEvents, prev.mandates),
        isDemoMode: prev.isDemoMode && fresh.every((e) => e.source === 'demo'),
        lastSyncedAt: Date.now(),
      }
      stateRef.current = nextState
      setState(nextState)
      if (toastLabel) showToast(toastLabel)
      return fresh.length
    },
    [showToast]
  )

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

  // Cross-platform native setup: status bar, Android queue drain, back button, iOS Shortcuts URL scheme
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
      onBackButton: () => {
        const cur = backStateRef.current
        if (cur.showPrivacyPolicy) {
          setShowPrivacyPolicy(false)
          return true
        }
        if (cur.showOnboarding) {
          setShowOnboarding(false)
          return true
        }
        if (cur.showAddModal) {
          setShowAddModal(false)
          return true
        }
        if (cur.selectedMandateId) {
          setSelectedMandateId(null)
          return true
        }
        if (cur.view !== 'overview') {
          setView('overview')
          return true
        }
        return false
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
    const prev = stateRef.current
    const existingIds = new Set(prev.events.map((e) => e.id))
    const fresh = newEvents.filter((e) => !existingIds.has(e.id))
    if (fresh.length === 0) {
      showToast('Already saved — 0 duplicates added')
      return
    }
    const mergedEvents = [...prev.events, ...fresh]
    const nextState: PersistedState = {
      events: mergedEvents,
      mandates: reconcileMandates(mergedEvents, prev.mandates),
      isDemoMode: prev.isDemoMode && fresh.every((e) => e.source === 'demo'),
      lastSyncedAt: Date.now(),
    }
    stateRef.current = nextState
    setState(nextState)
    showToast(`Saved ${fresh.length} new alert(s) locally`)
  }

  function handleReparseEvents() {
    setState((prev) => {
      const reparsed = prev.events.map((ev) => {
        if (ev.eventType === 'ignored_otp' || ev.eventType === 'ignored_promo') return ev
        return parseSmsMessage({
          id: ev.id,
          sender: ev.sender,
          body: ev.redactedBody,
          timestamp: ev.timestamp,
          source: ev.source,
        })
      })
      return {
        ...prev,
        events: reparsed,
        mandates: reconcileMandates(reparsed, prev.mandates),
        lastSyncedAt: Date.now(),
      }
    })
    showToast('Re-scanned saved alerts with learned format')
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
    setState((prev) => {
      const target = prev.mandates.find((m) => m.id === id)
      const removeEventIds = new Set(target?.eventIds ?? [])
      return {
        ...prev,
        // Strip linked events so deleted mandates never resurrect on next SMS scan
        events:
          removeEventIds.size > 0
            ? prev.events.filter((e) => !removeEventIds.has(e.id))
            : prev.events,
        mandates: prev.mandates.filter((m) => m.id !== id),
        lastSyncedAt: Date.now(),
      }
    })
    setSelectedMandateId(null)
    showToast('Mandate removed permanently')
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

  function handleImportMandates(imported: Mandate[]) {
    if (imported.length === 0) return
    const prev = stateRef.current
    const existingKeys = new Set(
      prev.mandates.map(
        (m) => `${m.merchantKey}::${(m.upiApp || m.issuer).toLowerCase()}::${m.amount}`
      )
    )
    const fresh = imported.filter(
      (m) =>
        !existingKeys.has(
          `${m.merchantKey}::${(m.upiApp || m.issuer).toLowerCase()}::${m.amount}`
        )
    )
    if (fresh.length === 0) {
      showToast('All listed mandates already exist')
      return
    }
    const nextState: PersistedState = {
      ...prev,
      mandates: [...fresh, ...prev.mandates],
      isDemoMode: false,
      lastSyncedAt: Date.now(),
    }
    stateRef.current = nextState
    setState(nextState)
    showToast(`Imported ${fresh.length} mandate(s) from portal list`)
  }

  function handleClearDemo() {
    const next: PersistedState = { events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() }
    stateRef.current = next
    setState(next)
    showToast('Demo inbox cleared — ready for your real mandates')
  }

  function handleResetDemo() {
    const demo = createInitialDemoState()
    stateRef.current = demo
    setState(demo)
    setSelectedMandateId(null)
    showToast('Demo inbox reloaded')
  }

  function handleClearAll() {
    clearAllStorage()
    const next: PersistedState = { events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() }
    stateRef.current = next
    setState(next)
    setSelectedMandateId(null)
    showToast('All local data wiped')
  }

  const navItems: Array<{
    id: AppView
    label: string
    icon: typeof LayoutDashboard
    badge?: number
    danger?: boolean
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      badge: urgentCount + zombieCount || undefined,
      danger: zombieCount > 0,
    },
    { id: 'mandates', label: 'Mandates', icon: Layers },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays },
    { id: 'scanner', label: 'SMS Scan', icon: ScanText },
    { id: 'cancel-hub', label: 'MyUPI Hub', icon: LifeBuoy },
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
            <div className="brand-sub">Local AutoPay Guard</div>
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
            <div
              className="demo-banner"
              style={{
                background: 'var(--emerald-bg)',
                borderColor: 'var(--emerald-border)',
                color: 'var(--emerald-700)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <ClipboardPaste size={15} />
                <strong>AutoPay SMS detected in clipboard:</strong>{' '}
                <span>
                  {clipboardCandidate.body.slice(0, 80)}
                  {clipboardCandidate.body.length > 80 ? '…' : ''}
                </span>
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
              onReparseEvents={handleReparseEvents}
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
              onImportMandates={handleImportMandates}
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
              const next: PersistedState = {
                events: [],
                mandates: [],
                isDemoMode: false,
                lastSyncedAt: Date.now(),
              }
              stateRef.current = next
              setState(next)
              showToast('Started fresh — ready for your real AutoPay alerts')
            }
            if (navigateTo) setView(navigateTo)
          }}
        />
      )}

      {showPrivacyPolicy && <PrivacyPolicyModal onClose={() => setShowPrivacyPolicy(false)} />}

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
