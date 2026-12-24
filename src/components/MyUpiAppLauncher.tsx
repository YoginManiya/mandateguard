import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Info,
  Search,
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

const FILTERS: Array<{ id: MyUpiFilterKey; label: string }> = [
  { id: 'myupi', label: 'MyUPI (20)' },
  { id: 'direct', label: 'Other UPI' },
  { id: 'sihub', label: 'Cards' },
  { id: 'stores', label: 'Stores' },
]

const QUICK_PATHS: Record<string, string> = {
  bhim: 'Home → MyUPI',
  phonepe: '? Help → MyUPI',
  paytm: 'Profile → Settings → MyUPI',
  gpay: 'Profile → Autopay',
  amazonpay: 'Amazon Pay → Subscriptions',
  cred: 'Settings → Autopay',
  whatsapp: 'Payments → Autopay',
  'play-store': 'Payments & subscriptions',
  'apple-store': 'Settings → Subscriptions',
}

const SAMPLE_IMPORT = `Netflix - ₹649 - Monthly - Active
Spotify ₹119 monthly Paytm
ZEE5 Rs 1199 yearly
Canva Pro | 500 | PhonePe | 2026-12-28`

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
  const [infoApp, setInfoApp] = useState<HubAppItem | null>(null)
  const [showImporterFor, setShowImporterFor] = useState<string | null>(null)
  const [importText, setImportText] = useState('')

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase()
    return HUB_APPS.filter((app) => {
      if (q) {
        return `${app.name} ${app.shortName}`.toLowerCase().includes(q)
      }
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

  async function handleOneTapLaunch(app: HubAppItem) {
    onAppLaunched(app.shortName)
    const hint = getQuickPathHint(app)
    const mode = await launchExternalAppOrUrl({
      androidPackage: app.androidPackage,
      webUrl: app.webUrl,
      iosStoreUrl: app.iosStoreUrl,
    })
    onToast(
      mode === 'app'
        ? `${app.shortName}: ${hint}`
        : `Opened ${app.shortName} · ${hint}`
    )
  }

  function handleConfirmImport() {
    if (importDrafts.length === 0) return
    const created = draftsToMandates(importDrafts)
    onImportMandates(created)
    setImportText('')
    setShowImporterFor(null)
    setInfoApp(null)
    onDismissLastLaunched()
  }

  return (
    <div className="stack">
      {/* Return-from-app quick import strip */}
      {lastLaunchedApp && (
        <div className="return-strip" role="status">
          <button
            type="button"
            className="return-strip-main"
            onClick={() => setShowImporterFor(lastLaunchedApp.name)}
          >
            <ClipboardPaste size={15} />
            <span>
              Back from <strong>{lastLaunchedApp.name}</strong> · + Import AutoPays you saw
            </span>
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            style={{ width: 28, height: 28, padding: 0 }}
            aria-label="Dismiss import prompt"
            onClick={onDismissLastLaunched}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <section className="card clean-card stack">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">MyUPI Launcher</h2>
            <p className="card-subtitle">Tap any icon to open its AutoPay list</p>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setShowImporterFor(lastLaunchedApp?.name || 'MyUPI')}
          >
            <ClipboardPaste size={14} /> Import
          </button>
        </div>

        {/* Honest single-line NPCI reality note */}
        <p className="myupi-note">
          NPCI runs MyUPI inside these 20 apps only — third-party apps can&apos;t silently auto-fetch mandates without an NPCI PSP license. GPay, Amazon Pay &amp; CRED users can open <strong>BHIM</strong>, <strong>PhonePe</strong>, or <strong>Paytm</strong> to see every app&apos;s AutoPays.
        </p>

        {/* Search + 4 Clean Filter Chips */}
        <div className="search-wrap" style={{ minWidth: 0 }}>
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Find BHIM, PhonePe, Paytm, GPay, SBI..."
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

        {/* Clean 1-Tap App Icon Grid */}
        {filteredApps.length === 0 ? (
          <div className="empty-state" style={{ padding: '20px 10px' }}>
            <p style={{ margin: 0 }}>No apps match &ldquo;{search}&rdquo;.</p>
          </div>
        ) : (
          <div className="app-launcher-grid">
            {filteredApps.map((app) => (
              <div key={app.id} className="app-tile-wrap">
                <button
                  type="button"
                  className="app-tile"
                  onClick={() => void handleOneTapLaunch(app)}
                  aria-label={`Open ${app.name}`}
                >
                  {app.fastestBadge && <span className="app-tile-dot" title="Fastest MyUPI" />}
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
            ))}
          </div>
        )}
      </section>

      {/* Optional Info Sheet (only opened via subtle info icon) */}
      {infoApp && (
        <div
          className="backdrop center"
          onClick={() => setInfoApp(null)}
          role="dialog"
          aria-modal="true"
          aria-label={infoApp.name}
        >
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <div className="app-tile-icon" style={{ background: infoApp.accent, width: 40, height: 40 }}>
                  {infoApp.monogram}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>{infoApp.name}</h3>
                  <div style={{ marginTop: 2 }}>
                    {infoApp.supportsMyUpi ? (
                      <span className="badge badge-safe">
                        <CheckCircle2 size={10} /> MyUPI
                      </span>
                    ) : infoApp.category === 'direct_upi' ? (
                      <span className="badge badge-warn">Not on MyUPI</span>
                    ) : infoApp.category === 'sihub_card' ? (
                      <span className="badge badge-info">Card SIHUB</span>
                    ) : (
                      <span className="badge badge-neutral">App Store</span>
                    )}
                  </div>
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

              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-muted)' }}>{infoApp.note}</p>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1, minWidth: 140 }}
                  onClick={() => {
                    const target = infoApp
                    setInfoApp(null)
                    void handleOneTapLaunch(target)
                  }}
                >
                  Open {infoApp.shortName} <ExternalLink size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1, minWidth: 140 }}
                  onClick={() => {
                    const name = infoApp.shortName
                    setInfoApp(null)
                    setShowImporterFor(name)
                  }}
                >
                  <ClipboardPaste size={14} /> Import List
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Mandate List Importer Modal */}
      {showImporterFor && (
        <div
          className="backdrop center"
          onClick={() => setShowImporterFor(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Import Mandates"
        >
          <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                  Import from {showImporterFor}
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                  Paste or type one AutoPay per line.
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  e.g. <code>Netflix 649 monthly</code>
                </span>
                <button
                  type="button"
                  className="chip"
                  onClick={() => setImportText(SAMPLE_IMPORT)}
                >
                  Try Example
                </button>
              </div>

              <textarea
                className="textarea"
                placeholder={SAMPLE_IMPORT}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
              />

              {importDrafts.length > 0 && (
                <div className="stack" style={{ gap: 6 }}>
                  <div className="info-box-label">
                    Ready to save ({importDrafts.length})
                  </div>
                  {importDrafts.map((d) => (
                    <div
                      key={d.id}
                      className="timeline-item"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: '8px 12px',
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 13 }}>{d.merchantName}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {d.frequency} · {d.status} · {d.upiApp || d.issuer}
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
                <Sparkles size={14} /> Import {importDrafts.length || ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
