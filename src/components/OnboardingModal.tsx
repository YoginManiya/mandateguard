import { useEffect, useState } from 'react'
import { BellRing, Check, Copy, ShieldCheck, Smartphone } from 'lucide-react'
import type { AppView, Mandate } from '../types/mandate'
import {
  IOS_SHORTCUT_URL_TEMPLATE,
  getNativeCapabilities,
  getPlatformInfo,
  openAndroidNotificationSettings,
  scheduleMandateReminders,
  type NativeCapabilities,
} from '../utils/mobileBridge'
import { ProminentDisclosureModal } from './ProminentDisclosureModal'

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
  const [caps, setCaps] = useState<NativeCapabilities>({
    hasNotificationListener: false,
    notificationListenerEnabled: false,
    appId: 'web',
    isDemoSafeBuild: false,
  })
  const [remindersDone, setRemindersDone] = useState(false)
  const [copiedShortcut, setCopiedShortcut] = useState(false)
  const [showDisclosure, setShowDisclosure] = useState(false)

  useEffect(() => {
    if (platform === 'android' && isNative) {
      void getNativeCapabilities().then(setCaps)
    }
  }, [platform, isNative])

  async function handleEnableReminders() {
    const res = await scheduleMandateReminders(mandates)
    setRemindersDone(res.supported)
    onToast(res.message)
  }

  async function handleAgreeDisclosure() {
    setShowDisclosure(false)
    const ok = await openAndroidNotificationSettings()
    onToast(ok ? 'Enable MandateGuard in Notification Access, then return' : 'Unavailable in Demo-Safe APK')
  }

  async function handleCopyShortcut() {
    try {
      await navigator.clipboard.writeText(IOS_SHORTCUT_URL_TEMPLATE)
      setCopiedShortcut(true)
      onToast('Shortcut URL copied')
      window.setTimeout(() => setCopiedShortcut(false), 1800)
    } catch {
      onToast('Copy the Shortcut URL from Settings')
    }
  }

  return (
    <div
      className="backdrop center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-title"
    >
      <div className="modal welcome-modal" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-hero">
          <div className="welcome-logo" aria-hidden="true">
            <ShieldCheck size={30} strokeWidth={2.4} />
          </div>
          <h2 id="onboard-title">MandateGuard</h2>
          <p>Track UPI, Card &amp; trial AutoPays privately on your device.</p>
        </div>

        <div className="welcome-body stack">
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">
                <BellRing size={15} color="#d97706" /> 24h Pre-Debit Alerts
              </div>
              <div className="settings-row-sub">Reminds you before unwanted renewals</div>
            </div>
            <button
              type="button"
              className={`btn btn-sm ${remindersDone ? 'btn-secondary' : 'btn-primary'}`}
              onClick={handleEnableReminders}
            >
              {remindersDone ? 'On' : 'Allow'}
            </button>
          </div>

          {platform === 'ios' ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">
                  <Smartphone size={15} color="#2563eb" /> iPhone SMS Shortcut
                </div>
                <div className="settings-row-sub">Optional auto-forward via Shortcuts app</div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyShortcut}>
                {copiedShortcut ? <Check size={13} /> : <Copy size={13} />}
                {copiedShortcut ? 'Copied' : 'Copy'}
              </button>
            </div>
          ) : caps.isDemoSafeBuild ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">
                  <Smartphone size={15} color="#059669" /> Demo-Safe Mode
                </div>
                <div className="settings-row-sub">
                  Use MyUPI or paste alerts here. Auto-read is in the Play Store build.
                </div>
              </div>
            </div>
          ) : platform === 'android' && isNative && caps.hasNotificationListener ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">
                  <Smartphone size={15} color="#059669" /> Auto-Read Bank Alerts
                </div>
                <div className="settings-row-sub">
                  On-device only · OTPs dropped ·{' '}
                  <button type="button" className="inline-link-btn" onClick={onViewPrivacyPolicy}>
                    Privacy
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowDisclosure(true)}
              >
                {caps.notificationListenerEnabled ? 'On' : 'Enable'}
              </button>
            </div>
          ) : (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">
                  <Smartphone size={15} color="#059669" /> Zero-Cloud Privacy
                </div>
                <div className="settings-row-sub">
                  No login, no ads ·{' '}
                  <button type="button" className="inline-link-btn" onClick={onViewPrivacyPolicy}>
                    Privacy Policy
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="drawer-foot" style={{ justifyContent: 'space-between' }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onComplete({ startFresh: true })}
          >
            Clear Demo
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onComplete({ startFresh: false })}
          >
            Get Started
          </button>
        </div>
      </div>

      {showDisclosure && (
        <ProminentDisclosureModal
          onAccept={handleAgreeDisclosure}
          onDecline={() => setShowDisclosure(false)}
          onViewPrivacyPolicy={() => {
            setShowDisclosure(false)
            onViewPrivacyPolicy()
          }}
        />
      )}
    </div>
  )
}
