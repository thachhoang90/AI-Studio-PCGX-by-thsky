import { SECTIONS } from '../../../shared/sections'
import type { AppInfo } from '../../../shared/appInfo'
import { useEffect, useMemo } from 'react'
import { aggregate, formatUsd, monthKey } from '../../../shared/cost'
import { useLibrary } from '../store/library'
import { TokenBox } from './TokenBox'
import { useUi } from '../store/ui'

export function Sidebar({ info }: { info: AppInfo | null }): React.JSX.Element {
  const section = useUi((s) => s.section)
  const setSection = useUi((s) => s.setSection)
  const data = useLibrary((s) => s.data)
  const cost = useLibrary((s) => s.cost)
  const refresh = useLibrary((s) => s.refresh)
  const refreshCost = useLibrary((s) => s.refreshCost)

  // Cập nhật chi phí và token mỗi khi đổi mục, mỗi 20 giây và khi quay lại cửa sổ.
  useEffect(() => {
    void refresh()
    void refreshCost()
    const t = setInterval(() => void refreshCost(), 20_000)
    const onFocus = (): void => void refreshCost()
    window.addEventListener('focus', onFocus)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', onFocus)
    }
  }, [section, refresh, refreshCost])

  const month = useMemo(() => {
    if (!cost) return null
    const key = monthKey(Date.now())
    return (
      aggregate(
        cost.entries.filter((e) => monthKey(e.at) === key),
        cost.prices,
        'month'
      )[0] ?? null
    )
  }, [cost])
  const project = data?.projects.find((p) => p.id === data.activeProject)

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
                className={'w-full rounded-lg px-2.5 py-2.5 text-left text-sm ' + (active ? 'bg-accent font-semibold text-white' : 'hover:bg-side-hover')}
              >
                {s.label}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="mt-auto hidden border-t border-side-line px-2.5 pt-3 text-xs text-side-muted md:block">
        <TokenBox />
        {project ? <div className="mb-1 truncate">Dự án đang làm: {project.name}</div> : null}
        <div>
          Chi phí tháng này: {!info || !cost ? 'chưa có' : !month ? '$0' : month.cost === 0 && month.missingPrice ? 'chưa có giá' : formatUsd(month.cost)}
        </div>
        <div className="mt-1">{info ? `${info.platform === 'windows' ? 'Bản Windows' : 'Bản web'} ${info.version}` : 'Đang tải...'}</div>
      </div>
    </nav>
  )
}
