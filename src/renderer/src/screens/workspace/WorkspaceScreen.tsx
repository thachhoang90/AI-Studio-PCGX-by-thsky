import type { Section } from '../../../../shared/sections'
import type { WorkspaceId } from '../../../../shared/prompts'
import { codeApi, hasApi } from '../../platform'
import { CodeScreen } from '../code/CodeScreen'
import { DesignScreen } from '../design/DesignScreen'
import { useWorkspace } from '../../store/workspace'
import { PromptToolScreen } from '../prompt/PromptToolScreen'
import { ScriptApiScreen } from '../script/ScriptApiScreen'
import { NovelScreen } from '../novel/NovelScreen'
import { ApiView } from './ApiView'
import { InboxPanel } from './InboxPanel'
import { LoginView } from './LoginView'
import { PromptPanel } from './PromptPanel'

/** Công tắc Dùng API: tắt là chat bằng tài khoản đăng nhập, bật là dùng khóa API. */
function ApiSwitch({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  const mode = useWorkspace((s) => s.modes[workspace])
  const setMode = useWorkspace((s) => s.setMode)
  const on = mode === 'api'
  return (
    <div className="flex items-center gap-2">
      <span className="text-[12px] text-muted">{on ? 'Chế độ API' : 'Chế độ Đăng nhập'}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Dùng API"
        onClick={() => setMode(workspace, on ? 'login' : 'api')}
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pr-3 pl-1 text-[12px] font-semibold hover:border-accent"
      >
        <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? 'bg-accent' : 'bg-line'}`}>
          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
        </span>
        Dùng API
      </button>
    </div>
  )
}

export function WorkspaceScreen({ section, workspace }: { section: Section; workspace: WorkspaceId }): React.JSX.Element {
  const mode = useWorkspace((s) => s.modes[workspace])
  const showSidebars = useWorkspace((s) => s.showSidebars)
  const toggleSidebars = useWorkspace((s) => s.toggleSidebars)

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 px-4 py-3">
      <header className="flex shrink-0 flex-wrap items-center gap-3">
        <h1 className="text-[17px] font-bold">{section.label}</h1>
        <div className="ml-auto flex items-center gap-3">
          {mode === 'login' ? (
            <button
              type="button"
              onClick={toggleSidebars}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-ink hover:border-accent"
            >
              {showSidebars ? 'Ẩn bảng bên' : 'Hiện bảng bên'}
            </button>
          ) : null}
          <ApiSwitch workspace={workspace} />
        </div>
      </header>
      {mode === 'login' ? (
        <div className="flex min-h-0 flex-1 gap-3">
          {showSidebars ? <PromptPanel workspace={workspace} /> : null}
          <LoginView workspace={workspace} />
          {showSidebars ? <InboxPanel workspace={workspace} /> : null}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1">
          {hasApi() && workspace === 'kich-ban' ? (
            <ScriptApiScreen />
          ) : hasApi() && workspace === 'tieu-thuyet' ? (
            <NovelScreen />
          ) : hasApi() && workspace === 'tao-anh' ? (
            <PromptToolScreen />
          ) : hasApi() && workspace === 'thiet-ke' ? (
            <DesignScreen />
          ) : workspace === 'code' && codeApi() ? (
            <CodeScreen />
          ) : (
            <ApiView workspace={workspace} />
          )}
        </div>
      )}
    </div>
  )
}
