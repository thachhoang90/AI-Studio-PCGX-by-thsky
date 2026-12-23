import { useState } from 'react'
import { fillTemplate, getTemplate, templatesFor, type WorkspaceId } from '../../../../shared/prompts'
import { copyText, isDesktop } from '../../platform'
import { useWorkspace } from '../../store/workspace'
import { useFontRule } from '../../store/fonts'
import { FontRuleBox } from '../design/FontPanel'

export function PromptPanel({ workspace }: { workspace: WorkspaceId }): React.JSX.Element {
  const templateId = useWorkspace((s) => s.templates[workspace])
  const setTemplate = useWorkspace((s) => s.setTemplate)
  const values = useWorkspace((s) => s.fieldValues[templateId]) ?? {}
  const setField = useWorkspace((s) => s.setField)
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('')
  const fontRule = useFontRule('vi')

  const list = templatesFor(workspace)
  const template = getTemplate(templateId) ?? list[0]
  if (!template) return <aside />
  const base = fillTemplate(template, values)
  // Tab Thiết kế: công tắc font quy định bật thì thêm ràng buộc font vào câu lệnh chép sang trang chat.
  const prompt = workspace === 'thiet-ke' && fontRule ? `${base}\n\n${fontRule}` : base

  const copy = async (): Promise<void> => setCopied((await copyText(prompt)) ? 'ok' : 'fail')

  return (
    <aside aria-label="Mẫu prompt" className="flex w-64 shrink-0 flex-col overflow-y-auto pr-1">
      <h2 className="text-[13px] font-semibold text-ink">Mẫu prompt</h2>
      <div role="radiogroup" aria-label="Chọn mẫu prompt" className="mt-2 flex flex-wrap gap-1.5">
        {list.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={t.id === template.id}
            onClick={() => {
              setTemplate(workspace, t.id)
              setCopied('')
            }}
            className={`rounded-full border px-3 py-1 text-[12px] font-medium ${
              t.id === template.id ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">{template.description}</p>
      <div className="mt-3 space-y-3">
        {template.fields.map((f) => {
          const id = `field-${template.id}-${f.key}`
          const common = {
            id,
            value: values[f.key] ?? '',
            placeholder: f.placeholder,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              setField(template.id, f.key, e.target.value)
              setCopied('')
            },
            className: 'mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-[13px] text-ink placeholder:text-muted/70'
          }
          return (
            <div key={f.key}>
              <label htmlFor={id} className="text-[12px] font-semibold text-muted">
                {f.label}
              </label>
              {f.multiline ? <textarea rows={3} {...common} /> : <input type="text" {...common} />}
            </div>
          )
        })}
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-[12px] font-semibold text-muted">Xem câu lệnh sẽ chép</summary>
        <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-surface-2 p-2.5 text-[11px] leading-relaxed text-ink">{prompt}</pre>
      </details>
      <button
        type="button"
        onClick={() => void copy()}
        className="mt-3 w-full rounded-lg bg-accent px-3 py-2 text-[13px] font-semibold text-on-accent hover:opacity-90"
      >
        Chép vào khay nhớ
      </button>
      <p role="status" className="mt-2 min-h-[2.5em] text-[12px] leading-relaxed text-muted">
        {copied === 'ok' ? `Đã chép. Dán vào khung chat${isDesktop() ? '' : ' ở thẻ bên kia'} bằng Ctrl+V rồi tự bấm gửi.` : null}
        {copied === 'fail' ? 'Chưa chép được. Anh thử bấm lại.' : null}
      </p>
      {workspace === 'thiet-ke' ? <FontRuleBox /> : null}
    </aside>
  )
}
