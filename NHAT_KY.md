# Nhật ký làm việc

## 21/12/2026, giai đoạn 0: dựng khung app

Đã làm:

- Tạo khung Electron + React + TypeScript + Vite + Tailwind + Zustand, dùng lại cấu hình của AI Cartoon maker.
- Thanh điều hướng 6 mục (Dự án, Viết kịch bản, Tạo ảnh, Trợ lý code, Thư viện, Cài đặt khóa API), mỗi trang tạm ghi giai đoạn sẽ làm.
- Bản web dựng từ cùng giao diện (`npm run dev:web`, `npm run build:web`), nhớ mục đang mở theo địa chỉ.
- Góc dưới thanh bên ghi đang chạy bản Windows hay bản web và số phiên bản.
- Biểu tượng app mới, cấu hình đóng gói .exe, workflow kiểm tra và phát hành trên GitHub Actions.
- `npm run check` đạt trên máy làm việc của Claude (Linux): kiểm tra kiểu, 3 bài thử tự động, dựng bản Windows và bản web.

Còn lại:

- File cài .exe chỉ dựng được trên máy Windows của GitHub sau khi mã lên kho.
- Bản web chưa đưa lên mạng (giai đoạn 5).

Bài thử của phần khung app:

1. Cài file .exe từ Releases, mở app: thấy thanh điều hướng 6 mục, bấm từng mục đổi trang.
2. Góc dưới thanh bên ghi "Bản Windows 0.1.0".
3. Chạy `npm run dev:web`, mở địa chỉ PowerShell in ra: cùng giao diện, góc dưới ghi "Bản web 0.1.0".

## 21/12/2026, giai đoạn 1 (phần chính): Cài đặt khóa API và chat đăng nhập

Đã làm:

- Cài đặt khóa API: 3 khóa chính thức (OpenAI, Anthropic, Google) và mục Bên trung gian có sẵn KingOfAPI (chọn địa chỉ quốc tế hoặc Việt Nam, kiểu OpenAI hoặc Anthropic); thêm được bên trung gian khác.
- Khóa mã hóa bằng tài khoản Windows, chỉ nằm ở tiến trình chính, giao diện chỉ thấy 4 ký tự cuối. Thử kết nối tải danh sách model (không tốn tiền), ghi nhóm code nếu bên cung cấp có ghi.
- Model cho từng việc (Viết kịch bản, Chuẩn hoá prompt ảnh, Trợ lý code), tự gợi ý claude-sonnet-5-5 khi có; nhãn nhắc khi chọn model qua bên trung gian.
- Công tắc Dùng API ở 3 tab; mặc định Viết kịch bản và Tạo ảnh ở chế độ Đăng nhập, Trợ lý code ở chế độ API; app nhớ lựa chọn.
- Chế độ Đăng nhập: trang chat ChatGPT, Claude, Gemini nhúng trong app (lấy từ AI Cartoon maker), đăng nhập một lần dùng ở cả 3 tab; cột mẫu prompt riêng cho từng tab; Hộp nhận dùng chung.
- Chế độ API ở giai đoạn này: ô Hỏi nhanh để thử model đã chọn (trần khoảng 1.000 token mỗi câu trả lời).
- Bản web: chế độ Đăng nhập mở trang chat ở thẻ mới, có mẫu prompt và Hộp nhận; khóa API trên web làm ở giai đoạn 5.
- Ctrl+1 đến Ctrl+6 chuyển mục.
- `npm run check` đạt: kiểm tra kiểu, 30 bài thử tự động, dựng bản Windows và bản web. Đã mở app thật trên máy làm việc của Claude (Linux, màn hình ảo) để xem các màn hình; máy đó không vào được trang chat của các hãng nên phần đăng nhập cần anh thử trên Windows.

Bài thử: xem mục Bài thử giai đoạn 1 trong docs/HUONG_DAN_CHAY_THU.md.

## Để sau

- Chọn nơi đưa bản web lên mạng (giai đoạn 5).
