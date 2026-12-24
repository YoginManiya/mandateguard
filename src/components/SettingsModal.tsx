import { useEffect, useState } from 'react'
import {
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Lock,
  RefreshCw,
  Settings,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react'
import type { Mandate } from '../types/mandate'
import { DISPUTE_REASONS, generateDisputeLetter, type DisputeReason } from '../utils/dispute'
import {
  IOS_SHORTCUT_URL_TEMPLATE,
  getNativeCapabilities,
  getPlatformInfo,
  openAndroidNotificationSettings,
  scheduleMandateReminders,
  type NativeCapabilities,
} from '../utils/mobileBridge'
import { ProminentDisclosureModal } from './ProminentDisclosureModal'

interface SettingsModalProps {
  mandates: Mandate[]
  isDemoMode: boolean
  openDisputeInitially?: boolean
  initialDisputeMandateId?: string | null
  onClose: () => void
  onSyncAndroid: () => Promise<number>
  onExportCsv: () => void
  onClearDemo: () => void
  onClearAll: () => void
  onOpenPrivacyPolicy: () => void
  onToast: (msg: string) => void
}

export function SettingsModal({
  mandates,
  isDemoMode,
  openDisputeInitially = false,
  initialDisputeMandateId,
  onClose,
  onSyncAndroid,
  onExportCsv,
  onClearDemo,
  onClearAll,
  onOpenPrivacyPolicy,
  onToast,
}: SettingsModalProps) {
  const { platform, isNative } = getPlatformInfo()
  const [caps, setCaps] = useState<NativeCapabilities>({
    hasNotificationListener: false,
    notificationListenerEnabled: false,
    appId: 'web',
    isDemoSafeBuild: false,
  })
  const [showDisclosure, setShowDisclosure] = useState(false)
  const [copiedShortcut, setCopiedShortcut] = useState(false)
  const [showDispute, setShowDispute] = useState(openDisputeInitially)
  const [confirmWipe, setConfirmWipe] = useState(false)

  const [userDisputeId, setUserDisputeId] = useState<string | null>(initialDisputeMandateId ?? null)
  const [disputeReason, setDisputeReason] = useState<DisputeReason>('charged_after_cancel')
  const [copiedLetter, setCopiedLetter] = useState(false)

  useEffect(() => {
    if (platform === 'android' && isNative) {
      void getNativeCapabilities().then(setCaps)
    }
  }, [platform, isNative])

  const disputeMandateId =
    (userDisputeId && mandates.some((m) => m.id === userDisputeId) ? userDisputeId : null) ||
    (initialDisputeMandateId && mandates.some((m) => m.id === initialDisputeMandateId)
      ? initialDisputeMandateId
      : null) ||
    mandates[0]?.id ||
    ''
  const selectedMandate = mandates.find((m) => m.id === disputeMandateId) || null
  const letterText = selectedMandate ? generateDisputeLetter(selectedMandate, disputeReason) : ''

  async function handleEnableReminders() {
    const res = await scheduleMandateReminders(mandates)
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
      onToast('Copy the Shortcut URL manually')
    }
  }

  async function handleCopyLetter() {
    try {
      await navigator.clipboard.writeText(letterText)
      setCopiedLetter(true)
      onToast('Dispute letter copied')
      window.setTimeout(() => setCopiedLetter(false), 1800)
    } catch {
      onToast('Select and copy the letter manually')
    }
  }

  return (
    <div
      className="backdrop center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Settings size={18} color="#0f172a" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Settings</h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close settings">
            <X size={19} />
          </button>
        </div>

        <div className="drawer-body stack">
          {/* 24h Reminders */}
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">
                <BellRing size={15} color="#d97706" /> 24h Reminders
              </div>
              <div className="settings-row-sub">Alert a day before renewals</div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleEnableReminders}>
              Allow
            </button>
          </div>

          {/* Platform Auto-Read / Shortcuts */}
          {platform === 'ios' ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">
                  <Smartphone size={15} color="#2563eb" /> iPhone SMS Shortcut
                </div>
                <div className="settings-row-sub">Forward AutoPay SMS via Shortcuts app</div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyShortcut}>
                {copiedShortcut ? <Check size={13} /> : <Copy size={13} />}
                {copiedShortcut ? 'Copied' : 'Copy'}
              </button>
            </div>
          ) : platform === 'android' && isNative && caps.hasNotificationListener ? (
            <div className="settings-card stack" style={{ gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="settings-row-title">
                  <Smartphone size={15} color="#059669" /> Auto-Read Alerts
                </div>
                <span className={`badge ${caps.notificationListenerEnabled ? 'badge-safe' : 'badge-neutral'}`}>
                  {caps.notificationListenerEnabled ? 'On' : 'Off'}
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowDisclosure(true)}>
                  {caps.notificationListenerEnabled ? 'Manage' : 'Enable'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={async () => {
                    const count = await onSyncAndroid()
                    onToast(count > 0 ? `Synced ${count} alert(s)` : 'No new alerts')
                    setCaps(await getNativeCapabilities())
                  }}
                >
                  <RefreshCw size={13} /> Sync Now
                </button>
              </div>
            </div>
          ) : caps.isDemoSafeBuild ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">
                  <Smartphone size={15} color="#059669" /> Demo-Safe Build
                </div>
                <div className="settings-row-sub">Auto-read is in the Play Store version</div>
              </div>
            </div>
          ) : null}

          {/* Collapsible Dispute Letter */}
          <div className="settings-card stack" style={{ gap: 10 }}>
            <button
              type="button"
              className="settings-collapse-btn"
              onClick={() => setShowDispute((prev) => !prev)}
            >
              <span className="settings-row-title">
                <FileText size={15} color="#475569" /> Bank Dispute Letter
              </span>
              {showDispute ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showDispute && (
              !selectedMandate ? (
                <div className="settings-row-sub">Add a mandate first to draft a letter.</div>
              ) : (
                <div className="stack" style={{ gap: 8 }}>
                  <div className="form-grid">
                    <select
                      aria-label="Select mandate"
                      className="select"
                      value={disputeMandateId}
                      onChange={(e) => setUserDisputeId(e.target.value)}
                    >
                      {mandates.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.merchantName} (₹{m.amount})
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Select reason"
                      className="select"
                      value={disputeReason}
                      onChange={(e) => setDisputeReason(e.target.value as DisputeReason)}
                    >
                      {DISPUTE_REASONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <pre className="code-preview" style={{ maxHeight: 180 }}>{letterText}</pre>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleCopyLetter}>
                      {copiedLetter ? <Check size={13} /> : <Copy size={13} />}
                      {copiedLetter ? 'Copied' : 'Copy Letter'}
                    </button>
                    <a
                      href="https://cms.rbi.org.in/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      RBI CMS <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              )
            )}
          </div>

          {/* Export CSV */}
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">
                <Download size={15} color="#0f172a" /> Export Backup
              </div>
              <div className="settings-row-sub">Download your list as CSV</div>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onExportCsv}>
              CSV
            </button>
          </div>

          {/* Privacy */}
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">
                <Lock size={15} color="#059669" /> Privacy
              </div>
              <div className="settings-row-sub">100% on-device · Zero cloud</div>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onOpenPrivacyPolicy}>
              Policy
            </button>
          </div>

          {/* Clear Demo / Wipe */}
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', paddingTop: 4 }}>
            {isDemoMode && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClearDemo}>
                Clear Demo
              </button>
            )}
            {!confirmWipe ? (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmWipe(true)}>
                <Trash2 size={13} /> Wipe All Data
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setConfirmWipe(false)
                  onClearAll()
                }}
              >
                Confirm Wipe
              </button>
            )}
          </div>
        </div>
      </div>

      {showDisclosure && (
        <ProminentDisclosureModal
          onAccept={handleAgreeDisclosure}
          onDecline={() => setShowDisclosure(false)}
          onViewPrivacyPolicy={() => {
            setShowDisclosure(false)
            onOpenPrivacyPolicy()
          }}
        />
      )}
    </div>
  )
}
