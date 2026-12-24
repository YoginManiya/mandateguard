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

  // Keep rows single-glance: show at most 2 highest-signal badges
  const visibleFlags = mandate.riskFlags.slice(0, 2)
  const sourceLabel = (mandate.upiApp || mandate.issuer)
    .replace('Kotak Mahindra Bank', 'Kotak')
    .replace('State Bank of India', 'SBI')
    .replace('Punjab National Bank', 'PNB')
    .replace('Bank of Baroda', 'BoB')
    .replace('Airtel Payments Bank', 'Airtel')
    .replace('IDFC FIRST Bank', 'IDFC')
  const shortRail = RAIL_LABEL[mandate.rail]
    .replace('UPI AutoPay', 'UPI')
    .replace('Credit Card SI', 'Card')
    .replace('Debit Card SI', 'Debit')
    .replace('eNACH / NACH', 'eNACH')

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
              <ShieldCheck size={10} /> SIP
            </span>
          )}
          {mandate.status === 'paused' && <span className="badge badge-neutral">Paused</span>}
          {mandate.status === 'cancelled' && !mandate.riskFlags.includes('zombie_charge') && (
            <span className="badge badge-neutral">Stopped</span>
          )}
        </div>

        <div className="mandate-meta">
          <span>
            {shortRail} · {sourceLabel}
          </span>
          {mandate.maskedAccount && <span className="mono">{mandate.maskedAccount}</span>}
        </div>

        {visibleFlags.length > 0 && (
          <div className="mandate-flags">
            {visibleFlags.map((flag) => {
              const b = getRiskBadge(flag)
              const Icon = b.icon
              return (
                <span key={flag} className={b.className}>
                  <Icon size={10} /> {b.label}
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
      </div>
    </button>
  )
}
