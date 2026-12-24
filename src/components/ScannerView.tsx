import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import {
  Mail,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { loadActiveRulePack } from '../parser/rulePack'
import { formatInr, parseRawBatch } from '../parser/smsParser'
import {
  createLearnedTemplate,
  loadLearnedTemplates,
  saveLearnedTemplates,
  type LearnedTemplate,
} from '../parser/templateLearner'
import type { Frequency, ParsedSmsEvent, SmsEventType } from '../types/mandate'

interface ScannerViewProps {
  events: ParsedSmsEvent[]
  senderInput: string
  rawText: string
  onSenderChange: (sender: string) => void
  onRawTextChange: (text: string) => void
  onIngestEvents: (newEvents: ParsedSmsEvent[]) => void
  onReparseEvents?: () => void
}

const EVENT_LABELS: Record<ParsedSmsEvent['eventType'], { label: string; cls: string }> = {
  pre_debit: { label: 'Pre-Debit', cls: 'badge badge-warn' },
  mandate_created: { label: 'Created', cls: 'badge badge-info' },
  debit_executed: { label: 'Debited', cls: 'badge badge-safe' },
  mandate_paused: { label: 'Paused', cls: 'badge badge-neutral' },
  mandate_revoked: { label: 'Stopped', cls: 'badge badge-neutral' },
  debit_failed: { label: 'Failed', cls: 'badge badge-danger' },
  ignored_otp: { label: 'OTP Blocked', cls: 'badge badge-danger' },
  ignored_promo: { label: 'Spam Blocked', cls: 'badge badge-neutral' },
  unknown: { label: 'Needs Review', cls: 'badge badge-neutral' },
}

const SAMPLE_SNIPPETS = [
  {
    label: 'Pre-Debit',
    sender: 'AD-HDFCBK',
    body: 'HDFC: ₹799 recurring Netflix 28Dec. Avl Bal ₹85,420.50. A/c XX4821',
  },
  {
    label: 'Email ≤₹500',
    sender: 'alerts@icicibank.com',
    body: 'Subject: UPI AutoPay Pre-Debit Alert\n<html><body><div>Dear Customer, Your mandate of <b>&#8377;299.00</b> towards JioHotstar is scheduled on 27-Dec-2026 via PhonePe.</div></body></html>',
  },
  {
    label: 'Hinglish',
    sender: 'VM-AXISBK',
    body: 'Alert: Aapka Spotify autopay Rs 119 kal kat jayega from A/c XX6612.',
  },
  {
    label: 'Unseen',
    sender: 'VK-NEWBNK',
    body: 'NEWBNK Notice [SI-88421]: Rs.399.00 streambox subscription cycle 29/12.',
  },
]

export function ScannerView({
  events,
  senderInput,
  rawText,
  onSenderChange,
  onRawTextChange,
  onIngestEvents,
  onReparseEvents,
}: ScannerViewProps) {
  const [importFeedback, setImportFeedback] = useState<string | null>(null)
  const [rulePack] = useState(() => loadActiveRulePack())
  const [learnedTemplates, setLearnedTemplates] = useState<LearnedTemplate[]>(() =>
    loadLearnedTemplates()
  )

  // Teach / Fix Modal state (only reachable when an event needs review)
  const [teachingEvent, setTeachingEvent] = useState<ParsedSmsEvent | null>(null)
  const [teachMerchant, setTeachMerchant] = useState('')
  const [teachType, setTeachType] =
    useState<Exclude<SmsEventType, 'ignored_otp' | 'ignored_promo' | 'unknown'>>('pre_debit')
  const [teachFreq, setTeachFreq] = useState<Frequency>('monthly')

  const fileInputRef = useRef<HTMLInputElement>(null)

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
      `Saved ${kept} alert${kept === 1 ? '' : 's'}${blocked > 0 ? ` · ${blocked} OTP/spam blocked` : ''}`
    )
    onRawTextChange('')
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
        setImportFeedback('No readable alerts found in that file.')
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
        `Imported ${kept} from ${file.name}${blocked > 0 ? ` · ${blocked} blocked` : ''}`
      )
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
    setImportFeedback(`Learned ${tpl.merchantName} format`)
  }

  const recentEvents = useMemo(
    () => [...events].sort((a, b) => b.timestamp - a.timestamp).slice(0, 6),
    [events]
  )

  return (
    <div className="stack">
      <section className="card clean-card stack">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Scan SMS or Email</h2>
            <p className="card-subtitle">
              Supports SMS, UPI alerts &amp; bank emails (≤₹500). OTPs are ignored.
            </p>
          </div>
        </div>

        <div className="chip-bar scroll-chips">
          {SAMPLE_SNIPPETS.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              className="chip"
              onClick={() => {
                onSenderChange(tpl.sender)
                onRawTextChange(tpl.body)
                setImportFeedback(null)
              }}
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="field">
          <label htmlFor="sms-body">Message or email text</label>
          <textarea
            id="sms-body"
            className="textarea"
            style={{ minHeight: 112 }}
            placeholder="Paste a bank SMS, UPI alert, or email here..."
            value={rawText}
            onChange={(e) => {
              onRawTextChange(e.target.value)
              setImportFeedback(null)
            }}
          />
        </div>

        <div className="field">
          <label htmlFor="sms-sender">Sender (optional)</label>
          <input
            id="sms-sender"
            className="input mono"
            placeholder="AD-HDFCBK or alerts@bank.com"
            value={senderInput}
            onChange={(e) => onSenderChange(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={livePreview.length === 0}
            onClick={handleSaveScan}
          >
            <ShieldCheck size={15} /> Save{livePreview.length > 0 ? ` (${livePreview.length})` : ''}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Import File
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
          <div className="inline-feedback" role="status">
            {importFeedback}
          </div>
        )}
      </section>

      {/* Live Preview — only shown when text is entered */}
      {livePreview.length > 0 && (
        <section className="card clean-card stack">
          <h3 className="card-title">Preview ({livePreview.length})</h3>
          {livePreview.map((ev) => {
            const meta = EVENT_LABELS[ev.eventType]
            const showTeach =
              Boolean(ev.needsReview) || ev.eventType === 'unknown'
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
                        <Sparkles size={10} /> Learned
                      </span>
                    )}
                  </div>
                  <span className="mono">{Math.round(ev.confidence * 100)}%</span>
                </div>

                <div className="preview-grid">
                  <div>
                    <div className="info-box-label">Merchant</div>
                    <div style={{ fontWeight: 700 }}>{ev.merchantNormalized || '—'}</div>
                  </div>
                  <div>
                    <div className="info-box-label">Amount</div>
                    <div className="mono" style={{ fontWeight: 700 }}>
                      {ev.amount !== null ? formatInr(ev.amount, ev.currency || 'INR') : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="info-box-label">Bank / App</div>
                    <div style={{ fontWeight: 600 }}>
                      {ev.upiApp || ev.issuer} {ev.maskedAccount || ''}
                    </div>
                  </div>
                  <div>
                    <div className="info-box-label">Due</div>
                    <div className="mono" style={{ fontWeight: 600 }}>{ev.dueDate || '—'}</div>
                  </div>
                </div>

                {showTeach && (
                  <div style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openTeachModal(ev)}
                    >
                      <Sparkles size={13} /> Fix &amp; Teach
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {/* Optional Collapsed History */}
      {recentEvents.length > 0 && (
        <details className="card clean-card recent-details">
          <summary>Recent scans ({events.length})</summary>
          <div className="timeline" style={{ marginTop: 12 }}>
            {recentEvents.map((ev) => {
              const meta = EVENT_LABELS[ev.eventType]
              return (
                <div key={ev.id} className="timeline-item">
                  <div className="timeline-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span className={meta.cls}>{meta.label}</span>
                      <strong>{ev.merchantNormalized || ev.sender}</strong>
                    </div>
                    <span className="mono">
                      {ev.amount !== null ? formatInr(ev.amount, ev.currency || 'INR') : ''}
                    </span>
                  </div>
                  <div className="timeline-body">{ev.redactedBody}</div>
                </div>
              )
            })}
          </div>
        </details>
      )}

      {/* Fix & Teach Modal */}
      {teachingEvent && (
        <div
          className="backdrop center"
          onClick={() => setTeachingEvent(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Fix and Teach"
        >
          <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>Teach This Format</h2>
                <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                  Saved locally without account digits or amounts.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setTeachingEvent(null)}
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>
            <div className="drawer-body stack">
              <div className="field">
                <label htmlFor="teach-merchant">Merchant name</label>
                <input
                  id="teach-merchant"
                  className="input"
                  value={teachMerchant}
                  onChange={(e) => setTeachMerchant(e.target.value)}
                  placeholder="e.g., Netflix"
                />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="teach-type">Type</label>
                  <select
                    id="teach-type"
                    className="select"
                    value={teachType}
                    onChange={(e) => setTeachType(e.target.value as typeof teachType)}
                  >
                    <option value="pre_debit">Pre-Debit Alert</option>
                    <option value="mandate_created">Mandate Created</option>
                    <option value="debit_executed">AutoPay Debited</option>
                    <option value="mandate_paused">Paused</option>
                    <option value="mandate_revoked">Stopped</option>
                    <option value="debit_failed">Failed</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="teach-freq">Frequency</label>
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
            </div>
            <div className="drawer-foot" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setTeachingEvent(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!teachMerchant.trim()}
                onClick={handleSaveLearnedTemplate}
              >
                <Sparkles size={14} /> Save Format
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
