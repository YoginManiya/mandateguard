import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  Lock,
  ScanText,
  Settings,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react'
import type { AppView, Mandate } from '../types/mandate'
import {
  IOS_SHORTCUT_URL_TEMPLATE,
  getNativeCapabilities,
  getPlatformInfo,
  openAndroidNotificationSettings,
  scheduleMandateReminders,
  type NativeCapabilities,
} from '../utils/mobileBridge'

interface OnboardingModalProps {
  mandates: Mandate[]
  onComplete: (options: { startFresh: boolean; navigateTo?: AppView }) => void
  onViewPrivacyPolicy: () => void
  onToast: (msg: string) => void
}

export function OnboardingModal({
  mandates,
  onComplete,
  onViewPrivacyPolicy,
  onToast,
}: OnboardingModalProps) {
  const { platform, isNative } = getPlatformInfo()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [caps, setCaps] = useState<NativeCapabilities>({
    hasNotificationListener: false,
    notificationListenerEnabled: false,
    appId: 'web',
    isDemoSafeBuild: false,
  })
  const [remindersDone, setRemindersDone] = useState(false)
  const [copiedShortcut, setCopiedShortcut] = useState(false)

  useEffect(() => {
    if (platform === 'android' && isNative) {
      void getNativeCapabilities().then(setCaps)
    }
  }, [platform, isNative, step])

  async function handleEnableAndroidAccess() {
    const ok = await openAndroidNotificationSettings()
    onToast(
      ok
        ? 'Turn ON "MandateGuard AutoPay Alert Reader", then return to app'
        : 'Demo-Safe APK omits Notification Access for Play Protect compatibility.'
    )
  }

  async function handleEnableReminders() {
    const res = await scheduleMandateReminders(mandates)
    setRemindersDone(res.supported)
    onToast(res.message)
  }

  async function handleCopyShortcut() {
    try {
      await navigator.clipboard.writeText(IOS_SHORTCUT_URL_TEMPLATE)
      setCopiedShortcut(true)
      onToast('iPhone Shortcut URL copied')
      setTimeout(() => setCopiedShortcut(false), 1800)
    } catch {
      onToast('Copy the URL template from MyUPI Hub')
    }
  }

  return (
    <div
      className="backdrop center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-title"
    >
      <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark" style={{ width: 32, height: 32, borderRadius: 9 }}>
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 id="onboard-title" style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                Welcome to MandateGuard
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-muted)' }}>
                Step {step} of 3 • Setup Takes 60 Seconds
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Skip setup"
            onClick={() => onComplete({ startFresh: false })}
          >
            <X size={19} />
          </button>
        </div>

        {/* Step progress bar */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, padding: '0 22px', marginTop: 12 }}>
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              style={{
                height: 4,
                borderRadius: 999,
                background: n <= step ? 'var(--emerald-600)' : 'rgba(15, 23, 42, 0.1)',
                transition: 'background 180ms ease',
              }}
            />
          ))}
        </div>

        <div className="drawer-body stack" style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
          {step === 1 && (
            <>
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 18, fontWeight: 800, color: 'var(--ink-primary)' }}>
                  Stop forgotten AutoPay &amp; free-trial debits
                </h3>
                <p style={{ margin: 0 }}>
                  MandateGuard tracks <strong>UPI AutoPay, Card Standing Instructions, eNACH, and free trials</strong> — warning you 24 hours before money leaves your account.
                </p>
              </div>

              <div className="info-grid">
                <div className="info-box">
                  <div className="info-box-label">100% On-Device</div>
                  <div className="info-box-val" style={{ fontSize: 12.5, fontWeight: 600 }}>
                    Zero servers, zero login, zero ads. OTPs &amp; loan spam are dropped immediately.
                  </div>
                </div>
                <div className="info-box">
                  <div className="info-box-label">2027 Ready</div>
                  <div className="info-box-val" style={{ fontSize: 12.5, fontWeight: 600 }}>
                    Tracks SMS, UPI Push &amp; Bank Email alerts — even when banks change wording or stop ≤₹500 SMS.
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: 'var(--emerald-bg)',
                  border: '1px solid var(--emerald-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '10px 12px',
                  fontSize: 12.5,
                  color: 'var(--emerald-700)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Lock size={15} style={{ flexShrink: 0 }} />
                <span>
                  Review our{' '}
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
                  {' '}— no personal or financial data ever leaves your phone.
                </span>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: 'var(--ink-primary)' }}>
                  Enable Smart Alerts &amp; Permissions
                </h3>
                <p style={{ margin: 0, fontSize: 13 }}>
                  Grant only what you need. You can skip any permission and still use MyUPI Hub, paste/import, or manual entry.
                </p>
              </div>

              {/* Permission 1: Android Notification Access OR iOS Shortcuts */}
              {platform === 'ios' ? (
                <div className="timeline-item stack" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Smartphone size={15} color="#2563EB" /> iPhone SMS Automation (Optional)
                    </strong>
                    <span className="badge badge-info">Apple-Approved</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5 }}>
                    iOS does not allow apps to read your SMS inbox directly. Set a 60-second rule in Apple <strong>Shortcuts → Automation → Message Contains &ldquo;AutoPay&rdquo;</strong> to open:
                  </p>
                  <div className="mono" style={{ fontSize: 11, background: '#fff', padding: '7px 9px', borderRadius: 7, border: '1px solid var(--border-subtle)', wordBreak: 'break-all' }}>
                    {IOS_SHORTCUT_URL_TEMPLATE}
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleCopyShortcut}>
                    {copiedShortcut ? <Check size={13} /> : <Copy size={13} />}
                    {copiedShortcut ? 'Copied!' : 'Copy Shortcut URL'}
                  </button>
                </div>
              ) : (
                <div className="timeline-item stack" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Smartphone size={15} color="#059669" /> Auto-Detect Bank &amp; UPI Alerts
                    </strong>
                    <span className={`badge ${caps.isDemoSafeBuild ? 'badge-info' : caps.notificationListenerEnabled ? 'badge-safe' : 'badge-warn'}`}>
                      {caps.isDemoSafeBuild ? 'Demo-Safe APK' : caps.notificationListenerEnabled ? 'Enabled' : isNative ? 'Recommended' : 'Play Store Build'}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5 }}>
                    {caps.isDemoSafeBuild ? (
                      <>
                        This sideloaded <strong>Demo-Safe APK</strong> skips Notification Access so Play Protect allows direct install. Tap <strong>Continue</strong> to launch <strong>MyUPI Hub</strong> (BHIM, PhonePe, Paytm, SIHUB) and import your real mandates!
                      </>
                    ) : (
                      <>
                        <strong>Prominent Disclosure:</strong> MandateGuard uses Android <strong>Notification Access</strong> solely on-device to read recurring payment / AutoPay alerts from messaging, UPI, email &amp; bank apps. <strong>OTPs, personal chats &amp; spam are dropped in memory and never stored or transmitted.</strong>
                      </>
                    )}
                  </p>
                  {platform === 'android' && isNative && caps.hasNotificationListener ? (
                    <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleEnableAndroidAccess}>
                      <Settings size={14} /> {caps.notificationListenerEnabled ? 'Open Notification Settings' : 'I Agree — Enable Auto-Read'}
                    </button>
                  ) : null}
                </div>
              )}

              {/* Permission 2: 24-Hour Renewal Reminder Notifications */}
              <div className="timeline-item stack" style={{ gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <BellRing size={15} color="#D97706" /> 24-Hour Pre-Debit Reminders
                  </strong>
                  <span className={`badge ${remindersDone ? 'badge-safe' : 'badge-neutral'}`}>
                    {remindersDone ? 'Allowed' : 'Optional'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 12.5 }}>
                  Sends a local phone notification 24 hours before any non-essential AutoPay or free trial renews so you can cancel in time.
                </p>
                <button type="button" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleEnableReminders}>
                  {remindersDone ? <CheckCircle2 size={14} color="#059669" /> : <BellRing size={14} />}
                  {remindersDone ? 'Reminders Enabled' : 'Allow Reminder Notifications'}
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: 'var(--ink-primary)' }}>
                  How to find your PAST mandates
                </h3>
                <p style={{ margin: 0, fontSize: 13 }}>
                  Use any of these 3 instant paths to bring in <strong>old mandates created before today</strong>:
                </p>
              </div>

              <div className="stack">
                <div className="timeline-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--ink-primary)' }}>
                      1. Launch MyUPI Hub (20 Official Apps)
                    </div>
                    <div style={{ fontSize: 12, marginTop: 2 }}>
                      Tap <strong>BHIM, PhonePe, or Paytm</strong> → MyUPI (no OTP login on web as of Dec 2026!) to see ALL mandates across every UPI app including GPay — then paste them into MandateGuard.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onComplete({ startFresh: false, navigateTo: 'cancel-hub' })}
                  >
                    Open Hub
                  </button>
                </div>

                <div className="timeline-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--ink-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <History size={15} color="#059669" /> 2. Import Past SMS / Bank Emails
                    </div>
                    <div style={{ fontSize: 12, marginTop: 2 }}>
                      Upload Android <code>.xml</code> SMS backup or paste old bank email alerts (<code>.eml</code>) to rebuild months of history.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onComplete({ startFresh: false, navigateTo: 'scanner' })}
                  >
                    <ScanText size={13} /> Scan
                  </button>
                </div>

                <div className="timeline-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--ink-primary)' }}>
                      3. Card Standing Instructions (SIHUB)
                    </div>
                    <div style={{ fontSize: 12, marginTop: 2 }}>
                      Find every old Credit &amp; Debit Card mandate across HDFC, ICICI, SBI, Axis, Kotak, Federal, IndusInd &amp; Canara inside MyUPI Hub.
                    </div>
                  </div>
                  <a
                    href="https://upihelp.npci.org.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    NPCI <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="drawer-foot" style={{ justifyContent: 'space-between' }}>
          {step === 1 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onComplete({ startFresh: true })}
            >
              Start Fresh (Clear Demo)
            </button>
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep((step - 1) as 1 | 2)}>
              Back
            </button>
          )}

          {step < 3 ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setStep((step + 1) as 2 | 3)}>
              Continue <ArrowRight size={14} />
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onComplete({ startFresh: true })}
              >
                Start Fresh
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onComplete({ startFresh: false })}
              >
                Explore Demo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
