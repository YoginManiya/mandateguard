import { App as CapApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { Clipboard } from '@capacitor/clipboard'
import { Capacitor, registerPlugin } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { StatusBar, Style } from '@capacitor/status-bar'
import { parseSmsMessage } from '../parser/smsParser'
import type { Mandate, RawSmsInput } from '../types/mandate'

export type RuntimePlatform = 'android' | 'ios' | 'web'

export interface NativeCapabilities {
  hasNotificationListener: boolean
  notificationListenerEnabled: boolean
  appId: string
  isDemoSafeBuild: boolean
}

interface MandateGuardNativePlugin {
  getCapabilities(): Promise<{
    hasNotificationListener: boolean
    notificationListenerEnabled: boolean
    appId: string
  }>
  getNotificationAccessStatus(): Promise<{ enabled: boolean }>
  openNotificationAccessSettings(): Promise<void>
  launchAppOrUrl(options: { packageName?: string; fallbackUrl?: string }): Promise<{ opened: 'app' | 'url' }>
  drainPendingAlerts(): Promise<{ alerts: Array<{ sender: string; body: string; timestamp: number }> }>
}

const MandateGuardNative = registerPlugin<MandateGuardNativePlugin>('MandateGuardNative')

export const IOS_SHORTCUT_URL_TEMPLATE =
  'mandateguard://ingest?sender=SMS&body=[URL-Encoded-Shortcut-Input]'

export function getPlatformInfo(): { platform: RuntimePlatform; isNative: boolean } {
  const p = Capacitor.getPlatform()
  const platform: RuntimePlatform = p === 'android' ? 'android' : p === 'ios' ? 'ios' : 'web'
  return { platform, isNative: Capacitor.isNativePlatform() }
}

export async function getNativeCapabilities(): Promise<NativeCapabilities> {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isNativePlatform()) {
    return {
      hasNotificationListener: false,
      notificationListenerEnabled: false,
      appId: 'web',
      isDemoSafeBuild: false,
    }
  }
  try {
    const res = await MandateGuardNative.getCapabilities()
    const has = Boolean(res?.hasNotificationListener)
    return {
      hasNotificationListener: has,
      notificationListenerEnabled: Boolean(res?.notificationListenerEnabled),
      appId: res?.appId || 'app.mandateguard.mobile',
      isDemoSafeBuild: !has,
    }
  } catch {
    return {
      hasNotificationListener: false,
      notificationListenerEnabled: false,
      appId: 'app.mandateguard.mobile',
      isDemoSafeBuild: true,
    }
  }
}

/**
 * Opens an official URL inside MandateGuard using native Chrome Custom Tabs (Android)
 * or SFSafariViewController (iOS) — preserving UPI app-switch redirects with zero scraping.
 */
export async function openInAppBrowser(url: string): Promise<'in_app' | 'web'> {
  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({
        url,
        toolbarColor: '#0F172A',
        presentationStyle: 'fullscreen',
      })
      return 'in_app'
    } catch {
      // Fallback below
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer')
  return 'web'
}

/**
 * Opens an official installed Android UPI/Bank app directly via package name,
 * or opens the official portal inside the native in-app browser (Custom Tab / Safari view).
 */
export async function launchExternalAppOrUrl(params: {
  androidPackage?: string
  webUrl: string
  iosStoreUrl?: string
}): Promise<'app' | 'url'> {
  const platform = Capacitor.getPlatform()
  const fallback =
    platform === 'ios' && params.iosStoreUrl ? params.iosStoreUrl : params.webUrl

  if (platform === 'android' && Capacitor.isNativePlatform() && params.androidPackage) {
    try {
      const res = await MandateGuardNative.launchAppOrUrl({
        packageName: params.androidPackage,
        fallbackUrl: fallback,
      })
      return res?.opened || 'url'
    } catch {
      // Fallback below
    }
  }

  await openInAppBrowser(fallback)
  return 'url'
}

/**
 * Parses deep links forwarded from iOS Shortcuts Automation or Android intents:
 * e.g. mandateguard://ingest?sender=AD-HDFCBK&body=Pre-Debit%20Notification...
 */
export function parseIngestDeepLink(rawUrl: string): RawSmsInput | null {
  try {
    const url = new URL(rawUrl)
    if (url.protocol !== 'mandateguard:') return null
    const body = url.searchParams.get('body') || url.searchParams.get('text') || url.searchParams.get('sms')
    if (!body || !body.trim()) return null
    const sender = url.searchParams.get('sender') || url.searchParams.get('from') || 'SMS'
    const tsParam = Number(url.searchParams.get('ts') || url.searchParams.get('timestamp'))
    return {
      sender: sender.trim() || 'SMS',
      body: body.trim(),
      timestamp: Number.isFinite(tsParam) && tsParam > 0 ? tsParam : Date.now(),
      source: 'paste',
    }
  } catch {
    return null
  }
}

export async function initNativeChrome(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    // Light app header (#F4F5F1) requires dark system status bar icons (Style.Light in Capacitor)
    await StatusBar.setStyle({ style: Style.Light })
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#F4F5F1' })
    }
  } catch {
    // Non-fatal on devices without status bar API
  }
}

export async function getAndroidNotificationAccess(): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isNativePlatform()) return false
  try {
    const res = await MandateGuardNative.getNotificationAccessStatus()
    return Boolean(res?.enabled)
  } catch {
    return false
  }
}

export async function openAndroidNotificationSettings(): Promise<boolean> {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isNativePlatform()) return false
  try {
    await MandateGuardNative.openNotificationAccessSettings()
    return true
  } catch {
    return false
  }
}

export async function drainAndroidPendingAlerts(): Promise<RawSmsInput[]> {
  if (Capacitor.getPlatform() !== 'android' || !Capacitor.isNativePlatform()) return []
  try {
    const res = await MandateGuardNative.drainPendingAlerts()
    if (!res || !Array.isArray(res.alerts)) return []
    return res.alerts
      .filter((a) => a && typeof a.body === 'string' && a.body.trim().length > 0)
      .map((a) => ({
        sender: a.sender || 'SMS',
        body: a.body,
        timestamp: Number(a.timestamp) || Date.now(),
        source: 'paste',
      }))
  } catch {
    return []
  }
}

/**
 * Reads clipboard and returns a RawSmsInput ONLY if it looks like a real AutoPay/mandate SMS
 * (never returns OTPs or ordinary text).
 */
export async function checkClipboardForAutoPaySms(): Promise<RawSmsInput | null> {
  let text = ''
  try {
    if (Capacitor.isNativePlatform()) {
      const { value } = await Clipboard.read()
      text = value || ''
    } else if (navigator.clipboard?.readText) {
      text = await navigator.clipboard.readText()
    }
  } catch {
    return null
  }
  const trimmed = text.trim()
  if (trimmed.length < 20 || trimmed.length > 1500) return null
  const preview = parseSmsMessage({ sender: 'CLIPBOARD', body: trimmed, timestamp: Date.now(), source: 'paste' })
  if (
    ['pre_debit', 'mandate_created', 'debit_executed', 'mandate_paused', 'mandate_revoked', 'debit_failed'].includes(
      preview.eventType
    ) &&
    preview.confidence >= 0.6
  ) {
    return { sender: 'SMS', body: trimmed, timestamp: Date.now(), source: 'paste' }
  }
  return null
}

/**
 * Schedules on-device 24-hour pre-debit reminders on BOTH Android & iPhone.
 */
export async function scheduleMandateReminders(mandates: Mandate[]): Promise<{
  supported: boolean
  scheduledCount: number
  message: string
}> {
  const activeWithDates = mandates.filter(
    (m) => (m.status === 'active' || m.status === 'trial') && m.nextDueDate && !m.isEssential
  )

  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification === 'undefined') {
      return {
        supported: false,
        scheduledCount: 0,
        message: 'Install MandateGuard on Android or iPhone for native 24-hour background reminders.',
      }
    }
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') {
      return {
        supported: false,
        scheduledCount: 0,
        message: 'Notification permission denied in browser.',
      }
    }
    return {
      supported: true,
      scheduledCount: activeWithDates.length,
      message: `Browser alerts enabled across ${activeWithDates.length} upcoming mandate(s).`,
    }
  }

  try {
    const perm = await LocalNotifications.requestPermissions()
    if (perm.display !== 'granted') {
      return {
        supported: false,
        scheduledCount: 0,
        message: 'Please allow Notifications in your phone settings to get 24h Pre-Debit alerts.',
      }
    }

    const pending = await LocalNotifications.getPending()
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications })
    }

    const nowMs = Date.now()
    const notifications = activeWithDates
      .map((m, idx) => {
        const [y, mo, d] = (m.nextDueDate || '').split('-').map(Number)
        if (!y || !mo || !d) return null
        const remindAt = new Date(y, mo - 1, d - 1, 9, 0, 0)
        if (remindAt.getTime() <= nowMs + 60_000) {
          const dueDay = new Date(y, mo - 1, d, 9, 0, 0)
          if (dueDay.getTime() < nowMs - 24 * 60 * 60 * 1000) return null
          remindAt.setTime(nowMs + (idx + 1) * 60_000)
        }
        return {
          id: 1000 + idx,
          title: `AutoPay Alert: ${m.merchantName} (₹${m.amount})`,
          body: `Scheduled for ${m.nextDueDate}. Open MandateGuard to review or revoke before debit.`,
          schedule: { at: remindAt },
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications })
    }

    return {
      supported: true,
      scheduledCount: notifications.length,
      message: `Scheduled ${notifications.length} on-device 24h renewal reminder(s).`,
    }
  } catch {
    return {
      supported: false,
      scheduledCount: 0,
      message: 'Could not schedule local notifications on this device.',
    }
  }
}

export async function attachMobileListeners(handlers: {
  onDeepLinkSms: (input: RawSmsInput) => void
  onResume: () => void
  onBackButton: () => boolean // returns true if app handled back navigation internally
}): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) return () => {}

  const urlSub = await CapApp.addListener('appUrlOpen', ({ url }) => {
    const parsed = parseIngestDeepLink(url)
    if (parsed) handlers.onDeepLinkSms(parsed)
  })

  const stateSub = await CapApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive) handlers.onResume()
  })

  const backSub = await CapApp.addListener('backButton', () => {
    const handled = handlers.onBackButton()
    if (!handled) {
      void CapApp.minimizeApp()
    }
  })

  try {
    const launch = await CapApp.getLaunchUrl()
    if (launch?.url) {
      const parsed = parseIngestDeepLink(launch.url)
      if (parsed) handlers.onDeepLinkSms(parsed)
    }
  } catch {
    // Ignore
  }

  return () => {
    void urlSub.remove()
    void stateSub.remove()
    void backSub.remove()
  }
}
