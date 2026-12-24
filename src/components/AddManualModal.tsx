import { useState, type FormEvent } from 'react'
import { X, Plus } from 'lucide-react'
import { getDefaultPlaybookForRail } from '../data/cancelGuides'
import { slugifyMerchant } from '../data/merchants'
import { daysUntilDate, toIsoDate, toMonthlyEquivalent, toYearlyCost } from '../parser/reconciler'
import type { Category, Frequency, Mandate, PaymentRail } from '../types/mandate'

interface AddManualModalProps {
  onClose: () => void
  onAdd: (mandate: Mandate) => void
}

const CATEGORIES: Category[] = [
  'Entertainment',
  'AI & Productivity',
  'Cloud & Dev',
  'Food & Shopping',
  'Finance & SIP',
  'Fitness & Health',
  'Telecom & Bills',
  'Education',
  'Other',
]

export function AddManualModal({ onClose, onAdd }: AddManualModalProps) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [frequency, setFrequency] = useState<Frequency>('monthly')
  const [category, setCategory] = useState<Category>('Entertainment')
  const [rail, setRail] = useState<PaymentRail>('upi_autopay')
  const [issuer, setIssuer] = useState('HDFC Bank')
  const [upiApp, setUpiApp] = useState('Google Pay')
  const [nextDueDate, setNextDueDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return toIsoDate(d)
  })
  const [isTrial, setIsTrial] = useState(false)
  const [userNote, setUserNote] = useState('')

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const numericAmount = Number.parseFloat(amount)
    if (!name.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) return

    const days = daysUntilDate(nextDueDate)
    const riskFlags: Mandate['riskFlags'] = []
    if (days !== null && days >= 0 && days <= 2) riskFlags.push('pdn_24h_urgent')
    if (isTrial) riskFlags.push('trial_converting')

    const mandate: Mandate = {
      id: `mnd_manual_${Date.now().toString(36)}`,
      merchantKey: slugifyMerchant(name),
      merchantName: name.trim(),
      category,
      rail,
      issuer: issuer.trim() || 'Manual Entry',
      maskedAccount: null,
      upiApp: rail === 'upi_autopay' ? upiApp : null,
      mandateRef: null,
      status: isTrial ? 'trial' : 'active',
      frequency,
      amount: numericAmount,
      previousAmount: null,
      maxAmount: null,
      nextDueDate: nextDueDate || null,
      lastDebitDate: null,
      executionWindow: null,
      monthlyEquivalent: toMonthlyEquivalent(numericAmount, frequency),
      yearlyCost: toYearlyCost(numericAmount, frequency),
      isEssential: category === 'Finance & SIP' || category === 'Telecom & Bills',
      isDemo: false,
      userNote: userNote.trim(),
      markedCancelledAt: null,
      riskFlags,
      priceHistory: [{ date: nextDueDate || toIsoDate(new Date()), amount: numericAmount, eventType: 'mandate_created' }],
      eventIds: [],
      cancelGuideId: getDefaultPlaybookForRail(rail, issuer, rail === 'upi_autopay' ? upiApp : null),
      updatedAt: Date.now(),
    }

    onAdd(mandate)
    onClose()
  }

  return (
    <div className="backdrop center" onClick={onClose} role="dialog" aria-modal="true" aria-label="Add Subscription">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Add Manual Subscription</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--ink-muted)' }}>
              Great for iOS App Store, email receipts, or cash renewals without SMS.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="drawer-body stack">
          <div className="form-grid">
            <div className="field">
              <label htmlFor="m-name">Merchant / App Name *</label>
              <input
                id="m-name"
                className="input"
                placeholder="e.g., Apple iCloud+, Figma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="m-amt">Amount (₹ INR) *</label>
              <input
                id="m-amt"
                type="number"
                min="1"
                step="0.01"
                className="input mono"
                placeholder="e.g., 199"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="m-freq">Billing Cycle</label>
              <select id="m-freq" className="select" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="m-date">Next Renewal Date</label>
              <input
                id="m-date"
                type="date"
                className="input mono"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="m-cat">Category</label>
              <select id="m-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="m-rail">Payment Method</label>
              <select id="m-rail" className="select" value={rail} onChange={(e) => setRail(e.target.value as PaymentRail)}>
                <option value="upi_autopay">UPI AutoPay</option>
                <option value="credit_card_si">Credit Card SI</option>
                <option value="debit_card_si">Debit Card SI</option>
                <option value="app_store">Google Play / App Store</option>
                <option value="enach">eNACH / NACH</option>
              </select>
            </div>
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="m-bank">Bank / Issuer</label>
              <input id="m-bank" className="input" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
            </div>
            {rail === 'upi_autopay' && (
              <div className="field">
                <label htmlFor="m-upi">UPI App</label>
                <select id="m-upi" className="select" value={upiApp} onChange={(e) => setUpiApp(e.target.value)}>
                  <option value="Google Pay">Google Pay</option>
                  <option value="PhonePe">PhonePe</option>
                  <option value="Paytm">Paytm</option>
                  <option value="BHIM UPI">BHIM UPI</option>
                  <option value="Amazon Pay">Amazon Pay</option>
                </select>
              </div>
            )}
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            <input type="checkbox" checked={isTrial} onChange={(e) => setIsTrial(e.target.checked)} />
            This is a Free Trial that will auto-convert to paid on the renewal date
          </label>

          <div className="field">
            <label htmlFor="m-note">Notes (optional)</label>
            <input
              id="m-note"
              className="input"
              placeholder="Any cancellation hint or reason..."
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <Plus size={15} /> Add Mandate
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
