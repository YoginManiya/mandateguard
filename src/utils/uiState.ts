import type { AppView } from '../types/mandate'

export type SubsFilterTab = 'all' | 'upcoming' | 'trials' | 'issues' | 'paused' | 'stopped'
export type SubsMode = 'list' | 'calendar'
export type MyUpiFilterKey = 'myupi' | 'direct' | 'sihub' | 'stores'
export type SettingsSection = 'general' | 'dispute' | 'data'

export interface LastLaunchedApp {
  name: string
  at: number
}

export interface PersistedUiState {
  view: AppView
  selectedMandateId: string | null
  showAddModal: boolean
  showSettings: boolean
  settingsSection: SettingsSection
  disputeMandateId: string | null
  subsTab: SubsFilterTab
  subsSearch: string
  subsMode: SubsMode
  myUpiFilter: MyUpiFilterKey
  myUpiSearch: string
  lastLaunchedApp: LastLaunchedApp | null
  scannerSender: string
  scannerText: string
  scrollY: number
}

const UI_STATE_KEY = 'mandateguard_ui_state_v1'
const COLD_SPLASH_KEY = 'mg_splash_seen_v1'

export const DEFAULT_UI_STATE: PersistedUiState = {
  view: 'overview',
  selectedMandateId: null,
  showAddModal: false,
  showSettings: false,
  settingsSection: 'general',
  disputeMandateId: null,
  subsTab: 'all',
  subsSearch: '',
  subsMode: 'list',
  myUpiFilter: 'myupi',
  myUpiSearch: '',
  lastLaunchedApp: null,
  scannerSender: 'AD-HDFCBK',
  scannerText: '',
  scrollY: 0,
}

const VALID_VIEWS: AppView[] = ['overview', 'mandates', 'calendar', 'scanner', 'cancel-hub']
const VALID_SUBS_TABS: SubsFilterTab[] = ['all', 'upcoming', 'trials', 'issues', 'paused', 'stopped']
const VALID_MYUPI_FILTERS: MyUpiFilterKey[] = ['myupi', 'direct', 'sihub', 'stores']
const VALID_SETTINGS_SECTIONS: SettingsSection[] = ['general', 'dispute', 'data']

export function loadUiState(): PersistedUiState {
  try {
    const raw = localStorage.getItem(UI_STATE_KEY)
    if (!raw) return DEFAULT_UI_STATE
    const parsed = JSON.parse(raw) as Partial<PersistedUiState>
    if (!parsed || typeof parsed !== 'object') return DEFAULT_UI_STATE

    const rawView = parsed.view
    const view: AppView = VALID_VIEWS.includes(rawView as AppView) ? (rawView as AppView) : 'overview'
    const normalizedView: AppView = view === 'calendar' ? 'mandates' : view
    const subsMode: SubsMode =
      view === 'calendar' || parsed.subsMode === 'calendar' ? 'calendar' : 'list'

    const subsTab: SubsFilterTab = VALID_SUBS_TABS.includes(parsed.subsTab as SubsFilterTab)
      ? (parsed.subsTab as SubsFilterTab)
      : 'all'

    const myUpiFilter: MyUpiFilterKey = VALID_MYUPI_FILTERS.includes(parsed.myUpiFilter as MyUpiFilterKey)
      ? (parsed.myUpiFilter as MyUpiFilterKey)
      : 'myupi'

    const settingsSection: SettingsSection = VALID_SETTINGS_SECTIONS.includes(
      parsed.settingsSection as SettingsSection
    )
      ? (parsed.settingsSection as SettingsSection)
      : 'general'

    // Expire return-from-app prompt after 6 hours so it never feels stale
    const rawLaunch = parsed.lastLaunchedApp
    const lastLaunchedApp =
      rawLaunch &&
      typeof rawLaunch.name === 'string' &&
      typeof rawLaunch.at === 'number' &&
      Date.now() - rawLaunch.at < 6 * 60 * 60 * 1000
        ? { name: rawLaunch.name, at: rawLaunch.at }
        : null

    return {
      view: normalizedView,
      selectedMandateId: typeof parsed.selectedMandateId === 'string' ? parsed.selectedMandateId : null,
      showAddModal: Boolean(parsed.showAddModal),
      showSettings: Boolean(parsed.showSettings),
      settingsSection,
      disputeMandateId: typeof parsed.disputeMandateId === 'string' ? parsed.disputeMandateId : null,
      subsTab,
      subsSearch: typeof parsed.subsSearch === 'string' ? parsed.subsSearch : '',
      subsMode,
      myUpiFilter,
      myUpiSearch: typeof parsed.myUpiSearch === 'string' ? parsed.myUpiSearch : '',
      lastLaunchedApp,
      scannerSender: typeof parsed.scannerSender === 'string' ? parsed.scannerSender : 'AD-HDFCBK',
      scannerText: typeof parsed.scannerText === 'string' ? parsed.scannerText : '',
      scrollY: typeof parsed.scrollY === 'number' && Number.isFinite(parsed.scrollY) ? Math.max(0, parsed.scrollY) : 0,
    }
  } catch {
    return DEFAULT_UI_STATE
  }
}

export function saveUiState(state: PersistedUiState): void {
  try {
    localStorage.setItem(UI_STATE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota issues
  }
}

export function clearUiState(): void {
  try {
    localStorage.removeItem(UI_STATE_KEY)
  } catch {
    // Ignore
  }
}

/**
 * Returns true only once per cold app start (per WebView/browser session).
 * Resuming from background (e.g., returning from BHIM/PhonePe) will skip the splash.
 */
export function claimColdStartSplash(): boolean {
  try {
    if (sessionStorage.getItem(COLD_SPLASH_KEY) === '1') {
      return false
    }
    sessionStorage.setItem(COLD_SPLASH_KEY, '1')
    return true
  } catch {
    return false
  }
}
