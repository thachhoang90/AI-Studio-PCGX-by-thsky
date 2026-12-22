import { useRef, useState } from 'react'
import type { AskImage } from '../../../shared/ai'
import { imageToAsk } from '../lib/image'

export interface PickedImage {
  image: AskImage
  preview: string
}

/** Ô nhận ảnh: kéo thả, dán Ctrl+V khi con trỏ ở trong ô, hoặc chọn file. */
export function ImageDrop({ value, onChange, hint }: { value: PickedImage | null; onChange: (v: PickedImage | null) => void; hint: string }): React.JSX.Element {
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const pick = async (file: Blob | null | undefined): Promise<void> => {
    if (!file) return
    try {
      onChange(await imageToAsk(file, 1536))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không đọc được ảnh.')
    }
  }
  return (
    <div
      tabIndex={0}
      onPaste={(e) => {
        const file = [...e.clipboardData.items].find((i) => i.type.startsWith('image/'))?.getAsFile()
        if (file) {
          e.preventDefault()
          void pick(file)
        }
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        void pick(e.dataTransfer.files[0])
      }}
      className="rounded-lg border border-dashed border-line p-3 text-center text-[12px] text-muted outline-none focus:border-accent"
    >
      {value ? (
        <div className="flex items-center gap-3 text-left">
          <img src={value.preview} alt="Ảnh đã chọn" className="h-24 w-24 rounded-md border border-line object-cover" />
          <div className="flex flex-col gap-1.5">
            <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-accent hover:underline">
              Đổi ảnh
            </button>
            <button type="button" onClick={() => onChange(null)} className="font-semibold text-muted hover:text-danger">
              Bỏ ảnh
            </button>
          </div>
        </div>
      ) : (
        <p>
          {hint} Kéo ảnh vào đây, bấm vào ô rồi dán Ctrl+V, hoặc{' '}
          <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-accent hover:underline">
            chọn ảnh
          </button>
          .
        </p>
      )}
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          void pick(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {error ? <p className="mt-1 text-danger">{error}</p> : null}
    </div>
  )
}

/** Ảnh nhỏ để giữ trong danh sách (data URL JPEG, cạnh dài khoảng 200 điểm ảnh). */
export async function makeThumb(preview: string): Promise<string> {
  try {
    const img = new Image()
    img.src = preview
    await img.decode()
    const scale = Math.min(1, 200 / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.width * scale))
    c.height = Math.max(1, Math.round(img.height * scale))
    c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.7)
  } catch {
    return ''
  }
}
