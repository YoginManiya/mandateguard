import type { Mandate } from '../types/mandate'
import type { LastLaunchedApp, MyUpiFilterKey } from '../utils/uiState'
import { MyUpiAppLauncher } from './MyUpiAppLauncher'

interface CancelHubViewProps {
  filter: MyUpiFilterKey
  search: string
  lastLaunchedApp: LastLaunchedApp | null
  onFilterChange: (filter: MyUpiFilterKey) => void
  onSearchChange: (search: string) => void
  onAppLaunched: (name: string) => void
  onDismissLastLaunched: () => void
  onImportMandates: (mandates: Mandate[]) => void
  onToast: (msg: string) => void
}

export function CancelHubView(props: CancelHubViewProps) {
  return <MyUpiAppLauncher {...props} />
}
