import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  ExternalLink,
  Info,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { HUB_APPS, type HubAppItem } from '../data/myUpiApps'
import { draftsToMandates, parsePortalMandateList } from '../parser/portalImporter'
import { formatInr } from '../parser/smsParser'
import type { Mandate } from '../types/mandate'
import { launchExternalAppOrUrl } from '../utils/mobileBridge'
import type { LastLaunchedApp, MyUpiFilterKey } from '../utils/uiState'

interface MyUpiAppLauncherProps {
  filter: MyUpiFilterKey
  search: string
  lastLaunchedApp: LastLaunchedApp | null
  onFilterChange: (filter: MyUpiFilterKey) => void
  onSearchChange: (search: string) => void
  onAppLaunched: (name: string) => void
  onDismissLastLaunched: () => void
  onImportMandates: (mandates: Mandate[]) => void
  onToast: (msg: string) => void
}

const NPCI_MYUPI_URL = 'https://upihelp.npci.org.in/'
const POPULAR_IDS = ['phonepe', 'paytm', 'bhim', 'gpay', 'amazon-pay', 'navi']

const FILTERS: Array<{ id: MyUpiFilterKey; label: string }> = [
  { id: 'myupi', label: 'MyUPI' },
  { id: 'direct', label: 'Other UPI' },
  { id: 'sihub', label: 'Cards' },
  { id: 'stores', label: 'Stores' },
]

const QUICK_PATHS: Record<string, string> = {
  bhim: 'Home → MyUPI',
  phonepe: '? Help → MyUPI',
  paytm: 'Profile → Settings → MyUPI',
  gpay: 'Profile → Autopay',
  'amazon-pay': 'Amazon Pay → Subscriptions',
  navi: 'Profile → MyUPI',
  'play-store': 'Payments & subscriptions',
  'apple-store': 'Settings → Subscriptions',
}

function getQuickPathHint(app: HubAppItem): string {
  if (QUICK_PATHS[app.id]) return QUICK_PATHS[app.id]
  if (app.supportsMyUpi) return 'Open → MyUPI → Mandates'
  if (app.category === 'sihub_card') return 'Login → Standing Instructions'
  return 'Subscriptions / AutoPay'
}

export function MyUpiAppLauncher({
  filter,
  search,
  lastLaunchedApp,
  onFilterChange,
  onSearchChange,
  onAppLaunched,
  onDismissLastLaunched,
  onImportMandates,
  onToast,
}: MyUpiAppLauncherProps) {
  const [showAll, setShowAll] = useState(false)
  const [infoApp, setInfoApp] = useState<HubAppItem | null>(null)
  const [showImporterFor, setShowImporterFor] = useState<string | null>(null)
  const [importText, setImportText] = useState('')

  const popularApps = useMemo(
    () =>
      POPULAR_IDS.map((id) => HUB_APPS.find((a) => a.id === id)).filter(
        (a): a is HubAppItem => Boolean(a)
      ),
    []
  )

  const extraApps = useMemo(() => {
    const q = search.trim().toLowerCase()
    return HUB_APPS.filter((app) => {
      if (q) return `${app.name} ${app.shortName}`.toLowerCase().includes(q)
      if (filter === 'myupi') return app.supportsMyUpi
      if (filter === 'direct') return app.category === 'direct_upi'
      if (filter === 'sihub') return app.category === 'sihub_card'
      if (filter === 'stores') return app.category === 'app_store'
      return true
    })
  }, [search, filter])

  const importDrafts = useMemo(() => {
    if (!importText.trim()) return []
    return parsePortalMandateList(importText, showImporterFor || 'MyUPI')
  }, [importText, showImporterFor])

  async function handleOpenOfficialPortal() {
    onAppLaunched('MyUPI')
    await launchExternalAppOrUrl({ webUrl: NPCI_MYUPI_URL })
    onToast('Opened official NPCI MyUPI')
  }

  async function handleOneTapLaunch(app: HubAppItem) {
    onAppLaunched(app.shortName)
    const hint = getQuickPathHint(app)
    const mode = await launchExternalAppOrUrl({
      androidPackage: app.androidPackage,
      webUrl: app.webUrl,
      iosStoreUrl: app.iosStoreUrl,
    })
    onToast(mode === 'app' ? `${app.shortName}: ${hint}` : `Opened ${app.shortName}`)
  }

  function handleConfirmImport() {
    if (importDrafts.length === 0) return
    onImportMandates(draftsToMandates(importDrafts))
    setImportText('')
    setShowImporterFor(null)
    setInfoApp(null)
    onDismissLastLaunched()
  }

  function renderAppTile(app: HubAppItem) {
    return (
      <div key={app.id} className="app-tile-wrap">
        <button
          type="button"
          className="app-tile"
          onClick={() => void handleOneTapLaunch(app)}
          aria-label={`Open ${app.name}`}
        >
          <div className="app-tile-icon" style={{ background: app.accent }}>
            {app.monogram}
          </div>
          <span className="app-tile-name">{app.shortName}</span>
        </button>
        <button
          type="button"
          className="app-tile-info"
          aria-label={`Steps for ${app.shortName}`}
          onClick={(e) => {
            e.stopPropagation()
            setInfoApp(app)
          }}
        >
          <Info size={13} />
        </button>
      </div>
    )
  }

  return (
    <div className="stack">
      {lastLaunchedApp && (
        <div className="return-strip" role="status">
          <button
            type="button"
            className="return-strip-main"
            onClick={() => setShowImporterFor(lastLaunchedApp.name)}
          >
            <ClipboardPaste size={15} />
            <span>
              Back from <strong>{lastLaunchedApp.name}</strong> · Import AutoPays
            </span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28, padding: 0 }}
            aria-label="Dismiss"
            onClick={onDismissLastLaunched}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Primary Action: Real NPCI MyUPI Auto-Verify Portal */}
      <section className="npci-hero-card">
        <div className="npci-hero-head">
          <ShieldCheck size={20} color="#34d399" />
          <span>Official NPCI MyUPI</span>
        </div>
        <p className="npci-hero-copy">
          Verifies via PhonePe, Paytm or BHIM in 1–2 seconds and shows every UPI AutoPay across your apps.
        </p>
        <div className="npci-hero-actions">
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => void handleOpenOfficialPortal()}
          >
            Open upihelp.npci.org.in <ExternalLink size={14} />
          </button>
          <button
            type="button"
            className="btn npci-import-btn"
            onClick={() => setShowImporterFor(lastLaunchedApp?.name || 'MyUPI')}
          >
            <ClipboardPaste size={14} /> Import
          </button>
        </div>
        <p className="npci-hero-honest">
          PhonePe only returns AutoPay data to NPCI&apos;s signed site — third-party apps can&apos;t auto-pull it.
        </p>
      </section>

      {/* Only the 6 Popular Apps by Default */}
      <section className="card clean-card stack" style={{ gap: 12 }}>
        <div className="card-header" style={{ marginBottom: 0 }}>
          <h2 className="card-title">Quick Open</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setShowAll((prev) => !prev)}
          >
            {showAll ? 'Hide more' : 'More banks & cards'}
            {showAll ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        <div className="app-launcher-grid popular-grid">
          {popularApps.map(renderAppTile)}
        </div>

        {showAll && (
          <div className="stack" style={{ gap: 10, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
            <div className="search-wrap" style={{ minWidth: 0 }}>
              <Search size={16} />
              <input
                type="search"
                className="input"
                placeholder="Search banks or portals..."
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
              />
            </div>

            <div className="chip-bar scroll-chips">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`chip ${filter === f.id && !search.trim() ? 'active' : ''}`}
                  onClick={() => {
                    onSearchChange('')
                    onFilterChange(f.id)
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="app-launcher-grid">{extraApps.map(renderAppTile)}</div>
          </div>
        )}
      </section>

      {/* Optional Info Sheet */}
      {infoApp && (
        <div
          className="backdrop center"
          onClick={() => setInfoApp(null)}
          role="dialog"
          aria-modal="true"
          aria-label={infoApp.name}
        >
          <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <div className="app-tile-icon" style={{ background: infoApp.accent, width: 40, height: 40 }}>
                  {infoApp.monogram}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>{infoApp.name}</h3>
                  {infoApp.supportsMyUpi && (
                    <span className="badge badge-safe" style={{ marginTop: 3 }}>
                      <CheckCircle2 size={10} /> MyUPI
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setInfoApp(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
            <div className="drawer-body stack">
              <ol className="steps-list">
                {infoApp.steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const target = infoApp
                  setInfoApp(null)
                  void handleOneTapLaunch(target)
                }}
              >
                Open {infoApp.shortName} <ExternalLink size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Importer Modal */}
      {showImporterFor && (
        <div
          className="backdrop center"
          onClick={() => setShowImporterFor(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Import AutoPays"
        >
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                  Import from {showImporterFor}
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                  Type or paste one AutoPay per line (e.g. <code>Netflix 649 monthly</code>)
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setShowImporterFor(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <div className="drawer-body stack">
              <textarea
                className="textarea"
                placeholder={`Netflix 649 monthly\nSpotify 119 monthly Paytm\nZEE5 1199 yearly`}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />

              {importDrafts.length > 0 && (
                <div className="stack" style={{ gap: 6 }}>
                  {importDrafts.map((d) => (
                    <div
                      key={d.id}
                      className="timeline-item"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 13 }}>{d.merchantName}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {d.frequency} · {d.upiApp || d.issuer}
                        </div>
                      </div>
                      <span className="mono" style={{ fontWeight: 700, fontSize: 13.5 }}>
                        {formatInr(d.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="drawer-foot" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowImporterFor(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={importDrafts.length === 0}
                onClick={handleConfirmImport}
              >
                <Sparkles size={14} /> Save {importDrafts.length || ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
