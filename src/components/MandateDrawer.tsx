import { useState } from 'react'
import {
  X,
  ExternalLink,
  ShieldCheck,
  PauseCircle,
  Ban,
  Trash2,
  FileText,
  Clock,
  CheckCircle2,
  MessageSquareText,
} from 'lucide-react'
import { getPlaybookById } from '../data/cancelGuides'
import { CATEGORY_COLORS, getMerchantProfileByKey, getMonogram } from '../data/merchants'
import { formatInr } from '../parser/smsParser'
import type { Mandate, ParsedSmsEvent } from '../types/mandate'
import { FREQ_SHORT, RAIL_LABEL, formatDueLabel, getRiskBadge } from '../utils/mandateFormat'

interface MandateDrawerProps {
  mandate: Mandate
  events: ParsedSmsEvent[]
  onClose: () => void
  onUpdate: (id: string, patch: Partial<Mandate>) => void
  onDelete: (id: string) => void
  onOpenDispute: (mandate: Mandate) => void
}

export function MandateDrawer({
  mandate,
  events,
  onClose,
  onUpdate,
  onDelete,
  onOpenDispute,
}: MandateDrawerProps) {
  const [note, setNote] = useState(mandate.userNote)
  const playbook = getPlaybookById(mandate.cancelGuideId)
  const profile = getMerchantProfileByKey(mandate.merchantKey)
  const avatarBg = profile?.accent || CATEGORY_COLORS[mandate.category] || '#334155'
  const monogram = profile?.monogram || getMonogram(mandate.merchantName)
  const due = formatDueLabel(mandate.nextDueDate, mandate.status)
  const linkedEvents = events
    .filter((e) => mandate.eventIds.includes(e.id))
    .sort((a, b) => b.timestamp - a.timestamp)

  return (
    <div className="backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={mandate.merchantName}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div className="merchant-avatar" style={{ background: avatarBg }}>
              {monogram}
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800, letterSpacing: '-0.02em' }}>
                {mandate.merchantName}
              </h2>
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                {mandate.category} • {RAIL_LABEL[mandate.rail]}
              </div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close drawer">
            <X size={20} />
          </button>
        </div>

        <div className="drawer-body stack-lg">
          {/* Amount & Risk Summary */}
          <div
            style={{
              background: 'var(--bg-surface-alt)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-lg)',
              padding: 16,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-muted)' }}>Recurring Charge</div>
              <div className="mono" style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.03em' }}>
                {formatInr(mandate.amount)}
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>
                  {FREQ_SHORT[mandate.frequency]}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                Yearly drain: <strong className="mono">{formatInr(mandate.yearlyCost)}</strong>
                {mandate.previousAmount !== null && mandate.previousAmount !== mandate.amount && (
                  <span style={{ color: 'var(--crimson-700)', fontWeight: 600 }}>
                    {' '}
                    • Previously {formatInr(mandate.previousAmount)}
                  </span>
                )}
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className={`badge ${due.tone === 'danger' ? 'badge-danger' : due.tone === 'urgent' ? 'badge-warn' : 'badge-neutral'}`}>
                <Clock size={12} /> {due.text}
              </div>
              {mandate.nextDueDate && (
                <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 5 }}>
                  {mandate.nextDueDate}
                </div>
              )}
            </div>
          </div>

          {mandate.riskFlags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {mandate.riskFlags.map((flag) => {
                const b = getRiskBadge(flag)
                const Icon = b.icon
                return (
                  <span key={flag} className={b.className}>
                    <Icon size={12} /> {b.label}
                  </span>
                )
              })}
            </div>
          )}

          {/* Metadata Grid */}
          <div className="info-grid">
            <div className="info-box">
              <div className="info-box-label">Bank / Issuer</div>
              <div className="info-box-val">{mandate.issuer}</div>
            </div>
            <div className="info-box">
              <div className="info-box-label">UPI App / Account</div>
              <div className="info-box-val mono">
                {mandate.upiApp || 'Direct'} {mandate.maskedAccount || ''}
              </div>
            </div>
            <div className="info-box">
              <div className="info-box-label">Max Authorized Cap</div>
              <div className="info-box-val mono">
                {mandate.maxAmount ? formatInr(mandate.maxAmount) : 'Not specified'}
              </div>
            </div>
            <div className="info-box">
              <div className="info-box-label">Mandate Ref / UMN</div>
              <div className="info-box-val mono" style={{ fontSize: 12 }}>
                {mandate.mandateRef || 'Not captured'}
              </div>
            </div>
            {mandate.executionWindow && (
              <div className="info-box" style={{ gridColumn: '1 / -1' }}>
                <div className="info-box-label">RBI Non-Peak Debit Window</div>
                <div className="info-box-val">{mandate.executionWindow}</div>
              </div>
            )}
          </div>

          {/* Cancel Playbook */}
          <div className="card" style={{ padding: 16, background: '#f8fafc' }}>
            <div className="card-header" style={{ marginBottom: 10 }}>
              <div>
                <h3 className="card-title">{playbook.title}</h3>
                <p className="card-subtitle">Estimated time: {playbook.estimatedTime}</p>
              </div>
              <a
                href={playbook.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-dark btn-sm"
              >
                Open Portal <ExternalLink size={13} />
              </a>
            </div>
            <ol className="steps-list">
              {playbook.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            <div
              style={{
                marginTop: 12,
                padding: '9px 11px',
                borderRadius: 9,
                background: 'var(--amber-bg)',
                border: '1px solid var(--amber-border)',
                fontSize: 12,
                color: 'var(--amber-700)',
              }}
            >
              <strong>Pro tip:</strong> {playbook.tip}
            </div>
            {profile?.officialCancelUrl && (
              <div style={{ marginTop: 10 }}>
                <a
                  href={profile.officialCancelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  Open {mandate.merchantName} Billing Page <ExternalLink size={12} />
                </a>
              </div>
            )}
          </div>

          {/* Personal Note */}
          <div className="field">
            <label htmlFor="mandate-note">Personal Reminder / Note</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="mandate-note"
                className="input"
                style={{ flex: 1 }}
                placeholder="e.g., Cancel after exams, shared with Rahul..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onUpdate(mandate.id, { userNote: note })}
              >
                Save
              </button>
            </div>
          </div>

          {/* SMS Event Timeline */}
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
              <MessageSquareText size={16} /> Redacted SMS Timeline ({linkedEvents.length})
            </h3>
            {linkedEvents.length === 0 ? (
              <div className="info-box" style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                Added manually (no linked SMS messages yet).
              </div>
            ) : (
              <div className="timeline">
                {linkedEvents.map((ev) => (
                  <div key={ev.id} className="timeline-item">
                    <div className="timeline-head">
                      <span>
                        <strong>{ev.sender}</strong> • {ev.eventType.replace(/_/g, ' ').toUpperCase()}
                      </span>
                      <span className="mono">
                        {new Date(ev.timestamp).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                    <div className="timeline-body">{ev.redactedBody}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="drawer-foot">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onUpdate(mandate.id, { isEssential: !mandate.isEssential })}
            >
              <ShieldCheck size={14} /> {mandate.isEssential ? 'Unmark Safe' : 'Mark Safe'}
            </button>
            {mandate.status !== 'paused' && mandate.status !== 'cancelled' && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onUpdate(mandate.id, { status: 'paused', updatedAt: Date.now() })}
              >
                <PauseCircle size={14} /> Pause
              </button>
            )}
            {mandate.status === 'cancelled' || mandate.status === 'paused' ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() =>
                  onUpdate(mandate.id, {
                    status: 'active',
                    markedCancelledAt: null,
                    riskFlags: mandate.riskFlags.filter((f) => f !== 'zombie_charge'),
                    updatedAt: Date.now(),
                  })
                }
              >
                <CheckCircle2 size={14} /> Reactivate
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() =>
                  onUpdate(mandate.id, {
                    status: 'cancelled',
                    markedCancelledAt: new Date().toISOString().slice(0, 10),
                    updatedAt: Date.now(),
                  })
                }
              >
                <Ban size={14} /> Mark Cancelled
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenDispute(mandate)}
            >
              <FileText size={14} /> Dispute
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onDelete(mandate.id)}
              aria-label="Delete mandate"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
