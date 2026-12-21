// Kho dữ liệu của bản web: IndexedDB của trình duyệt, một bảng khóa và giá trị.
// Dữ liệu chỉ nằm trong trình duyệt này trên máy này; xóa dữ liệu trang web là mất.

const DB_NAME = 'ai-studio-pcgx'
const STORE = 'kv'

let opening: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  if (!opening) {
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE)
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error ?? new Error('Trình duyệt không mở được kho dữ liệu.'))
    })
  }
  return opening
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const tx = d.transaction(STORE, mode)
        const req = fn(tx.objectStore(STORE))
        tx.oncomplete = () => resolve(req.result as T)
        tx.onerror = () => reject(tx.error ?? new Error('Lỗi kho dữ liệu của trình duyệt.'))
        tx.onabort = () => reject(tx.error ?? new Error('Trình duyệt hết chỗ lưu hoặc từ chối ghi.'))
      })
  )
}

export function idbGet<T>(key: string): Promise<T | undefined> {
  return run<T | undefined>('readonly', (s) => s.get(key))
}

export function idbSet(key: string, value: unknown): Promise<void> {
  return run<unknown>('readwrite', (s) => s.put(value, key)).then(() => undefined)
}

export function idbDel(key: string): Promise<void> {
  return run<unknown>('readwrite', (s) => s.delete(key)).then(() => undefined)
}

/** Các khóa bắt đầu bằng prefix. */
export function idbKeys(prefix: string): Promise<string[]> {
  return run<IDBValidKey[]>('readonly', (s) => s.getAllKeys(IDBKeyRange.bound(prefix, `${prefix}\uffff`))).then((keys) => keys.map(String))
}
