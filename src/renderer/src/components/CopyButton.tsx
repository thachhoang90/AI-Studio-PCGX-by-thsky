import { useState } from 'react'
import { copyText } from '../platform'

export function CopyButton({ text, children = 'Chép' }: { text: string; children?: React.ReactNode }): React.JSX.Element {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={() =>
        void copyText(text).then((ok) => {
          setDone(ok)
          setTimeout(() => setDone(false), 1500)
        })
      }
      className="rounded-lg border border-line px-3 py-1 text-[12px] font-semibold hover:border-accent"
    >
      {done ? 'Đã chép' : children}
    </button>
  )
}

/** Ô màu kèm mã hex. */
export function Palette({ colors }: { colors: string[] }): React.JSX.Element | null {
  if (!colors.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {colors.map((c) => (
        <span key={c} className="flex items-center gap-1.5 rounded-full border border-line bg-surface py-0.5 pr-2 pl-0.5 text-[11px] font-mono">
          <span className="h-4 w-4 rounded-full border border-line" style={{ background: c }} />
          {c.toUpperCase()}
        </span>
      ))}
    </div>
  )
}
