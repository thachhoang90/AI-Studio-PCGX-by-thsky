# Chạy thử phần mềm trên máy Windows

Làm sau mỗi lần Claude báo đã xong một giai đoạn. Máy cần có Node.js và Git (đã cài từ khi làm AI Cartoon maker).

## Cách 1: cài bằng file .exe (không cần Node.js)

1. Mở https://github.com/thachhoang90/AI-Studio-PCGX-by-thsky/releases.
2. Ở bản mới nhất, mục Assets, tải file AI-Studio-PCGX-Setup-....exe.
3. Bấm đúp file. Windows hiện bảng "Windows protected your PC" vì file chưa được ký số: bấm More info, rồi Run anyway.
4. Để thư mục cài mặc định, bấm Install. Xong thì mở app bằng biểu tượng AI Studio PCGX trên màn hình nền.
5. Có bản mới thì tải file cài mới và cài đè, dữ liệu vẫn còn.

## Cách 2: chạy từ mã nguồn

Lần đầu, mở PowerShell và gõ lần lượt:

```powershell
cd C:\DuAn
git clone https://github.com/thachhoang90/AI-Studio-PCGX-by-thsky.git ai-studio-pcgx
cd ai-studio-pcgx
npm install
npm run dev
```

Các lần sau:

```powershell
cd C:\DuAn\ai-studio-pcgx
git pull
npm install
npm run dev
```

`npm run dev` mở cửa sổ phần mềm. Tắt bằng cách đóng cửa sổ hoặc bấm Ctrl+C trong PowerShell.

## Xem bản web trên máy

```powershell
npm run dev:web
```

PowerShell in ra một địa chỉ dạng http://localhost:5173. Mở địa chỉ đó bằng Chrome hoặc Edge. Bản web đưa lên mạng làm ở giai đoạn 5.

## Các lệnh khác

| Lệnh | Dùng khi |
|---|---|
| `npm run dev` | Chạy thử bản Windows, sửa mã thì cửa sổ tự cập nhật |
| `npm run dev:web` | Chạy thử bản web trên máy |
| `npm run check` | Kiểm tra kiểu, chạy bài thử tự động, dựng cả hai bản, báo lỗi nếu có |
| `npm run dist` | Tự dựng file cài .exe trên máy anh, file nằm trong thư mục dist |

## Bài thử giai đoạn 1

1. Mở app, vào Cài đặt khóa API. Ở thẻ KingOfAPI, dán khóa, bấm Lưu và thử: dòng chữ xanh ghi "Kết nối được. Có ... model".
2. Dán một khóa sai (ví dụ thêm vài chữ vào cuối), bấm Lưu và thử: dòng chữ đỏ báo khóa không đúng. Dán lại khóa đúng.
3. Kéo xuống mục Model cho từng việc: cả 3 việc đã có model gợi ý (claude-sonnet-5-5 nếu KingOfAPI có).
4. Vào Viết kịch bản: công tắc Dùng API đang tắt, giữa màn hình là trang chat Claude. Đăng nhập Claude một lần.
5. Vào Tạo ảnh: trang chat Gemini. Đăng nhập Google. Bấm chữ ChatGPT hoặc Claude trên thanh khung chat để đổi hãng; đã đăng nhập ở tab này thì tab khác cũng dùng được.
6. Ở cột trái, chọn mẫu Chuẩn hoá prompt ảnh, gõ một câu mô tả, bấm Chép vào khay nhớ, dán vào khung chat bằng Ctrl+V rồi bấm gửi.
7. Bấm Sao chép ở câu trả lời trong khung chat, rồi bấm Dán vào Hộp nhận ở cột phải: thẻ mới hiện ra với nhãn Prompt ảnh hoặc Văn bản.
8. Bật công tắc Dùng API: khung chat biến mất, hiện ô Hỏi nhanh. Gõ một câu, bấm Gửi: câu trả lời hiện ra kèm tên model và số giây. Mỗi lần gửi tốn một ít tiền ví KingOfAPI.
9. Mở Trợ lý code: công tắc Dùng API đang bật sẵn. Tắt app, mở lại: mỗi tab vẫn giữ chế độ anh chọn lần trước, Hộp nhận vẫn còn.
10. Bấm Ctrl+1 đến Ctrl+6 để chuyển nhanh giữa 6 mục, kể cả khi con trỏ đang trong khung chat.
