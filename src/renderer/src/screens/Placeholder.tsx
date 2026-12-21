import type { Section } from '../../../shared/sections'

/** Trang tạm cho các mục chưa làm. Mỗi giai đoạn sau thay bằng màn hình thật. */
export function Placeholder({ section }: { section: Section }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{section.label}</h1>
      <div className="rounded-xl border border-line bg-surface p-6">
        <p className="text-ink">{section.summary}</p>
        <p className="mt-2 text-sm text-muted">Phần này làm ở giai đoạn {section.phase} của kế hoạch.</p>
      </div>
    </section>
  )
}
