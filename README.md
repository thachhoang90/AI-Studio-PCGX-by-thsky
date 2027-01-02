# AI Studio PCGX by thsky

AI in one place.

Phần mềm viết kịch bản và tạo ảnh bằng AI. Có bản cài trên Windows (file .exe) và bản chạy trên trình duyệt, dùng chung một mã nguồn. Dùng khóa API chính thức (OpenAI, Anthropic, Google) và khóa nhà cung cấp trung gian dạng tương thích OpenAI hoặc Anthropic (có sẵn mẫu KingOfAPI).

Trạng thái: bản 1.2.8 (tạo ảnh hàng loạt từ kịch bản; bản 1.2.7 bật khóa bản quyền; bản 1.2.6 thêm khóa bản quyền và tài khoản quản trị cấp khóa; bản 1.2.5 kết quả phân tích và thiết kế chia thẻ, tự đổi model dự phòng khi treo; bản 1.2.4 thêm Muse của Meta: chat đăng nhập, khóa Meta Model API, đăng nhập bằng cookie; bản 1.2.3 thêm Vẽ bằng mã cho tab Thiết kế, việc đang chạy không mất khi chuyển thẻ; bản 1.2.2 thêm Viết tiểu thuyết, font quy định cho Thiết kế, khung token theo nền tảng, Grok; bản 1.0.2 thêm phân tích ảnh và tab Thiết kế; bản 1.0.1 thêm thư mục lưu và dọn dung lượng), đủ 5 giai đoạn: chat đăng nhập trong app, viết kịch bản và chuẩn hoá prompt bằng API, tạo ảnh Gemini, Thư viện, Dự án, Chi phí, Trợ lý code, bản web, hướng dẫn trong app.

- Bản cài Windows: mục Releases của kho, file AI-Studio-PCGX-Setup-<phiên bản>.exe.
- Bản web: https://thachhoang90.github.io/AI-Studio-PCGX-by-thsky/ (sau khi bật GitHub Pages, xem docs/HUONG_DAN_CHAY_THU.md). Bản web lưu khóa và dữ liệu trong trình duyệt, khóa mã hóa bằng mật khẩu két.

## Tài liệu

- [KE_HOACH.md](KE_HOACH.md): kế hoạch 5 giai đoạn, bản 4 ngày 21/12/2026, kèm các quyết định đã chốt.
- [NHAT_KY.md](NHAT_KY.md): nhật ký từng phiên làm việc.
- [CLAUDE.md](CLAUDE.md): quy tắc cho các phiên Claude trong kho này.
- [docs/HUONG_DAN_CHAY_THU.md](docs/HUONG_DAN_CHAY_THU.md): cài bằng file .exe, chạy từ mã nguồn, xem bản web.

## Công nghệ

Electron, React, TypeScript, Vite, Tailwind CSS, Zustand, electron-builder (giống AI Cartoon maker).

## Cấu trúc mã

- `src/main`: tiến trình chính của bản Windows (cửa sổ, lưu khóa, gọi API).
- `src/preload`: cầu nối an toàn giữa giao diện và tiến trình chính (`window.api`).
- `src/renderer`: giao diện React, dùng cho cả bản Windows và bản web. Chỗ khác nhau giữa hai bản nằm ở `src/renderer/src/platform.ts`.
- `src/shared`: mã dùng chung, có bài thử vitest.
- `vite.web.config.ts`: dựng bản web vào thư mục `dist-web`.
