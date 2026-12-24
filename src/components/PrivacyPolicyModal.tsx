import { Lock, X } from 'lucide-react'

interface PrivacyPolicyModalProps {
  onClose: () => void
}

export function PrivacyPolicyModal({ onClose }: PrivacyPolicyModalProps) {
  return (
    <div className="backdrop center" onClick={onClose} role="dialog" aria-modal="true" aria-label="Privacy Policy">
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Lock size={18} color="#059669" />
            <div>
              <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>Privacy Policy &amp; Terms</h2>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>Effective December 24, 2026</p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={19} />
          </button>
        </div>

        <div className="drawer-body stack" style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--ink-primary)' }}>1. Zero Data Collection</h3>
            <p style={{ margin: 0 }}>
              MandateGuard does <strong>not</strong> operate a backend server, require account sign-in, collect analytics, serve advertisements, or share personal or financial data with any third party.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--ink-primary)' }}>2. Local On-Device Alert Processing</h3>
            <p style={{ margin: 0 }}>
              All SMS messages, bank email alerts, copied texts, and (on Android, only if explicitly enabled) bank/UPI notifications are parsed strictly on your device. OTPs, verification codes, and promotional messages are discarded in memory and never persisted. Account numbers longer than 4 digits are masked (<code>••••4821</code>).
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--ink-primary)' }}>3. iOS Shortcuts &amp; Notifications</h3>
            <p style={{ margin: 0 }}>
              On iPhone, MandateGuard cannot read your SMS inbox directly. Any text forwarded via your optional Apple Shortcuts Automation (<code>mandateguard://ingest</code>) stays solely inside local device storage. Notification permissions are used exclusively for local 24-hour renewal reminders.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--ink-primary)' }}>4. Data Deletion &amp; Export</h3>
            <p style={{ margin: 0 }}>
              You can export all saved mandates as JSON or CSV, or permanently erase everything anytime via <strong>Cancel Hub → Wipe All Local Data</strong>. Uninstalling the app also removes all local data.
            </p>
          </div>

          <div>
            <h3 style={{ margin: '0 0 4px', fontSize: 14, color: 'var(--ink-primary)' }}>5. Informational Disclaimer</h3>
            <p style={{ margin: 0 }}>
              MandateGuard is a personal budgeting &amp; reminder utility — not a bank, NPCI entity, lender, or legal advisor. Always confirm final mandate revocation inside your UPI app, NPCI MyUPI (<code>upihelp.npci.org.in</code>), or bank SIHUB portal.
            </p>
          </div>
        </div>

        <div className="drawer-foot" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
