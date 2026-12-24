import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  ShieldCheck,
  Upload,
  ScanText,
  CheckCircle2,
  AlertCircle,
  Lock,
  Sparkles,
  Trash2,
  AlertTriangle,
  FileCode2,
  Mail,
  X,
} from 'lucide-react'
import { QUICK_TEST_TEMPLATES } from '../data/sampleSms'
import {
  loadActiveRulePack,
  resetRulePack,
  saveActiveRulePack,
  validateRulePack,
  type RulePack,
} from '../parser/rulePack'
import { formatInr, parseRawBatch } from '../parser/smsParser'
import {
  createLearnedTemplate,
  loadLearnedTemplates,
  saveLearnedTemplates,
  type LearnedTemplate,
} from '../parser/templateLearner'
import type { Frequency, ParsedSmsEvent, ShieldStats, SmsEventType } from '../types/mandate'

interface ScannerViewProps {
  events: ParsedSmsEvent[]
  shieldStats: ShieldStats
  onIngestEvents: (newEvents: ParsedSmsEvent[]) => void
  onReparseEvents?: () => void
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

const EXTRA_RESILIENCE_TEMPLATES = [
  {
    label: '2027 Terse + Bal Decoy',
    sender: 'AD-HDFCBK',
    body: 'HDFC: ₹799 recurring Netflix 28Dec. Avl Bal ₹85,420.50. A/c XX4821',
  },
  {
    label: 'Hinglish Alert',
    sender: 'VM-AXISBK',
    body: 'Alert: Aapka Spotify autopay Rs 119 kal kat jayega from A/c XX6612.',
  },
  {
    label: 'Bank Email HTML',
    sender: 'alerts@icicibank.com',
    body: 'Subject: UPI AutoPay Pre-Debit Alert\n<html><body><div>Dear Customer, Your mandate of <b>&#8377;299.00</b> towards JioHotstar is scheduled on 27-Dec-2026 via PhonePe.</div></body></html>',
  },
  {
    label: 'USD Subscription',
    sender: 'AX-SBICRD',
    body: 'Alert: Auto-renewal of $20.00 at OpenAI tomorrow on Card XX9012. Monthly plan.',
  },
  {
    label: 'Unseen Bank Format',
    sender: 'VK-NEWBNK',
    body: 'NEWBNK Notice [SI-88421]: Rs.399.00 streambox subscription cycle 29/12.',
  },
]

export function ScannerView({ events, shieldStats, onIngestEvents, onReparseEvents }: ScannerViewProps) {
  const [senderInput, setSenderInput] = useState('AD-HDFCBK')
  const [rawText, setRawText] = useState('')
  const [importFeedback, setImportFeedback] = useState<string | null>(null)
  const [rulePack, setRulePack] = useState<RulePack>(() => loadActiveRulePack())
  const [learnedTemplates, setLearnedTemplates] = useState<LearnedTemplate[]>(() => loadLearnedTemplates())

  // Teach / Fix Modal state
  const [teachingEvent, setTeachingEvent] = useState<ParsedSmsEvent | null>(null)
  const [teachMerchant, setTeachMerchant] = useState('')
  const [teachType, setTeachType] =
    useState<Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>>('pre_debit')
  const [teachFreq, setTeachFreq] = useState<Frequency>('monthly')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const rulePackInputRef = useRef<HTMLInputElement>(null)

  const livePreview = useMemo(() => {
    if (!rawText.trim()) return []
    const withSender =
      /^(from|sender|subject)\s*:/i.test(rawText.trim()) ||
      /^[A-Z]{2}-[A-Z0-9]{4,10}:/i.test(rawText.trim()) ||
      rawText.trim().startsWith('<') ||
      rawText.trim().startsWith('[') ||
      rawText.trim().startsWith('{')
        ? rawText
        : `From: ${senderInput}\n${rawText}`
    return parseRawBatch(withSender, 'paste', { rulePack, learnedTemplates })
  }, [rawText, senderInput, rulePack, learnedTemplates])

  function handleSaveScan() {
    if (livePreview.length === 0) return
    onIngestEvents(livePreview)
    const blocked = livePreview.filter(
      (e) => e.eventType === 'ignored_otp' || e.eventType === 'ignored_promo'
    ).length
    const kept = livePreview.filter(
      (e) => !['ignored_otp', 'ignored_promo', 'unknown'].includes(e.eventType)
    ).length
    setImportFeedback(
      `Processed ${livePreview.length} alert(s) locally: ${kept} mandate event(s) saved, ${blocked} OTP/spam dropped.`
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
      const parsed = parseRawBatch(content, source, { rulePack, learnedTemplates })
      if (parsed.length === 0) {
        setImportFeedback('No readable SMS/Email entries found in that file.')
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

  function handleRulePackImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = validateRulePack(JSON.parse(String(reader.result || '')))
        if (!parsed) {
          setImportFeedback('Invalid rule-pack.json format.')
          return
        }
        saveActiveRulePack(parsed)
        setRulePack(parsed)
        setImportFeedback(`Updated Rule Pack to v${parsed.version} — no app store update needed!`)
      } catch {
        setImportFeedback('Could not read rule-pack JSON file.')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  function openTeachModal(ev: ParsedSmsEvent) {
    setTeachingEvent(ev)
    setTeachMerchant(ev.merchantNormalized || '')
    setTeachType(
      (['pre_debit', 'mandate_created', 'debit_executed', 'mandate_paused', 'mandate_revoked', 'debit_failed'].includes(
        ev.eventType
      )
        ? ev.eventType
        : 'pre_debit') as Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>
    )
    setTeachFreq(ev.frequency || 'monthly')
  }

  function handleSaveLearnedTemplate() {
    if (!teachingEvent || !teachMerchant.trim()) return
    const tpl = createLearnedTemplate({
      sender: teachingEvent.sender,
      body: teachingEvent.redactedBody,
      eventType: teachType,
      merchantName: teachMerchant.trim(),
      frequency: teachFreq,
    })
    const next = [tpl, ...learnedTemplates]
    saveLearnedTemplates(next)
    setLearnedTemplates(next)
    onReparseEvents?.()
    setTeachingEvent(null)
    setImportFeedback(
      `Learned new "${tpl.senderPattern}" format for ${tpl.merchantName}! Future & saved alerts now parse at 96% confidence.`
    )
  }

  function handleDeleteTemplate(id: string) {
    const next = learnedTemplates.filter((t) => t.id !== id)
    saveLearnedTemplates(next)
    setLearnedTemplates(next)
  }

  const allTemplates = [...EXTRA_RESILIENCE_TEMPLATES, ...QUICK_TEST_TEMPLATES]

  return (
    <div className="stack-lg">
      {/* RBI Jan 2027 <= ₹500 SMS Change Warning */}
      <div
        className="demo-banner"
        style={{
          background: 'var(--amber-bg)',
          borderColor: 'var(--amber-border)',
          color: 'var(--amber-700)',
          marginBottom: 0,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>
            <strong>Jan 2027 Bank SMS Update:</strong> HDFC, ICICI, Axis &amp; Canara are stopping instant SMS alerts for UPI payments <strong>≤ ₹500</strong> (email &amp; UPI app alerts remain mandatory for all amounts). Paste <strong>SMS, UPI alerts, or raw Bank Email HTML</strong> below — MandateGuard parses all three!
          </span>
        </span>
      </div>

      {/* Privacy Shield Summary */}
      <section className="kpi-grid" aria-label="Privacy shield metrics">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Total Alerts Scanned</span>
            <ScanText size={15} />
          </div>
          <div className="kpi-value tabular">{shieldStats.totalScanned}</div>
          <div className="kpi-note">SMS, Email &amp; UPI Push</div>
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
            <span>Taught Formats</span>
            <Sparkles size={15} color="#2563EB" />
          </div>
          <div className="kpi-value tabular">{learnedTemplates.length}</div>
          <div className="kpi-note">Rule Pack v{rulePack.version}</div>
        </div>
      </section>

      <div className="two-col">
        {/* Paste & Parse Card */}
        <section className="card stack">
          <div>
            <h2 className="card-title">Universal Alert Parser (Format-Independent)</h2>
            <p className="card-subtitle">
              Handles changed bank templates, Hinglish, USD/EUR, balance decoys, and raw bank email HTML (<code>.eml</code>). Separate batches with <code>---</code>.
            </p>
          </div>

          <div className="chip-bar">
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-muted)' }}>Test formats:</span>
            {allTemplates.map((tpl) => (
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
            <label htmlFor="sms-sender">Sender ID / Email Address (optional)</label>
            <input
              id="sms-sender"
              className="input mono"
              placeholder="e.g., AD-HDFCBK, alerts@icicibank.com"
              value={senderInput}
              onChange={(e) => setSenderInput(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="sms-body">SMS, Bank Email HTML, `.eml`, XML or JSON</label>
            <textarea
              id="sms-body"
              className="textarea"
              placeholder="Paste any bank / UPI SMS or email alert here..."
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
              <Upload size={15} /> Import XML / EML / JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xml,.json,.txt,.csv,.eml,.html"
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

          <div className="dropzone" onClick={() => fileInputRef.current?.click()}>
            <Upload size={20} color="#059669" />
            <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 4 }}>
              Import Android SMS Backup (`.xml`) or Bank Email (`.eml`)
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
              Parsed 100% in memory — OTPs, personal chats &amp; balance decoys are stripped automatically.
            </div>
          </div>
        </section>

        {/* Live Preview Panel */}
        <section className="card stack">
          <div>
            <h2 className="card-title">Live Extraction Preview</h2>
            <p className="card-subtitle">
              Unseen bank format? Tap <strong>Fix &amp; Teach</strong> once so the app learns it forever.
            </p>
          </div>

          {livePreview.length === 0 ? (
            <div className="empty-state" style={{ padding: '26px 12px' }}>
              <AlertCircle size={28} color="#64748b" />
              <h3>Paste an alert to test</h3>
              <p>Try &ldquo;2027 Terse + Bal Decoy&rdquo;, &ldquo;Hinglish Alert&rdquo;, &ldquo;Bank Email HTML&rdquo;, or &ldquo;Unseen Bank Format&rdquo;.</p>
            </div>
          ) : (
            <div className="stack">
              {livePreview.map((ev) => {
                const meta = EVENT_LABELS[ev.eventType]
                const canTeach = ev.eventType !== 'ignored_otp' && ev.eventType !== 'ignored_promo'
                return (
                  <div key={ev.id} className="timeline-item">
                    <div className="timeline-head" style={{ flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <span className={meta.cls}>{meta.label}</span>
                        {ev.channel === 'email' && (
                          <span className="badge badge-info">
                            <Mail size={10} /> Email
                          </span>
                        )}
                        {ev.parseMethod === 'learned_template' && (
                          <span className="badge badge-safe">
                            <Sparkles size={10} /> Learned Format
                          </span>
                        )}
                        {ev.needsReview && (
                          <span className="badge badge-warn">Needs Review</span>
                        )}
                      </div>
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
                          {ev.amount !== null ? formatInr(ev.amount, ev.currency || 'INR') : '—'}
                          {ev.maxAmount ? ` (cap ${formatInr(ev.maxAmount, ev.currency || 'INR')})` : ''}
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
                      <div style={{ fontSize: 12, color: ev.needsReview ? 'var(--amber-700)' : 'var(--crimson-700)', fontWeight: 600 }}>
                        {ev.ignoreReason}
                      </div>
                    )}
                    <div className="timeline-body" style={{ marginTop: 6 }}>
                      {ev.redactedBody}
                    </div>
                    {canTeach && (
                      <div style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openTeachModal(ev)}
                        >
                          <Sparkles size={13} /> Fix &amp; Teach This Bank Format
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>

      {/* Hot-Updatable Rule Pack & Learned Templates */}
      <div className="two-col">
        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <FileCode2 size={17} color="#059669" /> Hot-Updatable Rule Pack
              </h2>
              <p className="card-subtitle">
                Version <strong className="mono">{rulePack.version}</strong> • Updated {rulePack.updatedAt}
              </p>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
            When a bank changes SMS wording, MandateGuard can update its declarative JSON rule pack instantly — <strong>without waiting for Google Play or App Store review</strong>.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => rulePackInputRef.current?.click()}
            >
              <Upload size={14} /> Import rule-pack.json
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setRulePack(resetRulePack())
                setImportFeedback('Reset Rule Pack to built-in default.')
              }}
            >
              Reset Default
            </button>
            <input
              ref={rulePackInputRef}
              type="file"
              accept=".json"
              style={{ display: 'none' }}
              onChange={handleRulePackImport}
            />
          </div>
        </section>

        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Your Learned Bank Formats ({learnedTemplates.length})</h2>
              <p className="card-subtitle">PII-free templates stored strictly on your device</p>
            </div>
          </div>
          {learnedTemplates.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
              None yet — whenever an unseen bank message appears, tap <strong>Fix &amp; Teach This Bank Format</strong> above.
            </p>
          ) : (
            <div className="stack">
              {learnedTemplates.map((tpl) => (
                <div key={tpl.id} className="timeline-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {tpl.senderPattern} → {tpl.merchantName}{' '}
                      <span className="badge badge-safe">{tpl.eventType.replace(/_/g, ' ')}</span>
                    </div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {tpl.skeleton}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label="Delete learned template"
                    onClick={() => handleDeleteTemplate(tpl.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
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
                      {ev.amount !== null ? formatInr(ev.amount, ev.currency || 'INR') : ''} •{' '}
                      {new Date(ev.timestamp).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </span>
                  </div>
                  <div className="timeline-body">{ev.redactedBody}</div>
                </div>
              )
            })}
        </div>
      </section>

      {/* Self-Learning Fix & Teach Modal */}
      {teachingEvent && (
        <div className="backdrop center" onClick={() => setTeachingEvent(null)} role="dialog" aria-modal="true" aria-label="Teach Bank Format">
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>Teach This Bank Format</h2>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                  Saves a PII-free structural template (no account digits or real amounts stored).
                </p>
              </div>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setTeachingEvent(null)} aria-label="Close">
                <X size={19} />
              </button>
            </div>
            <div className="drawer-body stack">
              <div className="field">
                <label htmlFor="teach-merchant">Correct Merchant Name *</label>
                <input
                  id="teach-merchant"
                  className="input"
                  value={teachMerchant}
                  onChange={(e) => setTeachMerchant(e.target.value)}
                  placeholder="e.g., StreamBox, Netflix"
                />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="teach-type">Correct Alert Type</label>
                  <select
                    id="teach-type"
                    className="select"
                    value={teachType}
                    onChange={(e) => setTeachType(e.target.value as typeof teachType)}
                  >
                    <option value="pre_debit">24h Pre-Debit Alert</option>
                    <option value="mandate_created">Mandate Created</option>
                    <option value="debit_executed">AutoPay Executed</option>
                    <option value="mandate_paused">Mandate Paused</option>
                    <option value="mandate_revoked">Mandate Cancelled</option>
                    <option value="debit_failed">Debit Failed</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="teach-freq">Billing Frequency</label>
                  <select
                    id="teach-freq"
                    className="select"
                    value={teachFreq}
                    onChange={(e) => setTeachFreq(e.target.value as Frequency)}
                  >
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>
              <div className="timeline-item">
                <div className="info-box-label">Source Message (Redacted)</div>
                <div className="timeline-body" style={{ marginTop: 4 }}>{teachingEvent.redactedBody}</div>
              </div>
            </div>
            <div className="drawer-foot" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setTeachingEvent(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!teachMerchant.trim()}
                onClick={handleSaveLearnedTemplate}
              >
                <Sparkles size={14} /> Teach &amp; Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
