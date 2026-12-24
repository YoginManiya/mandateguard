import { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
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

interface MyUpiAppLauncherProps {
  onImportMandates: (mandates: Mandate[]) => void
  onToast: (msg: string) => void
}

type FilterKey = 'all' | 'myupi' | 'direct' | 'sihub' | 'stores'

const FILTERS: Array<{ id: FilterKey; label: string }> = [
  { id: 'all', label: 'All Apps (34)' },
  { id: 'myupi', label: 'MyUPI Official (20)' },
  { id: 'direct', label: 'GPay / Others (4)' },
  { id: 'sihub', label: 'Card SIHUB (8)' },
  { id: 'stores', label: 'App Stores (2)' },
]

const SAMPLE_IMPORT = `Netflix - ₹649 - Monthly - Active
Spotify ₹119 monthly Paytm
ZEE5 Rs 1199 yearly
Canva Pro | 500 | PhonePe | 2026-12-28`

export function MyUpiAppLauncher({ onImportMandates, onToast }: MyUpiAppLauncherProps) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [selectedApp, setSelectedApp] = useState<HubAppItem | null>(null)
  const [showImporterFor, setShowImporterFor] = useState<string | null>(null)
  const [importText, setImportText] = useState('')

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase()
    return HUB_APPS.filter((app) => {
      if (filter === 'myupi' && !app.supportsMyUpi) return false
      if (filter === 'direct' && app.category !== 'direct_upi') return false
      if (filter === 'sihub' && app.category !== 'sihub_card') return false
      if (filter === 'stores' && app.category !== 'app_store') return false
      if (q && !`${app.name} ${app.shortName} ${app.note}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [search, filter])

  const importDrafts = useMemo(() => {
    if (!importText.trim()) return []
    return parsePortalMandateList(importText, showImporterFor || 'MyUPI')
  }, [importText, showImporterFor])

  async function handleOpenApp(app: HubAppItem) {
    const mode = await launchExternalAppOrUrl({
      androidPackage: app.androidPackage,
      webUrl: app.webUrl,
      iosStoreUrl: app.iosStoreUrl,
    })
    onToast(
      mode === 'app'
        ? `Opened ${app.shortName} — follow the MyUPI steps, then return to import!`
        : `Opened ${app.shortName} guide/portal`
    )
  }

  function handleConfirmImport() {
    if (importDrafts.length === 0) return
    const created = draftsToMandates(importDrafts)
    onImportMandates(created)
    setImportText('')
    setShowImporterFor(null)
    setSelectedApp(null)
  }

  return (
    <section className="card stack">
      <div className="card-header" style={{ marginBottom: 2 }}>
        <div>
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <ShieldCheck size={18} color="#059669" /> MyUPI App Launcher (Same as upihelp.npci.org.in)
          </h2>
          <p className="card-subtitle">
            Tap any app icon to jump straight to its official AutoPay / MyUPI screen — then import what you find back here.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowImporterFor('MyUPI')}
        >
          <ClipboardPaste size={14} /> Import List
        </button>
      </div>

      {/* Honest Dec 2026 NPCI reality notice */}
      <div
        style={{
          padding: '10px 13px',
          borderRadius: 'var(--radius-md)',
          background: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#1e3a8a',
          fontSize: 12.5,
          lineHeight: 1.5,
          display: 'flex',
          gap: 9,
          alignItems: 'flex-start',
        }}
      >
        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Dec 2026 NPCI Update:</strong> NPCI removed website OTP login on <code>upihelp.npci.org.in</code> to prevent OTP scams. <strong>MyUPI now opens only inside 20 supported UPI/Bank apps</strong> (no third-party app can fetch your MyUPI mandates silently without an NPCI PSP license). <strong>Google Pay, Amazon Pay, CRED &amp; WhatsApp</strong> do not have MyUPI yet — tap <strong>BHIM</strong>, <strong>PhonePe</strong>, or <strong>Paytm</strong> to view mandates across ALL apps at once!
        </div>
      </div>

      {/* Search + Category Chips */}
      <div className="toolbar" style={{ marginBottom: 2 }}>
        <div className="search-wrap">
          <Search size={16} />
          <input
            type="search"
            className="input"
            placeholder="Search BHIM, PhonePe, Paytm, GPay, SBI, HDFC, Kotak..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="chip-bar">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`chip ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* App Icon Grid */}
      {filteredApps.length === 0 ? (
        <div className="empty-state" style={{ padding: '20px 10px' }}>
          <p style={{ margin: 0 }}>No apps match &ldquo;{search}&rdquo;.</p>
        </div>
      ) : (
        <div className="app-launcher-grid">
          {filteredApps.map((app) => (
            <button
              key={app.id}
              type="button"
              className="app-tile"
              onClick={() => setSelectedApp(app)}
            >
              {app.fastestBadge && <span className="app-tile-pill fast">Fastest</span>}
              {!app.fastestBadge && app.supportsMyUpi && (
                <span className="app-tile-pill myupi">MyUPI</span>
              )}
              {app.category === 'direct_upi' && (
                <span className="app-tile-pill warn">No MyUPI</span>
              )}
              {app.category === 'sihub_card' && (
                <span className="app-tile-pill sihub">Card SI</span>
              )}
              <div className="app-tile-icon" style={{ background: app.accent }}>
                {app.monogram}
              </div>
              <span className="app-tile-name">{app.shortName}</span>
            </button>
          ))}
        </div>
      )}

      {/* Selected App Action Modal */}
      {selectedApp && (
        <div
          className="backdrop center"
          onClick={() => setSelectedApp(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedApp.name}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="app-tile-icon" style={{ background: selectedApp.accent, width: 42, height: 42 }}>
                  {selectedApp.monogram}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{selectedApp.name}</h3>
                  <div style={{ display: 'flex', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                    {selectedApp.supportsMyUpi ? (
                      <span className="badge badge-safe">
                        <CheckCircle2 size={11} /> Official MyUPI Supported
                      </span>
                    ) : selectedApp.category === 'direct_upi' ? (
                      <span className="badge badge-warn">Not on MyUPI Yet</span>
                    ) : selectedApp.category === 'sihub_card' ? (
                      <span className="badge badge-info">Card SIHUB Portal</span>
                    ) : (
                      <span className="badge badge-neutral">App Store Billing</span>
                    )}
                  </div>
                </div>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setSelectedApp(null)} aria-label="Close">
                <X size={19} />
              </button>
            </div>

            <div className="drawer-body stack">
              <div
                style={{
                  background: 'var(--bg-surface-alt)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: 14,
                }}
              >
                <div className="info-box-label" style={{ marginBottom: 8 }}>Exact Steps Inside {selectedApp.shortName}</div>
                <ol className="steps-list">
                  {selectedApp.steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: selectedApp.supportsMyUpi ? 'var(--emerald-bg)' : 'var(--amber-bg)',
                  border: `1px solid ${selectedApp.supportsMyUpi ? 'var(--emerald-border)' : 'var(--amber-border)'}`,
                  color: selectedApp.supportsMyUpi ? 'var(--emerald-700)' : 'var(--amber-700)',
                  fontSize: 12.5,
                }}
              >
                <strong>Note:</strong> {selectedApp.note}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1, minWidth: 160 }}
                  onClick={() => void handleOpenApp(selectedApp)}
                >
                  Open {selectedApp.shortName} <ExternalLink size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ flex: 1, minWidth: 160 }}
                  onClick={() => {
                    const name = selectedApp.shortName
                    setSelectedApp(null)
                    setShowImporterFor(name)
                  }}
                >
                  <ClipboardPaste size={14} /> Import Found Mandates
                </button>
              </div>

              {selectedApp.supportsMyUpi && (
                <a
                  href="https://upihelp.npci.org.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost btn-sm"
                  style={{ alignSelf: 'flex-start' }}
                >
                  Open NPCI QR Guide (upihelp.npci.org.in) <ExternalLink size={12} />
                </a>
              )}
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
          aria-label="Import Mandates from App"
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                  Import Mandates from {showImporterFor}
                </h3>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                  Type or paste mandates you saw in MyUPI / GPay / SIHUB — one per line.
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setShowImporterFor(null)} aria-label="Close">
                <X size={19} />
              </button>
            </div>

            <div className="drawer-body stack">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  Supports CSV, tables, or plain lines like <code>Netflix 649 monthly</code>
                </span>
                <button
                  type="button"
                  className="chip"
                  onClick={() => setImportText(SAMPLE_IMPORT)}
                >
                  Load Example Lines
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
                    Preview ({importDrafts.length} mandate{importDrafts.length === 1 ? '' : 's'} detected)
                  </div>
                  {importDrafts.map((d) => (
                    <div
                      key={d.id}
                      className="timeline-item"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '8px 12px' }}
                    >
                      <div>
                        <strong style={{ fontSize: 13 }}>{d.merchantName}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                          {d.frequency} • {d.status} • {d.upiApp || d.issuer}
                          {d.nextDueDate ? ` • Due ${d.nextDueDate}` : ''}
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
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowImporterFor(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={importDrafts.length === 0}
                onClick={handleConfirmImport}
              >
                <Sparkles size={14} /> Import {importDrafts.length || ''} Mandate{importDrafts.length === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
