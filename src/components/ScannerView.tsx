import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  ShieldCheck,
  Upload,
  ScanText,
  CheckCircle2,
  Ban,
  AlertCircle,
  Lock,
} from 'lucide-react'
import { QUICK_TEST_TEMPLATES } from '../data/sampleSms'
import { formatInr, parseRawBatch } from '../parser/smsParser'
import type { ParsedSmsEvent, ShieldStats } from '../types/mandate'

interface ScannerViewProps {
  events: ParsedSmsEvent[]
  shieldStats: ShieldStats
  onIngestEvents: (newEvents: ParsedSmsEvent[]) => void
}

const EVENT_LABELS: Record<ParsedSmsEvent['eventType'], { label: string; cls: string }> = {
  pre_debit: { label: '24h Pre-Debit Alert', cls: 'badge badge-warn' },
  mandate_created: { label: 'Mandate Created', cls: 'badge badge-info' },
  debit_executed: { label: 'AutoPay Executed', cls: 'badge badge-safe' },
  mandate_paused: { label: 'Mandate Paused', cls: 'badge badge-neutral' },
  mandate_revoked: { label: 'Mandate Cancelled', cls: 'badge badge-neutral' },
  debit_failed: { label: 'Debit Failed', cls: 'badge badge-danger' },
  ignored_otp: { label: 'OTP Blocked', cls: 'badge badge-danger' },
  ignored_promo: { label: 'Spam Blocked', cls: 'badge badge-neutral' },
  unknown: { label: 'Ignored (Non-AutoPay)', cls: 'badge badge-neutral' },
}

export function ScannerView({ events, shieldStats, onIngestEvents }: ScannerViewProps) {
  const [senderInput, setSenderInput] = useState('AD-HDFCBK')
  const [rawText, setRawText] = useState('')
  const [importFeedback, setImportFeedback] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const livePreview = useMemo(() => {
    if (!rawText.trim()) return []
    const withSender =
      /^(from|sender)\s*:/i.test(rawText.trim()) ||
      /^[A-Z]{2}-[A-Z0-9]{4,10}:/i.test(rawText.trim()) ||
      rawText.trim().startsWith('<') ||
      rawText.trim().startsWith('[') ||
      rawText.trim().startsWith('{')
        ? rawText
        : `From: ${senderInput}\n${rawText}`
    return parseRawBatch(withSender, 'paste')
  }, [rawText, senderInput])

  function handleSaveScan() {
    if (livePreview.length === 0) return
    onIngestEvents(livePreview)
    const blocked = livePreview.filter((e) => e.eventType === 'ignored_otp' || e.eventType === 'ignored_promo').length
    const kept = livePreview.filter(
      (e) => !['ignored_otp', 'ignored_promo', 'unknown'].includes(e.eventType)
    ).length
    setImportFeedback(
      `Processed ${livePreview.length} SMS locally: ${kept} mandate event(s) added, ${blocked} OTP/spam dropped.`
    )
    setRawText('')
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const content = String(reader.result || '')
      const source = file.name.endsWith('.xml')
        ? 'xml_import'
        : file.name.endsWith('.json')
        ? 'json_import'
        : 'paste'
      const parsed = parseRawBatch(content, source)
      if (parsed.length === 0) {
        setImportFeedback('No readable SMS entries found in that file.')
        return
      }
      onIngestEvents(parsed)
      const kept = parsed.filter(
        (ev) => !['ignored_otp', 'ignored_promo', 'unknown'].includes(ev.eventType)
      ).length
      const blocked = parsed.filter(
        (ev) => ev.eventType === 'ignored_otp' || ev.eventType === 'ignored_promo'
      ).length
      setImportFeedback(
        `Imported "${file.name}" 100% locally: ${parsed.length} scanned → ${kept} mandate events extracted, ${blocked} OTP/spam blocked.`
      )
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div className="stack-lg">
      {/* Privacy Shield Summary */}
      <section className="kpi-grid" aria-label="Privacy shield metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total SMS Scanned</span>
            <ScanText size={15} />
          </div>
          <div className="kpi-value tabular">{shieldStats.totalScanned}</div>
          <div className="kpi-note">Processed in browser memory</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Mandate Events Kept</span>
            <CheckCircle2 size={15} color="#059669" />
          </div>
          <div className="kpi-value safe tabular">{shieldStats.mandateEventsParsed}</div>
          <div className="kpi-note">AutoPay, PDN, Card SI &amp; eNACH</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>OTPs Blocked</span>
            <Lock size={15} color="#b91c1c" />
          </div>
          <div className="kpi-value danger tabular">{shieldStats.otpsBlocked}</div>
          <div className="kpi-note">Dropped immediately — never stored</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Promo Spam Dropped</span>
            <Ban size={15} />
          </div>
          <div className="kpi-value tabular">{shieldStats.promosBlocked}</div>
          <div className="kpi-note">{shieldStats.fieldsRedacted} sensitive fields masked</div>
        </div>
      </section>

      <div className="two-col">
        {/* Paste & Parse Card */}
        <section className="card stack">
          <div>
            <h2 className="card-title">Smart SMS Parser (100% On-Device)</h2>
            <p className="card-subtitle">
              Paste one or multiple bank / UPI SMS (separate batches with blank lines or <code>---</code>). Nothing ever leaves your device.
            </p>
          </div>

          <div className="chip-bar">
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-muted)' }}>Quick try:</span>
            {QUICK_TEST_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                className="chip"
                onClick={() => {
                  setSenderInput(tpl.sender)
                  setRawText(tpl.body)
                  setImportFeedback(null)
                }}
              >
                {tpl.label}
              </button>
            ))}
          </div>

          <div className="field">
            <label htmlFor="sms-sender">Sender ID (optional)</label>
            <input
              id="sms-sender"
              className="input mono"
              placeholder="e.g., AD-HDFCBK, VM-SBIINB, JK-ICICIB"
              value={senderInput}
              onChange={(e) => setSenderInput(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="sms-body">SMS Message(s) or Android Backup XML / JSON</label>
            <textarea
              id="sms-body"
              className="textarea"
              placeholder="Paste bank / UPI AutoPay SMS here..."
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value)
                setImportFeedback(null)
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={livePreview.length === 0}
              onClick={handleSaveScan}
            >
              <ShieldCheck size={15} /> Scan &amp; Save Locally ({livePreview.length})
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} /> Import XML / JSON / TXT
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xml,.json,.txt,.csv"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>

          {importFeedback && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--emerald-bg)',
                border: '1px solid var(--emerald-border)',
                color: 'var(--emerald-700)',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {importFeedback}
            </div>
          )}

          {/* File Import Drop Helper */}
          <div className="dropzone" onClick={() => fileInputRef.current?.click()}>
            <Upload size={20} color="#059669" />
            <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 4 }}>
              Import Android &ldquo;SMS Backup &amp; Restore&rdquo; XML
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              Export your SMS backup locally and drop it here — OTPs &amp; personal chats are ignored in memory.
            </div>
          </div>
        </section>

        {/* Live Preview Panel */}
        <section className="card stack">
          <div>
            <h2 className="card-title">Live Extraction Preview</h2>
            <p className="card-subtitle">See exactly what MandateGuard reads &amp; blocks before saving</p>
          </div>

          {livePreview.length === 0 ? (
            <div className="empty-state" style={{ padding: '26px 12px' }}>
              <AlertCircle size={28} color="#64748b" />
              <h3>Paste an SMS to preview</h3>
              <p>Click any Quick Try chip on the left to test trial alerts, price hikes, OTP blocking, and spam filtering.</p>
            </div>
          ) : (
            <div className="stack">
              {livePreview.map((ev) => {
                const meta = EVENT_LABELS[ev.eventType]
                return (
                  <div key={ev.id} className="timeline-item">
                    <div className="timeline-head">
                      <span className={meta.cls}>{meta.label}</span>
                      <span className="mono">{Math.round(ev.confidence * 100)}% conf</span>
                    </div>
                    <div style={{ fontSize: 13, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, margin: '8px 0' }}>
                      <div>
                        <span style={{ color: 'var(--ink-muted)', fontSize: 11 }}>MERCHANT</span>
                        <div style={{ fontWeight: 700 }}>{ev.merchantNormalized || '—'}</div>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-muted)', fontSize: 11 }}>AMOUNT</span>
                        <div className="mono" style={{ fontWeight: 700 }}>
                          {ev.amount !== null ? formatInr(ev.amount) : '—'}
                          {ev.maxAmount ? ` (cap ${formatInr(ev.maxAmount)})` : ''}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-muted)', fontSize: 11 }}>ISSUER / CHANNEL</span>
                        <div style={{ fontWeight: 600 }}>
                          {ev.issuer} {ev.upiApp ? `• ${ev.upiApp}` : ''} {ev.maskedAccount || ''}
                        </div>
                      </div>
                      <div>
                        <span style={{ color: 'var(--ink-muted)', fontSize: 11 }}>DUE DATE</span>
                        <div className="mono" style={{ fontWeight: 600 }}>
                          {ev.dueDate || '—'}
                        </div>
                      </div>
                    </div>
                    {ev.isTrialHint && (
                      <div className="badge badge-info" style={{ marginBottom: 6 }}>
                        Trial / Verification Mandate Detected
                      </div>
                    )}
                    {ev.ignoreReason && (
                      <div style={{ fontSize: 12, color: 'var(--crimson-700)', fontWeight: 600 }}>
                        {ev.ignoreReason}
                      </div>
                    )}
                    <div className="timeline-body" style={{ marginTop: 6 }}>
                      {ev.redactedBody}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Scan Audit Log */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Local Privacy Shield Audit Log</h2>
            <p className="card-subtitle">Recent messages processed on-device (all OTPs &amp; spam contents are redacted)</p>
          </div>
        </div>
        <div className="timeline">
          {[...events]
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 12)
            .map((ev) => {
              const meta = EVENT_LABELS[ev.eventType]
              return (
                <div key={ev.id} className="timeline-item">
                  <div className="timeline-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className={meta.cls}>{meta.label}</span>
                      <strong>{ev.sender}</strong>
                      {ev.merchantNormalized && <span>→ {ev.merchantNormalized}</span>}
                    </div>
                    <span className="mono">
                      {ev.amount !== null ? formatInr(ev.amount) : ''} •{' '}
                      {new Date(ev.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </span>
                  </div>
                  <div className="timeline-body">{ev.redactedBody}</div>
                </div>
              )
            })}
        </div>
      </section>
    </div>
  )
}
