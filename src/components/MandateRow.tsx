import { ShieldCheck } from 'lucide-react'
import { CATEGORY_COLORS, getMerchantProfileByKey, getMonogram } from '../data/merchants'
import { formatInr } from '../parser/smsParser'
import type { Mandate } from '../types/mandate'
import { FREQ_SHORT, RAIL_LABEL, formatDueLabel, getRiskBadge } from '../utils/mandateFormat'

interface MandateRowProps {
  mandate: Mandate
  onSelect: (m: Mandate) => void
}

export function MandateRow({ mandate, onSelect }: MandateRowProps) {
  const profile = getMerchantProfileByKey(mandate.merchantKey)
  const avatarBg = profile?.accent || CATEGORY_COLORS[mandate.category] || '#334155'
  const monogram = profile?.monogram || getMonogram(mandate.merchantName)
  const due = formatDueLabel(mandate.nextDueDate, mandate.status)

  return (
    <button type="button" className="mandate-row" onClick={() => onSelect(mandate)}>
      <div className="merchant-avatar" style={{ background: avatarBg }} aria-hidden="true">
        {monogram}
      </div>

      <div className="mandate-main">
        <div className="mandate-name-row">
          <span className="mandate-name">{mandate.merchantName}</span>
          {mandate.isEssential && (
            <span className="badge badge-safe">
              <ShieldCheck size={11} /> Essential
            </span>
          )}
          {mandate.status === 'paused' && <span className="badge badge-neutral">Paused</span>}
          {mandate.status === 'cancelled' && !mandate.riskFlags.includes('zombie_charge') && (
            <span className="badge badge-neutral">Cancelled</span>
          )}
          {mandate.status === 'failed' && <span className="badge badge-danger">Debit Failed</span>}
        </div>

        <div className="mandate-meta">
          <span>{RAIL_LABEL[mandate.rail]}</span>
          <span>• {mandate.upiApp || mandate.issuer}</span>
          {mandate.maskedAccount && (
            <span className="mono">• {mandate.maskedAccount}</span>
          )}
          {mandate.executionWindow && (
            <span>• {mandate.executionWindow}</span>
          )}
        </div>

        {mandate.riskFlags.length > 0 && (
          <div className="mandate-flags">
            {mandate.riskFlags.map((flag) => {
              const b = getRiskBadge(flag)
              const Icon = b.icon
              return (
                <span key={flag} className={b.className}>
                  <Icon size={11} /> {b.label}
                </span>
              )
            })}
          </div>
        )}
      </div>

      <div className="mandate-amount-col">
        <div className="mandate-amount">
          {formatInr(mandate.amount)}
          <span className="mandate-freq">{FREQ_SHORT[mandate.frequency]}</span>
        </div>
        <div className={`mandate-due ${due.tone}`}>{due.text}</div>
        {mandate.previousAmount !== null && mandate.previousAmount < mandate.amount && (
          <div style={{ fontSize: 11, color: '#b91c1c', fontWeight: 600 }}>
            was {formatInr(mandate.previousAmount)}
          </div>
        )}
      </div>
    </button>
  )
}
