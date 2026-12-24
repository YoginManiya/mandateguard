import { Lock, ShieldCheck, X } from 'lucide-react'

interface ProminentDisclosureModalProps {
  onAccept: () => void
  onDecline: () => void
  onViewPrivacyPolicy: () => void
}

/**
 * Mandatory Google Play User Data Policy prominent disclosure modal shown BEFORE
 * opening Android's Notification Access settings screen.
 */
export function ProminentDisclosureModal({
  onAccept,
  onDecline,
  onViewPrivacyPolicy,
}: ProminentDisclosureModalProps) {
  return (
    <div
      className="backdrop center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disclosure-title"
    >
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark" style={{ width: 32, height: 32, borderRadius: 9 }}>
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 id="disclosure-title" style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                Notification Access Disclosure
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                100% On-Device • Zero Cloud Upload
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onDecline} aria-label="Close">
            <X size={19} />
          </button>
        </div>

        <div className="drawer-body stack" style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
          <p style={{ margin: 0 }}>
            <strong>MandateGuard</strong> requests Android <strong>Notification Access</strong> solely to enable its core feature: automatically detecting upcoming <strong>UPI AutoPay, Card Standing Instruction, and subscription renewal alerts</strong> before money is debited.
          </p>

          <div
            style={{
              background: 'var(--bg-surface-alt)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              padding: 13,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontWeight: 700, color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={14} color="#059669" /> How your data is protected:
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5 }}>
              <li>
                <strong>Only reads alerts from messaging, UPI, email &amp; banking apps</strong> to look for recurring payment / AutoPay keywords.
              </li>
              <li>
                <strong>OTPs, verification codes, personal chats &amp; promo spam</strong> are discarded immediately in memory and never saved.
              </li>
              <li>
                <strong>Zero transmission:</strong> MandateGuard has no server, no analytics SDK, and no ads. Nothing ever leaves your phone.
              </li>
              <li>
                <strong>Full control:</strong> Revoke access anytime in Android Settings or wipe all stored data inside Cancel Hub.
              </li>
            </ul>
          </div>

          <p style={{ margin: 0, fontSize: 12.5 }}>
            By tapping <strong>I Agree &amp; Continue</strong>, you consent to local on-device processing described in our{' '}
            <button
              type="button"
              onClick={onViewPrivacyPolicy}
              style={{
                border: 0,
                background: 'transparent',
                color: 'var(--emerald-700)',
                fontWeight: 700,
                padding: 0,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Privacy Policy
            </button>
            .
          </p>
        </div>

        <div className="drawer-foot" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-secondary" onClick={onDecline}>
            Not Now
          </button>
          <button type="button" className="btn btn-primary" onClick={onAccept}>
            I Agree &amp; Continue
          </button>
        </div>
      </div>
    </div>
  )
}
