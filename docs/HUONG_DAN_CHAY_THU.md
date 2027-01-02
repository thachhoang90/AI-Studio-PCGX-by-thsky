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

PowerShell in ra một địa chỉ dạng http://localhost:5173. Mở địa chỉ đó bằng Chrome hoặc Edge.

## Bản web trên mạng (GitHub Pages)

Bật một lần: trên trang kho GitHub, vào Settings, Pages, mục Build and deployment, ô Source chọn GitHub Actions. Sau đó vào Actions, chọn "Dua ban web len GitHub Pages", bấm Run workflow (hoặc chờ lần đẩy mã kế tiếp). Chạy xong, bản web ở địa chỉ:

https://thachhoang90.github.io/AI-Studio-PCGX-by-thsky/

Kho công khai nên ai cũng mở được trang, nhưng khóa và dữ liệu của anh chỉ nằm trong trình duyệt của anh, khóa mã hóa bằng mật khẩu két. Chỉ nhập khóa trên máy và trình duyệt của anh.

## Các lệnh khác

| Lệnh | Dùng khi |
|---|---|
| `npm run dev` | Chạy thử bản Windows, sửa mã thì cửa sổ tự cập nhật |
| `npm run dev:web` | Chạy thử bản web trên máy |
| `npm run check` | Kiểm tra kiểu, chạy bài thử tự động, dựng cả hai bản, báo lỗi nếu có |
| `npm run dist` | Tự dựng file cài .exe trên máy anh, file nằm trong thư mục dist |

## Bài thử giai đoạn 1

1. Mở app, vào Cài đặt. Ở thẻ KingOfAPI, dán khóa, bấm Lưu và thử: dòng chữ xanh ghi "Kết nối được. Có ... model".
2. Dán một khóa sai (ví dụ thêm vài chữ vào cuối), bấm Lưu và thử: dòng chữ đỏ báo khóa không đúng. Dán lại khóa đúng.
3. Kéo xuống mục Model cho từng việc: cả 3 việc đã có model gợi ý (claude-sonnet-5-5 nếu KingOfAPI có).
4. Vào Viết kịch bản: công tắc Dùng API đang tắt, giữa màn hình là trang chat Claude. Đăng nhập Claude một lần.
5. Vào Tạo ảnh: trang chat Gemini. Đăng nhập Google. Bấm chữ ChatGPT hoặc Claude trên thanh khung chat để đổi hãng; đã đăng nhập ở tab này thì tab khác cũng dùng được.
6. Ở cột trái, chọn mẫu Chuẩn hoá prompt ảnh, gõ một câu mô tả, bấm Chép vào khay nhớ, dán vào khung chat bằng Ctrl+V rồi bấm gửi.
7. Bấm Sao chép ở câu trả lời trong khung chat, rồi bấm Dán vào Hộp nhận ở cột phải: thẻ mới hiện ra với nhãn Prompt ảnh hoặc Văn bản.
8. Bật công tắc Dùng API: khung chat biến mất, hiện ô Hỏi nhanh. Gõ một câu, bấm Gửi: câu trả lời hiện ra kèm tên model và số giây. Mỗi lần gửi tốn một ít tiền ví KingOfAPI.
9. Mở Trợ lý code: công tắc Dùng API đang bật sẵn. Tắt app, mở lại: mỗi tab vẫn giữ chế độ anh chọn lần trước, Hộp nhận vẫn còn.
10. Bấm Ctrl+1 đến Ctrl+6 để chuyển nhanh giữa 6 mục, kể cả khi con trỏ đang trong khung chat.

## Bài thử giai đoạn 2

Cần khóa KingOfAPI đã lưu và bấm Thử kết nối ở Cài đặt (xem bài thử giai đoạn 1).

1. Vào Viết kịch bản, bật công tắc Dùng API. Điền chủ đề, bấm Viết kịch bản: chữ hiện dần trong khung bên phải, có nút Dừng.
2. Khi xong, gõ vào ô dưới cùng một yêu cầu sửa (ví dụ "rút còn 45 giây, mở đầu bằng một câu hỏi"), bấm Sửa: hiện Bản 2. Bấm Bản 1 để xem lại bản cũ.
3. Sửa vài chữ thẳng trong khung: app tạo bản "Anh tự sửa". Tắt app, mở lại: kịch bản và các bản vẫn còn.
4. Bấm Xuất .docx, chọn nơi lưu, mở file bằng Word: tiêu đề, các cảnh và chữ đậm hiện đúng.
5. Ở ô Model trên cùng, chọn gpt-6.1-sol, viết lại cùng chủ đề để so với claude-sonnet-5-5. Thích model nào thì bấm Đặt làm mặc định.
6. Bấm Dừng giữa lúc đang viết: phần đã viết được giữ thành một bản.
7. Vào Tạo ảnh, bật Dùng API. Gõ "cô gái đạp xe qua phố cổ Hà Nội buổi sáng mùa thu", chọn Điện ảnh, bấm Chuẩn hoá: hiện prompt tiếng Anh, bản dịch, 10 ô từng phần và 2 phương án khác.
8. Sửa một ô (ví dụ Ánh sáng), bấm Ghép lại prompt từ các ô: prompt tiếng Anh đổi theo. Bấm Chép, dán sang Gemini hoặc công cụ ảnh khác để so với prompt anh tự viết.
9. Kéo một ảnh vào ô Ảnh mẫu, gõ điều muốn đổi, bấm Chuẩn hoá: AI mô tả ảnh thành prompt. Model DeepSeek bản 1017 không đọc được ảnh; nếu báo lỗi, chọn model Claude hoặc GPT.

## Bài thử giai đoạn 3

Cần khóa Google (Gemini) từ https://aistudio.google.com/apikey, lưu ở Cài đặt, thẻ Google (Gemini), bấm Lưu và thử.

1. Vào Dự án, tạo dự án "Thử giai đoạn 3": dự án hiện nhãn Đang làm, thanh bên trái ghi tên dự án.
2. Vào Tạo ảnh, bật Dùng API. Chuẩn hoá một mô tả, bấm Tạo ảnh từ prompt này, chọn 2 ảnh, khổ 16:9, bấm Tạo 2 ảnh: sau 10 đến 60 giây hiện 2 ảnh.
3. Ở một ảnh, bấm Lưu về máy, Chép ảnh (dán thử vào Paint hay Zalo), Mở thư mục. Bấm vào ảnh để xem lớn, Esc để đóng.
4. Bấm Biến thể ở một ảnh: app tạo ảnh mới giữ nhân vật và phong cách của ảnh đó.
5. Kéo một ảnh nhân vật của anh vào ô Ảnh tham chiếu, gõ prompt đặt nhân vật vào bối cảnh mới, tạo ảnh.
6. Vào Thư viện: thấy ảnh, kịch bản, prompt vừa làm, tất cả thuộc dự án "Thử giai đoạn 3". Lọc Ảnh, lọc theo dự án, gõ tìm "giu am" (không dấu) xem có ra kịch bản có chữ "giữ ấm".
7. Chọn vài mục bằng ô vuông góc ảnh, chuyển sang "Bỏ khỏi dự án"; mở một kịch bản, bấm Xuất .docx.
8. Mở Thư viện, mục Chi phí: thấy các lượt vừa gọi. Ở dòng model Gemini ảnh, nhập giá theo trang giá của Google, bấm ra ngoài ô: cột chi phí tính lại. Thanh bên trái hiện chi phí tháng này.
9. Tắt app, mở lại: Thư viện, dự án và sổ chi phí vẫn còn.

## Bài thử giai đoạn 4

Cần khóa KingOfAPI (hoặc khóa OpenAI, Anthropic chính thức) đã lưu ở Cài đặt, và đã chọn model cho việc Viết code.

1. Vào Trợ lý code (Ctrl+5). Màn hình mở sẵn ở chế độ API. Bấm Dự án mới, gõ "làm trang đăng ký tham dự hội thảo", Enter.
2. AI hỏi lại 1 đến 3 câu, mỗi câu có nút chọn. Bấm chọn (nhiều câu thì chọn hết rồi bấm Gửi trả lời). AI viết kế hoạch: bấm Làm đi.
3. Chờ AI viết file: dòng trạng thái ghi đang viết file nào. Xong thì khung Xem trước hiện trang, bấm thử các nút, ô trong trang.
4. Gõ 3 lần sửa liên tiếp, ví dụ "đổi màu nền sang xanh nhạt", "thêm ô số điện thoại", "thêm nút in danh sách". Mỗi lần xem thẻ Thay đổi.
5. Bấm Hoàn tác một lần: trang về như trước lần sửa cuối.
6. Bấm Tải .zip, mở file zip, mở index.html bằng trình duyệt. Bấm Mở thư mục để thấy file trên máy.
7. Đổi model ở ô Model (ví dụ gpt-6.1-sol), làm lại cùng việc trong một dự án mới để so sánh.
8. Tắt app, mở lại: dự án, trò chuyện và file vẫn còn. Thư viện, thẻ Dự án code có dự án vừa làm.

## Bài thử giai đoạn 5

Bản web:

1. Mở bản web bằng Chrome hoặc Edge. Vào Cài đặt, đặt mật khẩu két (ít nhất 8 ký tự), nhập khóa KingOfAPI, bấm Lưu và thử.
2. Nếu Thử kết nối báo trình duyệt không gửi được (CORS): làm theo mục Hướng dẫn, phần Bản web, để dựng địa chỉ chuyển tiếp từ file docs/cloudflare-worker.js, dán vào ô Địa chỉ chuyển tiếp ở cuối trang Cài đặt, thử lại. Khóa Google (Gemini) gọi thẳng được.
3. Tải lại trang: đầu trang hiện dòng Khóa API đang khóa. Bấm Mở két, nhập mật khẩu.
4. Làm một việc trọn vẹn: viết kịch bản rồi Xuất .docx; chuẩn hoá prompt; tạo 2 ảnh rồi Lưu về máy; Trợ lý code làm một trang nhỏ rồi Tải .zip.
5. Mở bản web trên điện thoại: các tab dùng được, chế độ Đăng nhập mở trang chat ở thẻ mới.

App Windows 1.0.0:

1. Cài bản mới đè lên bản cũ; khóa, Thư viện, dự án code vẫn còn.
2. Mở mục Hướng dẫn (Ctrl+9), đọc qua; bấm Ctrl+1 đến Ctrl+9 chuyển mục, kể cả khi con trỏ đang trong khung chat đăng nhập.

## Bài thử bản 1.0.1

1. Vào Cài đặt, bấm Thư mục lưu ở đầu trang. Ở dòng Thư viện bấm Đổi thư mục, chọn một thư mục trống (ví dụ D:\AI Studio). Bấm Chuyển dữ liệu cũ sang đây. Vào Thư viện: ảnh, kịch bản vẫn đủ. Bấm Mở ở dòng Thư viện để thấy file trên ổ mới.
2. Làm tương tự với Dự án code; mở Trợ lý code, các dự án vẫn còn.
3. Đổi thư mục File xuất sang Desktop, rồi xuất một kịch bản .docx: hộp thoại Lưu mở sẵn ở Desktop.
4. Bấm Dung lượng và dọn dẹp, bấm Ước tính dung lượng. Xem số liệu từng nhóm; các nhóm an toàn đã được chọn sẵn. Bấm Xóa mục đã chọn, đọc hộp xác nhận, bấm OK: dòng dưới báo dung lượng đã giải phóng; Thư viện và đăng nhập ChatGPT, Claude, Gemini vẫn còn.

## Bài thử bản 1.0.2

Cần khóa có model đọc được ảnh: GPT qua KingOfAPI, hoặc khóa Google (Gemini). Vào Cài đặt, Model cho từng việc, chọn model cho Phân tích ảnh, thiết kế.

1. Tab Tạo ảnh, bật Dùng API, thẻ Phân tích ảnh. Kéo một ảnh vào, bấm Phân tích. Xem mô tả, bảng màu, chữ trong ảnh, prompt. Bấm Tạo ảnh từ prompt này (giữ ô Kèm ảnh gốc), tạo 2 ảnh, so với ảnh gốc.
2. Đổi sang model kia (GPT hoặc Gemini) ở ô Model, phân tích lại cùng ảnh để so.
3. Tab Thiết kế (Ctrl+4), thẻ Theo mẫu có sẵn: đưa một poster hay ảnh bìa anh thích, bấm Phân tích. Ở Bước 2 ghi chủ đề và chữ mới (mỗi dòng một khối), bấm Viết prompt tái hiện, rồi Tạo ảnh. Kiểm chữ tiếng Việt trong ảnh có đúng dấu không.
4. Thẻ Gợi ý ý tưởng: chọn Ảnh bìa YouTube, gõ chủ đề, bấm Gợi ý ý tưởng. Bấm Tạo ảnh ở một ý tưởng.
5. Chế độ Đăng nhập (tắt Dùng API) ở tab Tạo ảnh: chọn mẫu Phân tích ảnh để tái hiện, Chép vào khay nhớ, dán vào khung chat Gemini, tự đính ảnh, gửi. Chép câu trả lời, bấm Dán vào Hộp nhận, rồi bấm Xem dạng phân tích.
6. Vào Thư viện, lọc Prompt: có kết quả phân tích, prompt tái hiện và các ý tưởng.

## Bài thử bản 1.2.2

Viết tiểu thuyết (cần khóa KingOfAPI; vào Cài đặt, Model cho từng việc, chọn model cho Viết tiểu thuyết, nên là Claude):

1. Mục Viết tiểu thuyết (Ctrl+3). Gõ tên truyện ở cột trái, bấm Tạo. Ở Kinh thư, gõ ý tưởng vài câu, bấm Dựng kinh thư; sửa các ô nếu cần.
2. Bấm Dàn ý, chọn 5 chương, bấm Lập dàn ý. Sửa dàn ý chương 1 nếu muốn.
3. Mở Chương 1, bấm Viết chương; đợi xong, app tự ghi nhớ (chấm xanh lá cạnh tên chương). Viết tiếp chương 2, 3. Đọc đoạn đầu chương 3 có nối liền cuối chương 2 không.
4. Mở Sổ mạch truyện và Nhân vật: xem sự thật, tuyến truyện, mốc thời gian, tình trạng nhân vật đã được cập nhật.
5. Ở chương 3, bấm Soát liền mạch; thử Sửa bằng AI một yêu cầu nhỏ, rồi Hoàn tác.
6. Bấm Xuất .docx, mở file trong Word.
7. Chế độ Đăng nhập: tắt Dùng API, chọn mẫu Viết một chương; hoặc ở chế độ API mở một chương, mở Dùng với chat đăng nhập, bấm Chép gói bối cảnh viết chương, dán vào Claude.

Font quy định:

8. Tab Thiết kế (Ctrl+5), thẻ Font chữ quy định, bấm Tải font lên, chọn vài file font có chữ Việt (ví dụ bộ SVN, UTM). Xem trước, sửa tên, chọn chỗ dùng (tiêu đề, nội dung).
9. Bật công tắc Chỉ sử dụng các bộ font chữ quy định. Thẻ Gợi ý ý tưởng: tạo ý tưởng, xem ô Kiểu chữ chỉ nêu các font đã tải. Tạo ảnh, xem chữ trong ảnh gần với font đó tới đâu.
10. Tắt công tắc, gợi ý lại: AI chọn font tự do.

Khung token và Grok:

11. Sau vài lần gọi API, xem khung Token đã dùng ở góc dưới thanh bên trái; bấm Tất cả để xem từ trước tới nay.
12. Tab Viết kịch bản, chế độ Đăng nhập, bấm thẻ Grok, đăng nhập tài khoản SuperGrok của anh.
13. Có khóa Grok thì dán ở Cài đặt, thẻ xAI (Grok), bấm Lưu và thử; không có thì để trống.

## Bài thử bản 1.2.3

Cần khóa KingOfAPI. Vào Cài đặt, Model cho từng việc, chọn model cho Vẽ bằng mã (SVG), nên là Claude Sonnet.

1. Tab Tạo ảnh, Phân tích ảnh: đưa ảnh, bấm Phân tích, rồi bấm ngay sang thẻ Chuẩn hoá prompt và mục Thư viện. Quay lại Phân tích ảnh: vẫn thấy nút Dừng đang đếm ký tự, sau đó ra kết quả; ảnh đã đưa vẫn còn.
2. Làm tương tự với Viết kịch bản (bấm Viết rồi chuyển mục) và Trợ lý code (gửi yêu cầu rồi chuyển mục).
3. Tab Thiết kế (Ctrl+5), thẻ Vẽ bằng mã: điền chủ đề, chữ (mỗi dòng một khối), màu, chọn khổ 4:5, bấm Vẽ thiết kế. Xem ảnh, kiểm dấu tiếng Việt.
4. Gõ yêu cầu sửa (ví dụ: chữ tiêu đề to hơn, nền xanh đậm), bấm Sửa; chuyển qua lại Bản 1, Bản 2.
5. Tải PNG, Tải SVG, Lưu vào Thư viện; mở Thư viện xem ảnh.
6. Thẻ Font chữ quy định: tải vài font Việt, bật công tắc; quay lại Vẽ bằng mã, vẽ lại: chữ trong ảnh phải đúng các font đó.
7. Thẻ Theo mẫu có sẵn: phân tích một poster, ghi chữ mới, bấm Vẽ bằng mã. Thẻ Gợi ý ý tưởng: bấm Vẽ bằng mã ở một ý tưởng.

## Bài thử bản 1.2.4

1. Tab Viết kịch bản, chế độ Đăng nhập: thanh khung chat có 5 hãng, bấm Muse. Đăng nhập tài khoản Meta (Facebook hoặc Instagram) ngay trong khung.
2. Nếu bước 1 không đăng nhập được: mở muse.ai bằng Chrome hoặc Edge, đăng nhập, cài tiện ích Cookie-Editor, bấm Export dạng JSON. Trong app bấm nút Cookie trên thanh khung chat, chọn hãng Muse, dán, bấm Nạp cookie cho Muse. Quay lại khung chat Muse, xem đã vào được chưa.
3. Cài đặt, Đăng nhập bằng cookie, bấm Xóa cookie của Muse: khung Muse phải đăng xuất.
4. Có khóa Meta Model API (dev.meta.ai) thì dán ở thẻ Meta (Muse), bấm Lưu và thử, xem danh sách model; chọn muse-spark cho một việc rồi thử viết kịch bản.

## Bài thử bản 1.2.5

1. Gỡ bản cũ nếu thanh bên trái vẫn ghi Bản Windows 1.2.2, rồi cài bản 1.2.5.
2. Tab Tạo ảnh, Phân tích ảnh: phân tích một ảnh. Kết quả có khối Prompt để tạo lại (Tiếng Anh, Bản dịch tiếng Việt, Từng phần) và khối Phân tích chi tiết (Mô tả, Bảng màu, Chữ trong ảnh, Bố cục, Kiểu chữ, Nên tránh). Bấm từng thẻ, bấm Chép, bấm một ô màu.
3. Tab Thiết kế, Theo mẫu có sẵn: đưa poster, bấm Phân tích, chuyển ngay sang Gợi ý ý tưởng và mục Viết kịch bản, quay lại: thẻ tiến độ vẫn chạy hoặc đã ra kết quả.
4. Chọn Treo quá 45 giây, chọn model hay treo (ví dụ gpt-6.3-astra), bấm Phân tích: thẻ tiến độ đếm giây; quá 45 giây không có chữ thì app tự chuyển sang model dự phòng và ghi rõ dưới kết quả.
5. Bước 2 Viết prompt tái hiện và thẻ Gợi ý ý tưởng: kết quả cũng ở dạng khối có thẻ.

## Bài thử bản 1.2.6

1. Cài bản 1.2.6. App chưa bắt nhập khóa vì chưa có khóa công khai của tài khoản quản trị.
2. Cài đặt, mục Quản trị khóa: đặt mật khẩu quản trị (ít nhất 8 ký tự, ghi lại ở chỗ an toàn), bấm tạo. Bấm Sao lưu file quản trị, cất file ra ổ khác.
3. Bấm Chép khóa công khai, gửi chuỗi đó cho Claude để dựng bản 1.2.7 có bật khóa. Khóa công khai không phải bí mật. Không gửi mật khẩu hay file quản trị.
4. Ở Cấp khóa mới: ghi tên người dùng, chọn hạn nếu cần, bấm Tạo khóa, bấm Chép khóa để gửi họ. Thử Thu hồi và Bỏ thu hồi.
5. Mục Bản quyền: dán một khóa vừa cấp, bấm Kích hoạt. Ở bản 1.2.6 app báo chưa kiểm được vì chưa có khóa công khai; từ bản 1.2.7 khóa sẽ được nhận.

## Bài thử bản 1.2.7

1. Trước khi cài, ở bản 1.2.6, vào Cài đặt, Quản trị khóa, tự cấp cho mình một khóa và chép ra chỗ an toàn.
2. Cài bản 1.2.7: app hiện màn hình nhập khóa. Dán khóa vừa cấp, bấm Kích hoạt, app mở bình thường.
3. Nếu quên bước 1: ở màn hình nhập khóa bấm Tôi là quản trị, cần cấp khóa, đăng nhập bằng mật khẩu quản trị, cấp khóa rồi dán vào ô phía trên.
4. Thử một khóa sai (bỏ vài ký tự): app báo khóa sai dạng.

## Bài thử bản 1.2.8

Cần khóa Google có bật thanh toán (khóa gói miễn phí sẽ báo hết hạn mức) và khóa KingOfAPI.

1. Viết một kịch bản ngắn ở mục Viết kịch bản (chế độ API) để kịch bản vào Thư viện.
2. Tab Tạo ảnh, thẻ Hàng loạt từ kịch bản: chọn kịch bản, bấm Lấy cảnh. Xem số cảnh app đọc được.
3. Ghi phong cách chung và nhân vật (ví dụ: Lan, 25 tuổi, tóc ngắn đen, áo vàng). Bấm AI viết prompt, xem và sửa vài cảnh.
4. Thư viện, thẻ Chi phí: nhập giá mỗi ảnh cho model Gemini anh dùng (xem giá trên trang của Google), quay lại xem dòng Ước tính có số tiền.
5. Chọn dự án, bấm Tạo N ảnh. Giữa chừng bấm Dừng, rồi Chạy tiếp. Chuyển sang mục khác rồi quay lại: việc vẫn chạy.
6. Mở Thư viện, lọc theo dự án: ảnh các cảnh nằm trong dự án đã chọn. Bấm Tải ảnh (.zip).
7. Nếu khóa Google báo hết hạn mức: app dừng và ghi cách xử lý; ảnh đã tạo vẫn còn.
