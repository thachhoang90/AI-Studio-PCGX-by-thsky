# Quy tắc cho Claude trong kho AI Studio PCGX by thsky

## Giao tiếp

- Trả lời bằng tiếng Việt có dấu, gọi chủ dự án là Mr. Thach. Giữ tiếng Anh cho thuật ngữ kỹ thuật, tên biến, tên hàm.
- Mr. Thach không chuyên lập trình. Mỗi bước anh phải tự làm trên máy thì ghi rõ lệnh, nơi gõ lệnh và kết quả đúng trông thế nào.
- Không chắc thì ghi [CẦN KIỂM CHỨNG], không đoán rồi viết như thật.

## Cách chạy một phiên

1. Câu mở phiên thường là "Làm giai đoạn N theo KE_HOACH.md".
2. Đọc KE_HOACH.md và NHAT_KY.md trước khi viết mã.
3. Chỉ làm đúng giai đoạn được giao. Ý tưởng ngoài phạm vi ghi vào mục "Để sau" trong NHAT_KY.md.
4. Trước khi đẩy mã: `npm run check` phải đạt (kiểm tra kiểu, bài thử vitest, dựng bản Windows và bản web).
5. Cuối phiên: ghi NHAT_KY.md (ngày, giai đoạn, đã làm gì, còn gì, bài thử), rồi commit và đẩy lên GitHub.

## Kỹ thuật

- Một giao diện (src/renderer) chạy ở hai nơi. Mọi chỗ khác nhau giữa bản Windows và bản web đi qua src/renderer/src/platform.ts; màn hình không tự kiểm tra window.api.
- Bản Windows: cửa sổ chạy với contextIsolation, sandbox, không nodeIntegration; giao diện chỉ gọi tiến trình chính qua window.api trong src/preload. Giữ chính sách bảo mật (CSP) trong src/renderer/index.html; thêm địa chỉ API vào connect-src chỉ khi cần.
- Mỗi tab làm việc có chế độ Đăng nhập (khung chat nhúng lấy từ AI Cartoon maker, không chèn mã, không tự đọc hay gửi qua phiên đăng nhập) và chế độ API (công tắc Dùng API).
- Bản Windows gọi API từ tiến trình chính (khóa không sang giao diện). Bản web theo cách A trong KE_HOACH.md: khóa trong trình duyệt có mật khẩu mở khóa, máy chủ chuyển tiếp nhỏ không lưu khóa.
- Trợ lý code (giai đoạn 4): AI chỉ đọc ghi trong thư mục dự án, chạy lệnh luôn hỏi trước (khi làm phần để sau); xem trước HTML chỉ trong khung cách ly (iframe sandbox, không allow-same-origin), app không tự chạy Python, PowerShell hay lệnh hệ thống.
- Mỗi nhà cung cấp là một bộ chuyển đổi riêng (OpenAI-compatible, Anthropic-compatible, Google Gemini). Không viết tên model cứng trong màn hình; lấy từ danh sách model của nhà cung cấp.
- KingOfAPI: dạng OpenAI https://kingofapi.store/v1, dạng Anthropic https://kingofapi.store, đường Việt Nam api.kingofapi.store. Chỉ có model chữ, không có model tạo ảnh (kiểm tra 21/12/2026). Tạo ảnh dùng Google Gemini.
- AI trả về JSON theo khuôn cố định thì luôn kiểm tra hợp lệ trước khi dùng.

## Phát hành file cài

- Cấu hình ở electron-builder.yml, biểu tượng ở build/. `npm run dist` dựng file cài vào dist (chỉ chạy được trên Windows).
- Phát hành: tăng "version" trong package.json, ghi NHAT_KY.md, commit, đẩy lên main. Workflow phat-hanh.yml dựng .exe và tự tạo bản phát hành v<version> trên Releases nếu chưa có.

## Những điều không làm

- Không commit khóa API, mật khẩu, token, file .env hay dữ liệu cá nhân. Khóa API bản Windows chỉ lưu trên máy, mã hóa bằng Electron safeStorage.
- Không gửi dữ liệu cá nhân, tài liệu nội bộ hay nội dung chưa công bố qua nhà cung cấp trung gian; app phải có nhãn nhắc ở chỗ chọn model trung gian.
- Kho này công khai: không đưa khóa API, token, mật khẩu, địa chỉ email hay dữ liệu cá nhân vào mã, commit, file cấu hình hay workflow.
- Không đổi tên phần mềm, không đổi stack khi chưa hỏi Mr. Thach.
