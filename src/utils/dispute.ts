import { formatInr } from '../parser/smsParser'
import type { Mandate } from '../types/mandate'

export type DisputeReason =
  | 'charged_after_cancel'
  | 'no_pre_debit_alert'
  | 'unauthorized_trial'
  | 'wrong_amount_hike'

export const DISPUTE_REASONS: Array<{ id: DisputeReason; label: string; summary: string }> = [
  {
    id: 'charged_after_cancel',
    label: 'Charged after cancellation',
    summary: 'Mandate was revoked/cancelled before debit executed (zombie debit).',
  },
  {
    id: 'no_pre_debit_alert',
    label: 'Missing 24h Pre-Debit Notification',
    summary: 'No mandatory 24-hour RBI e-mandate Pre-Debit Notification SMS was received.',
  },
  {
    id: 'unauthorized_trial',
    label: 'Surprise / unauthorized free-trial charge',
    summary: 'Recurring amount debited without clear consent after verification mandate.',
  },
  {
    id: 'wrong_amount_hike',
    label: 'Debited higher than authorized amount',
    summary: 'Amount debited exceeds the originally agreed subscription fee.',
  },
]

export function generateDisputeLetter(mandate: Mandate, reason: DisputeReason): string {
  const today = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const reasonObj = DISPUTE_REASONS.find((r) => r.id === reason) ?? DISPUTE_REASONS[0]
  const ref = mandate.mandateRef || '[INSERT UMN / SI REF / UTR]'
  const acc = mandate.maskedAccount || '[INSERT LAST 4 DIGITS]'
  const dateStr = mandate.lastDebitDate || mandate.nextDueDate || '[INSERT DATE]'

  return `Subject: Formal Dispute & Mandate Revocation Request — ${mandate.merchantName} (${formatInr(mandate.amount)})

Date: ${today}
To: Grievance Redressal Officer, ${mandate.issuer}
(Copy for escalation via https://cms.rbi.org.in/ if unresolved within 30 days)

Dear Sir/Madam,

I am writing to formally dispute a recurring / AutoPay debit and request immediate permanent revocation of the following mandate linked to my account/card (${acc}):

• Merchant Name: ${mandate.merchantName}
• Disputed Amount: ${formatInr(mandate.amount)}
• Payment Rail: ${mandate.rail.replace(/_/g, ' ').toUpperCase()}${mandate.upiApp ? ` (${mandate.upiApp})` : ''}
• Mandate / SI Reference (UMN/UMRN): ${ref}
• Date of Debit / Scheduled Charge: ${dateStr}
• Reason for Dispute: ${reasonObj.label}

Details of Issue:
${reasonObj.summary}
${
  reason === 'no_pre_debit_alert'
    ? 'Under the RBI E-Mandate Framework, issuers are required to send a Pre-Debit Notification at least 24 hours prior to executing most recurring debits so customers have an opt-out window.'
    : ''
}${
    reason === 'charged_after_cancel' && mandate.markedCancelledAt
      ? `My records indicate this mandate was cancelled on ${mandate.markedCancelledAt}, yet debit activity continued afterward.`
      : ''
  }

Requested Action:
1. Permanently revoke / block the above AutoPay mandate or standing instruction at the bank level.
2. Process a full chargeback / refund of ${formatInr(mandate.amount)} to my account/card (${acc}).
3. Share a formal Complaint / Ticket Reference Number for tracking.

Thank you,
[Your Full Name]
[Registered Mobile Number]
[Registered Email Address]`
}
