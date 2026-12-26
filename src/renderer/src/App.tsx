import { useEffect, useState } from 'react'
import { SECTIONS } from '../../shared/sections'
import { isWorkspaceId } from '../../shared/prompts'
import type { AppInfo } from '../../shared/appInfo'
import { Sidebar } from './components/Sidebar'
import { Placeholder } from './screens/Placeholder'
import { LibraryScreen } from './screens/library/LibraryScreen'
import { ProjectsScreen } from './screens/library/ProjectsScreen'
import { useLibrarySync } from './lib/librarySync'
import { SettingsScreen } from './screens/settings/SettingsScreen'
import { WorkspaceScreen } from './screens/workspace/WorkspaceScreen'
import { HelpScreen } from './screens/HelpScreen'
import { WebLockBanner } from './components/WebLockBanner'
import { LicenseGate } from './components/LicenseGate'
import { getAppInfo } from './platform'
import { useUi } from './store/ui'

export default function App(): React.JSX.Element {
  const section = useUi((s) => s.section)
  const setSection = useUi((s) => s.setSection)
  const [info, setInfo] = useState<AppInfo | null>(null)
  useLibrarySync()

  useEffect(() => {
    void getAppInfo().then(setInfo)
  }, [])

  // Ctrl+1..9 chuyển mục, theo thứ tự trên thanh bên trái.
  useEffect(() => {
    const go = (key: string): void => {
      const target = SECTIONS[Number(key) - 1]
      if (target) setSection(target.id)
    }
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && /^[1-9]$/.test(e.key)) {
        e.preventDefault()
        go(e.key)
      }
    }
    window.addEventListener('keydown', onKey)
    const off = window.api?.onShortcut(go)
    return () => {
      window.removeEventListener('keydown', onKey)
      off?.()
    }
  }, [setSection])

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0]!
  const workspace = isWorkspaceId(current.id) ? current.id : null

  return (
    <LicenseGate>
      <div className="flex h-screen flex-col overflow-hidden bg-canvas font-sans text-sm text-ink md:flex-row">
        <Sidebar info={info} />
        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
          <WebLockBanner />
          {workspace ? (
            <WorkspaceScreen key={workspace} section={current} workspace={workspace} />
          ) : current.id === 'cai-dat' ? (
            <SettingsScreen />
          ) : current.id === 'thu-vien' ? (
            <LibraryScreen />
          ) : current.id === 'du-an' ? (
            <ProjectsScreen />
          ) : current.id === 'huong-dan' ? (
            <HelpScreen />
          ) : (
            <div className="p-6">
              <Placeholder section={current} />
            </div>
          )}
        </main>
      </div>
    </LicenseGate>
  )
}
