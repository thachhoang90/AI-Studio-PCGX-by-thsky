// Địa chỉ chuyển tiếp cho AI Studio PCGX bản web (không bắt buộc).
// Dùng khi bên trung gian (ví dụ KingOfAPI) không cho trình duyệt gọi thẳng từ trang web (lỗi CORS).
// Cách dựng: tạo Worker miễn phí ở dash.cloudflare.com, dán toàn bộ file này, sửa hai dòng ORIGIN và ALLOW nếu cần, bấm Deploy,
// rồi dán địa chỉ https://....workers.dev vào Cài đặt khóa API, mục Địa chỉ chuyển tiếp của bản web.
// Worker không lưu khóa; khóa đi qua Worker của chính anh tới bên trung gian.

const ORIGIN = 'https://thachhoang90.github.io' // trang bản web được phép dùng Worker này
const ALLOW = ['kingofapi.store', 'api.kingofapi.store'] // chỉ chuyển tới các máy chủ này

const CORS = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-api-key, anthropic-version, anthropic-dangerous-direct-browser-access',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin'
}

export default {
  async fetch(request) {
    if (request.headers.get('Origin') !== ORIGIN) return new Response('Không được phép', { status: 403 })
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })
    const url = new URL(request.url)
    const raw = (url.pathname.slice(1) + url.search).replace(/^https:\/(?!\/)/, 'https://')
    let target
    try {
      target = new URL(raw)
    } catch {
      return new Response('Địa chỉ không hợp lệ', { status: 400, headers: CORS })
    }
    if (target.protocol !== 'https:' || !ALLOW.includes(target.hostname)) return new Response('Máy chủ không nằm trong danh sách', { status: 403, headers: CORS })
    const headers = new Headers()
    for (const h of ['authorization', 'content-type', 'x-api-key', 'anthropic-version']) {
      const v = request.headers.get(h)
      if (v) headers.set(h, v)
    }
    const res = await fetch(target.toString(), { method: request.method, headers, body: request.method === 'GET' ? undefined : request.body })
    const out = new Headers(res.headers)
    for (const [k, v] of Object.entries(CORS)) out.set(k, v)
    return new Response(res.body, { status: res.status, headers: out })
  }
}
