import { useState } from 'react'
import {
  ExternalLink,
  Copy,
  Check,
  Download,
  RotateCcw,
  Trash2,
  Smartphone,
  ShieldAlert,
  FileText,
} from 'lucide-react'
import { BANK_SIHUB_LIST, CANCEL_PLAYBOOKS } from '../data/cancelGuides'
import { DISPUTE_REASONS, generateDisputeLetter, type DisputeReason } from '../utils/dispute'
import type { Mandate } from '../types/mandate'

interface CancelHubViewProps {
  mandates: Mandate[]
  initialDisputeMandateId?: string | null
  onExportJson: () => void
  onExportCsv: () => void
  onResetDemo: () => void
  onClearAll: () => void
  onToast: (msg: string) => void
}

export function CancelHubView({
  mandates,
  initialDisputeMandateId,
  onExportJson,
  onExportCsv,
  onResetDemo,
  onClearAll,
  onToast,
}: CancelHubViewProps) {
  const [userSelectedId, setUserSelectedId] = useState<string | null>(initialDisputeMandateId ?? null)
  const [reason, setReason] = useState<DisputeReason>('charged_after_cancel')
  const [copied, setCopied] = useState(false)

  const selectedMandateId =
    (userSelectedId && mandates.some((m) => m.id === userSelectedId) ? userSelectedId : null) ||
    (initialDisputeMandateId && mandates.some((m) => m.id === initialDisputeMandateId)
      ? initialDisputeMandateId
      : null) ||
    mandates[0]?.id ||
    ''

  const selectedMandate = mandates.find((m) => m.id === selectedMandateId) || null
  const letterText = selectedMandate ? generateDisputeLetter(selectedMandate, reason) : ''

  async function handleCopyLetter() {
    try {
      await navigator.clipboard.writeText(letterText)
      setCopied(true)
      onToast('Dispute letter copied to clipboard')
      setTimeout(() => setCopied(false), 1800)
    } catch {
      onToast('Select and copy the letter manually')
    }
  }

  const upiGuides = CANCEL_PLAYBOOKS.filter((p) => p.railGroup === 'upi' && p.id !== 'npci-upihelp')
  const storeGuides = CANCEL_PLAYBOOKS.filter(
    (p) => p.railGroup === 'store' || p.id === 'enach-bank' || p.id === 'rbi-ombudsman'
  )

  return (
    <div className="stack-lg">
      {/* NPCI Centralized Kill Switch Hero */}
      <section className="urgent-banner">
        <div>
          <div className="urgent-banner-eyebrow">
            <ShieldAlert size={14} /> Official Centralized UPI Kill Switch
          </div>
          <h2>Can&apos;t find where an AutoPay started? Use NPCI MyUPI</h2>
          <p>
            <strong>upihelp.npci.org.in</strong> shows all active UPI AutoPay mandates across GPay, PhonePe, Paytm, BHIM, and every linked bank in one place — pause or revoke unwanted mandates in 2 minutes.
          </p>
        </div>
        <a
          href="https://upihelp.npci.org.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-primary"
        >
          Open upihelp.npci.org.in <ExternalLink size={15} />
        </a>
      </section>

      {/* Bank SIHUB Portals */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Credit &amp; Debit Card Standing Instructions (SIHUB)</h2>
            <p className="card-subtitle">
              Cancel recurring card charges directly at your bank&apos;s official Mandate Hub portal
            </p>
          </div>
        </div>
        <div className="sihub-grid">
          {BANK_SIHUB_LIST.map((item) => (
            <a
              key={item.url}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="sihub-tile"
            >
              <span>{item.bank}</span>
              <ExternalLink size={14} color="#059669" />
            </a>
          ))}
        </div>
      </section>

      {/* UPI Apps & App Stores */}
      <section className="playbook-grid">
        {upiGuides.map((guide) => (
          <div key={guide.id} className="card stack" style={{ gap: 10 }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h3 className="card-title">{guide.title}</h3>
                <p className="card-subtitle">{guide.estimatedTime} • {guide.portalName}</p>
              </div>
              <a
                href={guide.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Open <ExternalLink size={12} />
              </a>
            </div>
            <ol className="steps-list">
              {guide.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        ))}
        {storeGuides.map((guide) => (
          <div key={guide.id} className="card stack" style={{ gap: 10 }}>
            <div className="card-header" style={{ marginBottom: 0 }}>
              <div>
                <h3 className="card-title">{guide.title}</h3>
                <p className="card-subtitle">{guide.estimatedTime} • {guide.portalName}</p>
              </div>
              <a
                href={guide.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Open <ExternalLink size={12} />
              </a>
            </div>
            <ol className="steps-list">
              {guide.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        ))}
      </section>

      {/* 1-Click Dispute / RBI Ombudsman Letter Generator */}
      <section className="card stack" id="dispute-generator">
        <div className="card-header" style={{ marginBottom: 4 }}>
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <FileText size={17} color="#059669" /> 1-Click Bank Dispute &amp; RBI Ombudsman Letter
            </h2>
            <p className="card-subtitle">
              Charged after cancelling, or missed the 24h Pre-Debit Notification? Generate a ready-to-send complaint.
            </p>
          </div>
          <a
            href="https://cms.rbi.org.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            RBI CMS Portal <ExternalLink size={12} />
          </a>
        </div>

        {!selectedMandate ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
            Scan an SMS or add a mandate first to auto-fill a dispute letter.
          </p>
        ) : (
          <>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="disp-mandate">Select Mandate</label>
                <select
                  id="disp-mandate"
                  className="select"
                  value={selectedMandateId}
                  onChange={(e) => setUserSelectedId(e.target.value)}
                >
                  {mandates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.merchantName} — ₹{m.amount} ({m.issuer})
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="disp-reason">Dispute Reason</label>
                <select
                  id="disp-reason"
                  className="select"
                  value={reason}
                  onChange={(e) => setReason(e.target.value as DisputeReason)}
                >
                  {DISPUTE_REASONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <pre className="code-preview">{letterText}</pre>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={handleCopyLetter}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Copied!' : 'Copy Dispute Letter'}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Android Native Companion & Local Data Management */}
      <div className="two-col">
        <section className="card stack">
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <Smartphone size={17} color="#059669" /> Android Auto-Read SMS Bridge
            </h2>
            <p className="card-subtitle">Included in this repo under <code>android-bridge/</code></p>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            Because Google Play restricts <code>READ_SMS</code> and iOS blocks SMS inbox access, MandateGuard ships two Kotlin reference bridges:
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
            <li>
              <strong>Play Store Mode:</strong> <code>MandateNotificationListener.kt</code> reads bank/UPI alerts locally without requesting <code>READ_SMS</code>.
            </li>
            <li>
              <strong>Offline APK Mode:</strong> <code>SmsReceiver.kt</code> with <strong>zero INTERNET permission</strong> so SMS data physically cannot leave your device.
            </li>
          </ul>
        </section>

        <section className="card stack">
          <div>
            <h2 className="card-title">Local Data &amp; Privacy Controls</h2>
            <p className="card-subtitle">Everything lives exclusively in your browser&apos;s localStorage</p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportJson}>
              <Download size={14} /> Export JSON Backup
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportCsv}>
              <Download size={14} /> Export CSV
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onResetDemo}>
              <RotateCcw size={14} /> Reload Demo Inbox
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={onClearAll}>
              <Trash2 size={14} /> Wipe All Local Data
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
