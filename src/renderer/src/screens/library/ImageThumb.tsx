import { useEffect, useRef, useState } from 'react'

const cache = new Map<string, string>()

/** Ảnh nhỏ lấy từ Thư viện trên máy. */
export function ImageThumb({ id, alt, className }: { id: string; alt: string; className?: string }): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(cache.get(id) ?? null)
  useEffect(() => {
    if (cache.has(id) || !window.api) return
    let alive = true
    void window.api.library.thumb(id).then((url) => {
      if (!url) return
      cache.set(id, url)
      if (alive) setSrc(url)
    })
    return () => {
      alive = false
    }
  }, [id])
  return src ? (
    <img src={src} alt={alt} className={className} loading="lazy" />
  ) : (
    <div className={`${className ?? ''} grid place-items-center bg-surface-2 text-[11px] text-muted`}>Đang tải ảnh</div>
  )
}

/** Xem ảnh gốc phóng to, bấm ra ngoài hoặc Esc để đóng. */
export function ImageViewer({ id, onClose }: { id: string; onClose: () => void }): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    void window.api?.library.image(id).then(setSrc)
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id])
  return (
    <div role="dialog" aria-label="Xem ảnh" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-6" onClick={onClose}>
      {src ? <img src={src} alt="Ảnh phóng to" className="max-h-full max-w-full rounded-lg object-contain" /> : <p className="text-white">Đang mở ảnh...</p>}
    </div>
  )
}
