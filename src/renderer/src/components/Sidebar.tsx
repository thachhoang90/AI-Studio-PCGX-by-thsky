import { SECTIONS } from '../../../shared/sections'
import type { AppInfo } from '../../../shared/appInfo'
import { useUi } from '../store/ui'

export function Sidebar({ info }: { info: AppInfo | null }): React.JSX.Element {
  const section = useUi((s) => s.section)
  const setSection = useUi((s) => s.setSection)

  return (
    <nav aria-label="Điều hướng chính" className="flex w-full flex-col gap-1 bg-side px-4 py-6 text-side-ink md:h-full md:w-60 md:shrink-0">
      <div className="px-2.5 pb-4 text-base font-bold">AI Studio PCGX</div>
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {SECTIONS.map((s) => {
          const active = s.id === section
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => setSection(s.id)}
                aria-current={active ? 'page' : undefined}
                className={
                  'w-full rounded-lg px-2.5 py-2.5 text-left text-sm ' +
                  (active ? 'bg-accent font-semibold text-white' : 'hover:bg-side-hover')
                }
              >
                {s.label}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-auto hidden border-t border-side-line px-2.5 pt-3 text-xs text-side-muted md:block">
        <div>Chi phí tháng này: chưa có</div>
        <div className="mt-1">
          {info ? `${info.platform === 'windows' ? 'Bản Windows' : 'Bản web'} ${info.version}` : 'Đang tải...'}
        </div>
      </div>
    </nav>
  )
}
