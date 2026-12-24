import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  BellRing,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Lock,
  RefreshCw,
  RotateCcw,
  Settings,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  loadActiveRulePack,
  resetRulePack,
  saveActiveRulePack,
  validateRulePack,
  type RulePack,
} from '../parser/rulePack'
import {
  loadLearnedTemplates,
  saveLearnedTemplates,
  type LearnedTemplate,
} from '../parser/templateLearner'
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
import type { SettingsSection } from '../utils/uiState'
import { ProminentDisclosureModal } from './ProminentDisclosureModal'

interface SettingsModalProps {
  mandates: Mandate[]
  isDemoMode: boolean
  initialSection?: SettingsSection
  initialDisputeMandateId?: string | null
  onSectionChange: (section: SettingsSection) => void
  onClose: () => void
  onSyncAndroid: () => Promise<number>
  onCheckClipboard: () => Promise<void>
  onExportJson: () => void
  onExportCsv: () => void
  onClearDemo: () => void
  onResetDemo: () => void
  onClearAll: () => void
  onOpenWizard: () => void
  onOpenPrivacyPolicy: () => void
  onToast: (msg: string) => void
}

const SECTION_TABS: Array<{ id: SettingsSection; label: string }> = [
  { id: 'general', label: 'Alerts & App' },
  { id: 'dispute', label: 'Dispute Letter' },
  { id: 'data', label: 'Data & Rules' },
]

export function SettingsModal({
  mandates,
  isDemoMode,
  initialSection = 'general',
  initialDisputeMandateId,
  onSectionChange,
  onClose,
  onSyncAndroid,
  onCheckClipboard,
  onExportJson,
  onExportCsv,
  onClearDemo,
  onResetDemo,
  onClearAll,
  onOpenWizard,
  onOpenPrivacyPolicy,
  onToast,
}: SettingsModalProps) {
  const { platform, isNative } = getPlatformInfo()
  const [section, setSection] = useState<SettingsSection>(initialSection)
  const [caps, setCaps] = useState<NativeCapabilities>({
    hasNotificationListener: false,
    notificationListenerEnabled: false,
    appId: 'web',
    isDemoSafeBuild: false,
  })
  const [showDisclosure, setShowDisclosure] = useState(false)
  const [copiedShortcut, setCopiedShortcut] = useState(false)
  const [confirmWipe, setConfirmWipe] = useState(false)

  // Dispute letter state
  const [userDisputeId, setUserDisputeId] = useState<string | null>(initialDisputeMandateId ?? null)
  const [disputeReason, setDisputeReason] = useState<DisputeReason>('charged_after_cancel')
  const [copiedLetter, setCopiedLetter] = useState(false)

  // Rule pack & learned templates state
  const [rulePack, setRulePack] = useState<RulePack>(() => loadActiveRulePack())
  const [learnedTemplates, setLearnedTemplates] = useState<LearnedTemplate[]>(() =>
    loadLearnedTemplates()
  )
  const rulePackInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (platform === 'android' && isNative) {
      void getNativeCapabilities().then(setCaps)
    }
  }, [platform, isNative])

  function handleSelectSection(next: SettingsSection) {
    setSection(next)
    onSectionChange(next)
  }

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
    onToast(
      ok
        ? 'Turn ON MandateGuard AutoPay Alert Reader, then return'
        : 'Demo-Safe APK omits Notification Access for Play Protect safety.'
    )
  }

  async function handleCopyShortcut() {
    try {
      await navigator.clipboard.writeText(IOS_SHORTCUT_URL_TEMPLATE)
      setCopiedShortcut(true)
      onToast('iPhone Shortcut URL copied')
      window.setTimeout(() => setCopiedShortcut(false), 1800)
    } catch {
      onToast('Copy the URL template manually')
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

  function handleRulePackImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = validateRulePack(JSON.parse(String(reader.result || '')))
        if (!parsed) {
          onToast('Invalid rule-pack.json file')
          return
        }
        saveActiveRulePack(parsed)
        setRulePack(parsed)
        onToast(`Updated Rule Pack to v${parsed.version}`)
      } catch {
        onToast('Could not read rule-pack JSON')
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  function handleDeleteTemplate(id: string) {
    const next = learnedTemplates.filter((t) => t.id !== id)
    saveLearnedTemplates(next)
    setLearnedTemplates(next)
    onToast('Removed learned format')
  }

  return (
    <div
      className="backdrop center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <Settings size={19} color="#0f172a" />
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Settings</h2>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={19} />
          </button>
        </div>

        <div className="settings-tabs" role="tablist" aria-label="Settings sections">
          {SECTION_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={section === t.id}
              className={`settings-tab ${section === t.id ? 'active' : ''}`}
              onClick={() => handleSelectSection(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="drawer-body stack">
          {section === 'general' && (
            <>
              {/* 24h Reminders */}
              <div className="settings-row">
                <div className="settings-row-main">
                  <div className="settings-row-title">
                    <BellRing size={15} color="#d97706" /> 24h Renewal Reminders
                  </div>
                  <div className="settings-row-sub">
                    Local alert a day before non-essential debits
                  </div>
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleEnableReminders}>
                  Allow
                </button>
              </div>

              {/* Android Auto-Read OR iOS Shortcuts */}
              {platform === 'ios' ? (
                <div className="settings-card stack" style={{ gap: 8 }}>
                  <div className="settings-row-title">
                    <Smartphone size={15} color="#2563eb" /> iPhone SMS Shortcut
                  </div>
                  <div className="settings-row-sub">
                    Shortcuts → Automation → Message Contains &ldquo;AutoPay&rdquo; → Open URL:
                  </div>
                  <div className="mono settings-code-line">{IOS_SHORTCUT_URL_TEMPLATE}</div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={handleCopyShortcut}
                  >
                    {copiedShortcut ? <Check size={13} /> : <Copy size={13} />}
                    {copiedShortcut ? 'Copied' : 'Copy Shortcut URL'}
                  </button>
                </div>
              ) : (
                <div className="settings-card stack" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div className="settings-row-title">
                      <Smartphone size={15} color="#059669" /> Android Auto-Read
                    </div>
                    <span
                      className={`badge ${
                        caps.isDemoSafeBuild
                          ? 'badge-info'
                          : caps.notificationListenerEnabled
                          ? 'badge-safe'
                          : 'badge-neutral'
                      }`}
                    >
                      {caps.isDemoSafeBuild
                        ? 'Demo-Safe'
                        : caps.notificationListenerEnabled
                        ? 'On'
                        : isNative
                        ? 'Off'
                        : 'Play Store'}
                    </span>
                  </div>
                  <div className="settings-row-sub">
                    {caps.isDemoSafeBuild
                      ? 'Demo-Safe APK omits Notification Access for Play Protect safety. Use MyUPI, paste, or file import here; auto-read is in the Play Store build.'
                      : 'Reads SMS, UPI & bank email alerts on-device. OTPs are dropped in memory.'}
                  </div>
                  {platform === 'android' && isNative && caps.hasNotificationListener ? (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => setShowDisclosure(true)}
                      >
                        {caps.notificationListenerEnabled ? 'Manage Access' : 'Enable Auto-Read'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={async () => {
                          const count = await onSyncAndroid()
                          onToast(count > 0 ? `Synced ${count} new alert(s)` : 'No new alerts')
                          setCaps(await getNativeCapabilities())
                        }}
                      >
                        <RefreshCw size={13} /> Sync Now
                      </button>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Clipboard Scan */}
              <div className="settings-row">
                <div className="settings-row-main">
                  <div className="settings-row-title">
                    <ClipboardPaste size={15} color="#475569" /> Clipboard SMS Check
                  </div>
                  <div className="settings-row-sub">Scan a copied bank alert locally</div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void onCheckClipboard()}
                >
                  Check
                </button>
              </div>

              {/* Setup Guide & Privacy */}
              <div className="settings-row">
                <div className="settings-row-main">
                  <div className="settings-row-title">
                    <Lock size={15} color="#059669" /> Privacy &amp; Setup
                  </div>
                  <div className="settings-row-sub">100% on-device · Zero cloud · Zero ads</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      onClose()
                      onOpenWizard()
                    }}
                  >
                    Guide
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={onOpenPrivacyPolicy}
                  >
                    Policy
                  </button>
                </div>
              </div>
            </>
          )}

          {section === 'dispute' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="settings-row-sub" style={{ fontSize: 13 }}>
                  Ready-to-send bank complaint or RBI Ombudsman letter.
                </div>
                <a
                  href="https://cms.rbi.org.in/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  RBI CMS <ExternalLink size={12} />
                </a>
              </div>

              {!selectedMandate ? (
                <div className="empty-state" style={{ padding: '20px 10px' }}>
                  <FileText size={28} color="#64748b" />
                  <p style={{ margin: '8px 0 0' }}>Add or scan a mandate first to draft a letter.</p>
                </div>
              ) : (
                <>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="disp-mandate">Mandate</label>
                      <select
                        id="disp-mandate"
                        className="select"
                        value={disputeMandateId}
                        onChange={(e) => setUserDisputeId(e.target.value)}
                      >
                        {mandates.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.merchantName} — ₹{m.amount}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="disp-reason">Reason</label>
                      <select
                        id="disp-reason"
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
                  </div>

                  <pre className="code-preview">{letterText}</pre>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ alignSelf: 'flex-start' }}
                    onClick={handleCopyLetter}
                  >
                    {copiedLetter ? <Check size={14} /> : <Copy size={14} />}
                    {copiedLetter ? 'Copied!' : 'Copy Letter'}
                  </button>
                </>
              )}
            </>
          )}

          {section === 'data' && (
            <>
              {/* Backup */}
              <div className="settings-card stack" style={{ gap: 10 }}>
                <div className="settings-row-title">
                  <Download size={15} color="#0f172a" /> Export Backup
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onExportCsv}>
                    <Download size={13} /> CSV
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onExportJson}>
                    <Download size={13} /> JSON
                  </button>
                </div>
              </div>

              {/* Rule Pack */}
              <div className="settings-card stack" style={{ gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="settings-row-title">
                    <FileCode2 size={15} color="#059669" /> Parser Rule Pack
                  </div>
                  <span className="badge badge-neutral mono">v{rulePack.version}</span>
                </div>
                <div className="settings-row-sub">
                  Import updated JSON rules when banks change alert wording.
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => rulePackInputRef.current?.click()}
                  >
                    <Upload size={13} /> Import JSON
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setRulePack(resetRulePack())
                      onToast('Rule pack reset to default')
                    }}
                  >
                    Reset
                  </button>
                  <input
                    ref={rulePackInputRef}
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={handleRulePackImport}
                  />
                </div>
              </div>

              {/* Learned Formats */}
              {learnedTemplates.length > 0 && (
                <div className="settings-card stack" style={{ gap: 8 }}>
                  <div className="settings-row-title">
                    <Sparkles size={15} color="#2563eb" /> Learned Formats ({learnedTemplates.length})
                  </div>
                  {learnedTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 12.5,
                      }}
                    >
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <strong>{tpl.merchantName}</strong> · {tpl.senderPattern}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={`Remove learned format for ${tpl.merchantName}`}
                        onClick={() => handleDeleteTemplate(tpl.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Demo & Reset */}
              <div className="settings-card stack" style={{ gap: 10 }}>
                <div className="settings-row-title">Demo &amp; Reset</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {isDemoMode ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onClearDemo}>
                      Clear Demo Data
                    </button>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onResetDemo}>
                      <RotateCcw size={13} /> Load Demo Data
                    </button>
                  )}

                  {!confirmWipe ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setConfirmWipe(true)}
                    >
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
            </>
          )}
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
