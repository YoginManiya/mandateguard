import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Home,
  Layers,
  ScanText,
  Smartphone,
  ShieldCheck,
  Plus,
  Settings,
  Lock,
  ClipboardPaste,
  X,
} from 'lucide-react'
import { AddManualModal } from './components/AddManualModal'
import { CancelHubView } from './components/CancelHubView'
import { MandateDrawer } from './components/MandateDrawer'
import { MandatesView } from './components/MandatesView'
import { OnboardingModal } from './components/OnboardingModal'
import { OverviewView } from './components/OverviewView'
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal'
import { ScannerView } from './components/ScannerView'
import { SettingsModal } from './components/SettingsModal'
import { reconcileMandates } from './parser/reconciler'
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
import {
  claimColdStartSplash,
  clearUiState,
  loadUiState,
  saveUiState,
  type PersistedUiState,
} from './utils/uiState'

const ONBOARDING_KEY = 'mandateguard_onboarded_v1'

declare global {
  interface Window {
    mandateGuardIngest?: (payload: { sender: string; body: string; timestamp?: number }) => void
  }
}

const VIEW_TITLE: Record<AppView, string> = {
  overview: 'Home',
  mandates: 'Subs',
  calendar: 'Subs',
  'cancel-hub': 'MyUPI',
  scanner: 'Scan',
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => loadState())
  const [ui, setUi] = useState<PersistedUiState>(() => loadUiState())
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARDING_KEY) !== '1'
    } catch {
      return false
    }
  })
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false)
  const [clipboardCandidate, setClipboardCandidate] = useState<RawSmsInput | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Branded splash overlay plays ONCE per cold start only (skipped on resume)
  const [splashStage, setSplashStage] = useState<'visible' | 'fading' | 'hidden'>(() =>
    claimColdStartSplash() ? 'visible' : 'hidden'
  )

  const toastTimerRef = useRef<number | null>(null)
  const stateRef = useRef<PersistedState>(state)
  const uiRef = useRef<PersistedUiState>(ui)
  const restoredScrollRef = useRef(false)

  useEffect(() => {
    stateRef.current = state
    saveState(state)
  }, [state])

  useEffect(() => {
    uiRef.current = ui
    saveUiState(ui)
  }, [ui])

  // Cold-start splash reveal animation (~650ms hold + ~280ms fade)
  useEffect(() => {
    if (splashStage !== 'visible') return
    const fadeTimer = window.setTimeout(() => setSplashStage('fading'), 650)
    const hideTimer = window.setTimeout(() => setSplashStage('hidden'), 950)
    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(hideTimer)
    }
  }, [splashStage])

  // Restore scroll position once after cold restart
  useEffect(() => {
    if (restoredScrollRef.current) return
    restoredScrollRef.current = true
    const y = uiRef.current.scrollY
    if (y > 0) {
      window.requestAnimationFrame(() => window.scrollTo(0, y))
    }
  }, [])

  // Save exact scroll & UI state on backgrounding / tab switch / app switch
  useEffect(() => {
    let scrollSaveTimer: number | null = null
    const flushScroll = () => {
      const next: PersistedUiState = { ...uiRef.current, scrollY: Math.round(window.scrollY || 0) }
      uiRef.current = next
      saveUiState(next)
    }
    const onScroll = () => {
      if (scrollSaveTimer !== null) window.clearTimeout(scrollSaveTimer)
      scrollSaveTimer = window.setTimeout(flushScroll, 180)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushScroll()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', flushScroll)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      if (scrollSaveTimer !== null) window.clearTimeout(scrollSaveTimer)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', flushScroll)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const updateUi = useCallback((patch: Partial<PersistedUiState>) => {
    setUi((prev) => ({ ...prev, ...patch }))
  }, [])

  const navigate = useCallback((nextView: AppView) => {
    if (nextView === 'calendar') {
      setUi((prev) => ({ ...prev, view: 'mandates', subsMode: 'calendar', scrollY: 0 }))
    } else {
      setUi((prev) => ({ ...prev, view: nextView, scrollY: 0 }))
    }
    window.scrollTo(0, 0)
  }, [])

  const backStateRef = useRef({
    selectedMandateId: ui.selectedMandateId,
    showAddModal: ui.showAddModal,
    showSettings: ui.showSettings,
    showOnboarding,
    showPrivacyPolicy,
    view: ui.view,
  })
  useEffect(() => {
    backStateRef.current = {
      selectedMandateId: ui.selectedMandateId,
      showAddModal: ui.showAddModal,
      showSettings: ui.showSettings,
      showOnboarding,
      showPrivacyPolicy,
      view: ui.view,
    }
  }, [ui.selectedMandateId, ui.showAddModal, ui.showSettings, showOnboarding, showPrivacyPolicy, ui.view])

  const selectedMandate = useMemo(
    () => state.mandates.find((m) => m.id === ui.selectedMandateId) || null,
    [state.mandates, ui.selectedMandateId]
  )

  const urgentCount = useMemo(
    () =>
      state.mandates.filter(
        (m) =>
          m.riskFlags.includes('zombie_charge') ||
          ((m.status === 'active' || m.status === 'trial') &&
            m.riskFlags.includes('pdn_24h_urgent'))
      ).length,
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
        if (toastLabel) showToast('Already saved')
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
    return ingestRawInputs(queued, `Synced ${queued.length} alert(s)`)
  }, [ingestRawInputs])

  const handleCheckClipboard = useCallback(async (): Promise<void> => {
    const candidate = await checkClipboardForAutoPaySms()
    if (!candidate) {
      showToast('No AutoPay alert in clipboard')
      return
    }
    setClipboardCandidate(candidate)
  }, [showToast])

  // Native lifecycle: status bar, background alert sync, hardware back button, deep links
  useEffect(() => {
    void initNativeChrome()

    let cancelled = false
    void drainAndroidPendingAlerts().then((queued) => {
      if (!cancelled && queued.length > 0) {
        ingestRawInputs(queued, `Synced ${queued.length} alert(s)`)
      }
    })

    let cleanup = () => {}
    void attachMobileListeners({
      onDeepLinkSms: (input) => {
        ingestRawInputs([input], 'Saved alert from Shortcut')
        navigate('overview')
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
        if (cur.showSettings) {
          updateUi({ showSettings: false })
          return true
        }
        if (cur.showAddModal) {
          updateUi({ showAddModal: false })
          return true
        }
        if (cur.selectedMandateId) {
          updateUi({ selectedMandateId: null })
          return true
        }
        if (cur.view !== 'overview') {
          navigate('overview')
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
  }, [ingestRawInputs, navigate, syncAndroidBackgroundQueue, updateUi])

  function handleIngestEvents(newEvents: ParsedSmsEvent[]) {
    const prev = stateRef.current
    const existingIds = new Set(prev.events.map((e) => e.id))
    const fresh = newEvents.filter((e) => !existingIds.has(e.id))
    if (fresh.length === 0) {
      showToast('Already saved')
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
    showToast(`Saved ${fresh.length} alert(s)`)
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
    showToast('Updated saved alerts')
  }

  function handleUpdateMandate(id: string, patch: Partial<Mandate>) {
    setState((prev) => ({
      ...prev,
      mandates: prev.mandates.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      lastSyncedAt: Date.now(),
    }))
    showToast('Updated')
  }

  function handleDeleteMandate(id: string) {
    setState((prev) => {
      const target = prev.mandates.find((m) => m.id === id)
      const removeEventIds = new Set(target?.eventIds ?? [])
      return {
        ...prev,
        events:
          removeEventIds.size > 0
            ? prev.events.filter((e) => !removeEventIds.has(e.id))
            : prev.events,
        mandates: prev.mandates.filter((m) => m.id !== id),
        lastSyncedAt: Date.now(),
      }
    })
    updateUi({ selectedMandateId: null })
    showToast('Removed')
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
      showToast('Already saved')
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
    showToast(`Imported ${fresh.length} AutoPay(s)`)
  }

  function handleClearDemo() {
    const next: PersistedState = { events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() }
    stateRef.current = next
    setState(next)
    updateUi({ selectedMandateId: null })
    showToast('Demo cleared')
  }

  function handleResetDemo() {
    const demo = createInitialDemoState()
    stateRef.current = demo
    setState(demo)
    updateUi({ selectedMandateId: null })
    showToast('Demo loaded')
  }

  function handleClearAll() {
    clearAllStorage()
    clearUiState()
    const next: PersistedState = { events: [], mandates: [], isDemoMode: false, lastSyncedAt: Date.now() }
    stateRef.current = next
    setState(next)
    updateUi({
      view: 'overview',
      selectedMandateId: null,
      showSettings: false,
      subsSearch: '',
      myUpiSearch: '',
      lastLaunchedApp: null,
      scannerText: '',
      scrollY: 0,
    })
    showToast('All data cleared')
  }

  const navItems: Array<{
    id: AppView
    label: string
    icon: typeof Home
    badge?: number
  }> = [
    {
      id: 'overview',
      label: 'Home',
      icon: Home,
      badge: urgentCount || undefined,
    },
    { id: 'mandates', label: 'Subs', icon: Layers },
    { id: 'cancel-hub', label: 'MyUPI', icon: Smartphone },
    { id: 'scanner', label: 'Scan', icon: ScanText },
  ]

  const activeNavView: AppView = ui.view === 'calendar' ? 'mandates' : ui.view

  return (
    <div className="app-shell">
      {/* Branded Cold-Start Splash Screen */}
      {splashStage !== 'hidden' && (
        <div
          className={`splash-overlay ${splashStage === 'fading' ? 'fading' : ''}`}
          aria-hidden="true"
        >
          <div className="splash-content">
            <div className="splash-emblem">
              <ShieldCheck size={42} strokeWidth={2.3} />
            </div>
            <div className="splash-wordmark">MandateGuard</div>
            <div className="splash-tagline">Local AutoPay Guard</div>
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} strokeWidth={2.4} />
          </div>
          <div>
            <div className="brand-name">MandateGuard</div>
            <div className="brand-sub">AutoPay Guard</div>
          </div>
        </div>

        <nav className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${activeNavView === item.id ? 'active' : ''}`}
                onClick={() => navigate(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
              </button>
            )
          })}
        </nav>

        <button
          type="button"
          className="nav-btn"
          style={{ marginBottom: 8 }}
          onClick={() => updateUi({ showSettings: true, settingsSection: 'general' })}
        >
          <Settings size={18} />
          <span>Settings</span>
        </button>

        <div className="privacy-pill-card">
          <div className="privacy-pill-head">
            <Lock size={13} /> On-device only
          </div>
          <p>Zero cloud · OTPs ignored</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-title-group">
            <div className="mobile-brand">
              <div className="brand-mark" style={{ width: 28, height: 28, borderRadius: 8 }}>
                <ShieldCheck size={16} strokeWidth={2.4} />
              </div>
              <span>MandateGuard</span>
            </div>
            <h1 className="desktop-page-title">{VIEW_TITLE[activeNavView]}</h1>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Settings"
              onClick={() => updateUi({ showSettings: true, settingsSection: 'general' })}
            >
              <Settings size={19} />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => updateUi({ showAddModal: true })}
            >
              <Plus size={15} /> Add
            </button>
          </div>
        </header>

        <main className="content">
          {clipboardCandidate && (
            <div className="return-strip" style={{ marginBottom: 14 }} role="status">
              <button
                type="button"
                className="return-strip-main"
                onClick={() => {
                  ingestRawInputs([clipboardCandidate], 'Saved copied alert')
                  setClipboardCandidate(null)
                }}
              >
                <ClipboardPaste size={15} />
                <span>AutoPay SMS in clipboard · Save now</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                style={{ width: 28, height: 28, padding: 0 }}
                aria-label="Dismiss clipboard alert"
                onClick={() => setClipboardCandidate(null)}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {activeNavView === 'overview' && (
            <OverviewView
              mandates={state.mandates}
              isDemoMode={state.isDemoMode}
              onSelectMandate={(m) => updateUi({ selectedMandateId: m.id })}
              onNavigate={navigate}
              onOpenAddModal={() => updateUi({ showAddModal: true })}
              onClearDemo={handleClearDemo}
            />
          )}

          {activeNavView === 'mandates' && (
            <MandatesView
              mandates={state.mandates}
              tab={ui.subsTab}
              search={ui.subsSearch}
              mode={ui.subsMode}
              onTabChange={(subsTab) => updateUi({ subsTab })}
              onSearchChange={(subsSearch) => updateUi({ subsSearch })}
              onModeChange={(subsMode) => updateUi({ subsMode })}
              onSelectMandate={(m) => updateUi({ selectedMandateId: m.id })}
              onOpenAddModal={() => updateUi({ showAddModal: true })}
            />
          )}

          {activeNavView === 'cancel-hub' && (
            <CancelHubView
              filter={ui.myUpiFilter}
              search={ui.myUpiSearch}
              lastLaunchedApp={ui.lastLaunchedApp}
              onFilterChange={(myUpiFilter) => updateUi({ myUpiFilter })}
              onSearchChange={(myUpiSearch) => updateUi({ myUpiSearch })}
              onAppLaunched={(name) => updateUi({ lastLaunchedApp: { name, at: Date.now() } })}
              onDismissLastLaunched={() => updateUi({ lastLaunchedApp: null })}
              onImportMandates={handleImportMandates}
              onToast={showToast}
            />
          )}

          {activeNavView === 'scanner' && (
            <ScannerView
              events={state.events}
              senderInput={ui.scannerSender}
              rawText={ui.scannerText}
              onSenderChange={(scannerSender) => updateUi({ scannerSender })}
              onRawTextChange={(scannerText) => updateUi({ scannerText })}
              onIngestEvents={handleIngestEvents}
              onReparseEvents={handleReparseEvents}
            />
          )}
        </main>
      </div>

      {/* Clean 4-Tab Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`bnav-btn ${activeNavView === item.id ? 'active' : ''}`}
              onClick={() => navigate(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
              {item.badge !== undefined && <span className="bnav-dot" aria-hidden="true" />}
            </button>
          )
        })}
      </nav>

      {/* Mandate Detail Drawer */}
      {selectedMandate && (
        <MandateDrawer
          mandate={selectedMandate}
          events={state.events}
          onClose={() => updateUi({ selectedMandateId: null })}
          onUpdate={handleUpdateMandate}
          onDelete={handleDeleteMandate}
          onOpenDispute={(m) => {
            updateUi({
              selectedMandateId: null,
              showSettings: true,
              settingsSection: 'dispute',
              disputeMandateId: m.id,
            })
          }}
        />
      )}

      {/* Add Manual Subscription Modal */}
      {ui.showAddModal && (
        <AddManualModal
          onClose={() => updateUi({ showAddModal: false })}
          onAdd={handleAddManual}
        />
      )}

      {/* Settings Modal (Alerts, Dispute Letter, Backup, Rule Pack, Reset) */}
      {ui.showSettings && (
        <SettingsModal
          mandates={state.mandates}
          isDemoMode={state.isDemoMode}
          initialSection={ui.settingsSection}
          initialDisputeMandateId={ui.disputeMandateId}
          onSectionChange={(settingsSection) => updateUi({ settingsSection })}
          onClose={() => updateUi({ showSettings: false })}
          onSyncAndroid={syncAndroidBackgroundQueue}
          onCheckClipboard={handleCheckClipboard}
          onExportJson={() => {
            exportAsJson(state)
            showToast('JSON exported')
          }}
          onExportCsv={() => {
            exportMandatesAsCsv(state.mandates)
            showToast('CSV exported')
          }}
          onClearDemo={handleClearDemo}
          onResetDemo={handleResetDemo}
          onClearAll={handleClearAll}
          onOpenWizard={() => setShowOnboarding(true)}
          onOpenPrivacyPolicy={() => setShowPrivacyPolicy(true)}
          onToast={showToast}
        />
      )}

      {/* Simplified First-Launch Welcome Modal */}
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
              showToast('Started fresh')
            }
            if (navigateTo) navigate(navigateTo)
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
