import { useEffect, useState } from 'react'
import {
  BellRing,
  Check,
  ClipboardPaste,
  Copy,
  Lock,
  RefreshCw,
  Settings,
  Smartphone,
} from 'lucide-react'
import type { Mandate } from '../types/mandate'
import {
  IOS_SHORTCUT_URL_TEMPLATE,
  getNativeCapabilities,
  getPlatformInfo,
  openAndroidNotificationSettings,
  scheduleMandateReminders,
  type NativeCapabilities,
} from '../utils/mobileBridge'
import { PrivacyPolicyModal } from './PrivacyPolicyModal'
import { ProminentDisclosureModal } from './ProminentDisclosureModal'

interface MobileSetupPanelProps {
  mandates: Mandate[]
  onSyncAndroid: () => Promise<number>
  onCheckClipboard: () => Promise<void>
  onOpenWizard?: () => void
  onToast: (msg: string) => void
}

export function MobileSetupPanel({
  mandates,
  onSyncAndroid,
  onCheckClipboard,
  onOpenWizard,
  onToast,
}: MobileSetupPanelProps) {
  const { platform, isNative } = getPlatformInfo()
  const [caps, setCaps] = useState<NativeCapabilities>({
    hasNotificationListener: false,
    notificationListenerEnabled: false,
    appId: 'web',
    isDemoSafeBuild: false,
  })
  const [copiedShortcut, setCopiedShortcut] = useState(false)
  const [reminderStatus, setReminderStatus] = useState<string | null>(null)
  const [showDisclosure, setShowDisclosure] = useState(false)
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false)

  useEffect(() => {
    if (platform === 'android' && isNative) {
      void getNativeCapabilities().then(setCaps)
    }
  }, [platform, isNative])

  async function handleCopyShortcut() {
    try {
      await navigator.clipboard.writeText(IOS_SHORTCUT_URL_TEMPLATE)
      setCopiedShortcut(true)
      onToast('iPhone Shortcut URL template copied')
      setTimeout(() => setCopiedShortcut(false), 1800)
    } catch {
      onToast('Select and copy the URL template manually')
    }
  }

  async function handleEnableReminders() {
    const res = await scheduleMandateReminders(mandates)
    setReminderStatus(res.message)
    onToast(res.message)
  }

  async function handleAgreeDisclosure() {
    setShowDisclosure(false)
    const ok = await openAndroidNotificationSettings()
    onToast(
      ok
        ? 'Enable "MandateGuard AutoPay Alert Reader" then return'
        : 'Demo-Safe build disables background listener for Play Protect compatibility.'
    )
  }

  return (
    <section className="stack-lg">
      <div className="two-col">
        {/* Android Native Setup */}
        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Smartphone size={17} color="#059669" /> Android Auto-Read
              </h2>
              <p className="card-subtitle">
                {caps.isDemoSafeBuild
                  ? 'Demo-Safe Build (Play Protect Verified)'
                  : 'Play Store Build — zero READ_SMS permission'}
              </p>
            </div>
            {platform === 'android' && isNative ? (
              caps.isDemoSafeBuild ? (
                <span className="badge badge-info">Demo-Safe</span>
              ) : (
                <span className={`badge ${caps.notificationListenerEnabled ? 'badge-safe' : 'badge-warn'}`}>
                  {caps.notificationListenerEnabled ? 'Enabled' : 'Permission Needed'}
                </span>
              )
            ) : (
              <span className="badge badge-info">Store Ready</span>
            )}
          </div>

          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
            {caps.isDemoSafeBuild ? (
              <>
                This sideloaded <strong>Demo-Safe APK</strong> omits background Notification Access so Google Play Protect allows direct install in India. Use <strong>MyUPI App Launcher</strong>, SMS/Email paste, XML/<code>.eml</code> import &amp; 24h reminders here — live background reading turns on in the Play Store release.
              </>
            ) : (
              <>
                Reads SMS, UPI &amp; bank email alerts locally using{' '}
                <code>MandateNotificationListener.java</code> + on-device <code>PrivacyFilter.java</code>. OTPs are dropped in memory — zero cloud uploads.
              </>
            )}
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {platform === 'android' && isNative && caps.hasNotificationListener ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowDisclosure(true)}
                >
                  <Settings size={14} /> {caps.notificationListenerEnabled ? 'Notification Settings' : 'Enable Auto-Read'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    const count = await onSyncAndroid()
                    onToast(count > 0 ? `Imported ${count} new AutoPay alert(s)` : 'No new queued alerts')
                    setCaps(await getNativeCapabilities())
                  }}
                >
                  <RefreshCw size={14} /> Sync Now
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowDisclosure(true)}
              >
                <Lock size={13} /> Preview Play Store Disclosure
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowPrivacyPolicy(true)}
            >
              Privacy Policy
            </button>
          </div>
        </section>

        {/* iPhone (iOS) Native Setup */}
        <section className="card stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Smartphone size={17} color="#2563EB" /> iPhone (iOS) SMS Automation
              </h2>
              <p className="card-subtitle">
                Capacitor Xcode project in <code>ios/</code> — uses <code>mandateguard://</code>
              </p>
            </div>
            <span className="badge badge-info">Apple-Approved</span>
          </div>

          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
            Apple blocks third-party apps from reading the SMS inbox directly. Set up a 1-time <strong>iPhone Shortcuts Automation</strong> (60 sec) to auto-forward AutoPay texts locally into MandateGuard:
          </p>

          <ol className="steps-list" style={{ fontSize: 12.5 }}>
            <li>Open the built-in <strong>Shortcuts</strong> app → <strong>Automation</strong> → <strong>+</strong> → <strong>Message</strong>.</li>
            <li>Set <em>Message Contains</em> to <code>AutoPay</code> (repeat for <code>Pre-Debit</code> or <code>mandate</code>).</li>
            <li>Select <strong>Run Immediately</strong> → add action <strong>URL Encode</strong> (Shortcut Input).</li>
            <li>Add action <strong>Open URLs</strong> with the link below:</li>
          </ol>

          <div
            className="mono"
            style={{
              fontSize: 11.5,
              background: 'var(--bg-surface-alt)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '8px 10px',
              wordBreak: 'break-all',
            }}
          >
            {IOS_SHORTCUT_URL_TEMPLATE}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyShortcut}>
              {copiedShortcut ? <Check size={14} /> : <Copy size={14} />}
              {copiedShortcut ? 'Copied URL!' : 'Copy Shortcut URL'}
            </button>
          </div>
        </section>
      </div>

      {/* Shared Native Features: Reminders + Clipboard */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: 10 }}>
          <div>
            <h2 className="card-title">Works on Both Android &amp; iPhone</h2>
            <p className="card-subtitle">
              Native 24-hour renewal reminders and 1-tap clipboard SMS scanning
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleEnableReminders}>
              <BellRing size={14} /> Enable 24h Reminders
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onCheckClipboard}>
              <ClipboardPaste size={14} /> Check Clipboard SMS
            </button>
            {onOpenWizard && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenWizard}>
                <Settings size={14} /> Setup Wizard
              </button>
            )}
          </div>
        </div>
        {reminderStatus && (
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: 'var(--emerald-700)',
              background: 'var(--emerald-bg)',
              border: '1px solid var(--emerald-border)',
              borderRadius: 'var(--radius-sm)',
              padding: '8px 12px',
            }}
          >
            {reminderStatus}
          </div>
        )}
      </section>

      {showDisclosure && (
        <ProminentDisclosureModal
          onAccept={handleAgreeDisclosure}
          onDecline={() => setShowDisclosure(false)}
          onViewPrivacyPolicy={() => {
            setShowDisclosure(false)
            setShowPrivacyPolicy(true)
          }}
        />
      )}

      {showPrivacyPolicy && (
        <PrivacyPolicyModal onClose={() => setShowPrivacyPolicy(false)} />
      )}
    </section>
  )
}
