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

## 21/12/2026, giai đoạn 2: viết bằng API

Đã làm:

- Câu trả lời hiện dần cho cả 3 kiểu API (OpenAI, Anthropic, Gemini), có nút Dừng; bên nào không gửi hiện dần thì app đọc cả câu trả lời một lần. Gửi kèm ảnh và nhiều lượt trò chuyện.
- Tab Viết kịch bản, chế độ API: điền loại video, chủ đề, độ dài, người xem, giọng văn, ghi chú; bấm Viết kịch bản, chữ hiện dần. Kịch bản theo khuôn cảnh (Hình, Lời, Chữ trên màn hình), cuối có gợi ý tiêu đề và chữ ảnh bìa.
- Sửa qua trò chuyện: gõ yêu cầu bằng lời thường, model trả về bản đầy đủ đã sửa. Mỗi lần sửa là một bản mới (Bản 1, Bản 2...), bấm để quay lại. Anh sửa thẳng trong khung thì app tự lưu thành bản "Anh tự sửa".
- Chọn model ngay trên màn hình để so sánh (ví dụ claude-sonnet-5-5 và gpt-6.1-sol), có nút Đặt làm mặc định.
- Xuất kịch bản ra .docx (tiêu đề, cảnh, gạch đầu dòng, chữ đậm) và .md; chép; đưa vào Hộp nhận. Giữ 30 kịch bản gần nhất trên máy.
- Tab Tạo ảnh, chế độ API: công cụ chuẩn hoá prompt. Mô tả ngắn tiếng Việt, chọn phong cách, khổ ảnh, model ảnh sẽ dùng (Gemini, GPT Image, Midjourney); có thể gửi kèm ảnh mẫu (kéo thả, dán Ctrl+V hoặc chọn file). Kết quả: prompt tiếng Anh sửa được, bản dịch, 10 ô từng phần (Chủ thể, Ánh sáng, Góc máy...), nút Ghép lại prompt từ các ô, hai phương án khác. Giữ 20 kết quả gần nhất.
- Trần token theo việc để ví KingOfAPI không bị giữ nhiều tiền: kịch bản 8.000, chuẩn hoá prompt 3.000.
- Sửa lỗi: tải lại giao diện thì trang chat nhúng không còn đè lên màn hình khác.
- `npm run check` đạt: 50 bài thử tự động. Đã chạy app thật với một máy chủ API giả trên máy làm việc của Claude: chữ hiện dần, sửa qua trò chuyện, chuẩn hoá prompt đều chạy đúng. Chưa thử với KingOfAPI thật vì máy làm việc không vào được trang đó.

Bài thử: xem mục Bài thử giai đoạn 2 trong docs/HUONG_DAN_CHAY_THU.md.

## 21/12/2026, giai đoạn 3: tạo ảnh và Thư viện

Đã làm:

- Tạo ảnh bằng Gemini (cần khóa Google chính thức; KingOfAPI không có model ảnh) ở tab Tạo ảnh, chế độ API, mục Tạo ảnh. Chọn model ảnh, 1 đến 4 ảnh, khổ 16:9, 9:16, 1:1, 4:5, tối đa 3 ảnh tham chiếu (kéo thả, Ctrl+V, chọn file). Nút Tạo ảnh từ prompt này đưa prompt vừa chuẩn hoá sang.
- Mỗi ảnh: Lưu về máy, Chép ảnh, Biến thể (dùng chính ảnh đó làm tham chiếu), Mở thư mục, xem lớn. Model không nhận ô khổ ảnh thì app tự gửi lại không kèm ô đó.
- Thư viện tự lưu kịch bản (bản đang chọn), prompt đã chuẩn hoá, ảnh đã tạo và nội dung Hộp nhận. Lọc theo loại, dự án, tìm chữ không cần gõ dấu; xem chi tiết, đổi tên, chép, xuất .docx, .md, .txt, xóa, chọn nhiều mục để chuyển dự án hay xóa. Ảnh nằm trong thư mục dữ liệu của app trên máy.
- Dự án: tạo, đổi tên, xóa (mục bên trong vẫn giữ), đặt một dự án là đang làm để mọi thứ làm sau đó tự gom vào. Thanh bên trái ghi dự án đang làm.
- Sổ chi phí: mỗi lần gọi API ghi số token vào, ra và số ảnh. Thư viện, mục Chi phí có thẻ tổng tháng này, bảng theo model kèm ô nhập giá, theo ngày, theo tháng và 20 lượt gần nhất. Giá KingOfAPI tự đọc từ danh sách model nếu có (ghi "tự đọc, anh kiểm lại"); giá Gemini anh tự nhập. Thanh bên trái hiện chi phí tháng này.
- `npm run check` đạt: 64 bài thử tự động. Đã chạy app thật với máy chủ giả cho cả KingOfAPI và Gemini: viết kịch bản, chuẩn hoá prompt, tạo 2 ảnh, Thư viện, Dự án, Chi phí đều chạy đúng. Chưa thử với khóa Google thật.

Bài thử: xem mục Bài thử giai đoạn 3 trong docs/HUONG_DAN_CHAY_THU.md.

## 21/12/2026, giai đoạn 4: Trợ lý code

Đã làm:

- Tab Trợ lý code, chế độ API: ô trò chuyện. Anh nói thứ muốn làm bằng lời thường; AI hỏi lại khi thiếu thông tin, mỗi câu hỏi có nút chọn sẵn; đủ thông tin thì viết kế hoạch ngắn với nút Làm đi và Sửa kế hoạch; anh bấm Làm đi thì AI tự viết file.
- Mỗi dự án code là một thư mục trong Documents\AI Studio PCGX\Code. App chỉ ghi file chữ (html, css, js, json, md, txt, svg, csv, py, gs, xml) trong thư mục dự án, chặn tên file đi ra ngoài thư mục và lối tắt. Không chạy lệnh nào trên máy.
- Bên phải: Xem trước (trang chạy trong khung cách ly, không đọc được dữ liệu của app), File (xem nội dung từng file), Thay đổi (lần sửa gần nhất, dòng thêm xanh, dòng bỏ đỏ). Trang báo lỗi thì app hiện dòng vàng kèm nút Nhờ AI sửa lỗi.
- Hoàn tác từng lần sửa (giữ 20 lần gần nhất), Tải .zip, Mở thư mục. Câu trả lời bị cắt vì quá dài thì file dở không được ghi, có nút Làm tiếp. File có chuỗi giống khóa API thì app cảnh báo.
- Lịch sử trò chuyện lưu theo từng dự án; lần sau mở lại vẫn còn. Lượt gửi chỉ kèm 12 lượt gần nhất và nội dung file hiện tại để đỡ tốn token. Trần câu trả lời của Trợ lý code nâng lên 16.000 token.
- Thư viện có thêm thẻ Dự án code. Chế độ Đăng nhập: code dán từ trang chat vào Hộp nhận có nút Đưa vào dự án code.
- `npm run check` đạt: 79 bài thử tự động. Đã chạy app thật với máy chủ giả: hỏi lại, kế hoạch, Làm đi, ghi 3 file, xem trước, bắt lỗi trang, Nhờ AI sửa lỗi, Thay đổi, Hoàn tác đều chạy đúng. Chưa thử với KingOfAPI thật.

Bài thử: xem mục Bài thử giai đoạn 4 trong docs/HUONG_DAN_CHAY_THU.md.

## 21/12/2026, giai đoạn 5: bản web và hoàn thiện

Đã làm:

- Bản web dùng đủ chế độ API như app Windows: viết kịch bản, chuẩn hoá prompt, tạo ảnh Gemini, Trợ lý code, Thư viện, Dự án, Chi phí. Dữ liệu lưu trong IndexedDB của trình duyệt, không đồng bộ với app Windows.
- Két khóa của bản web: khóa API mã hóa bằng mật khẩu anh đặt (PBKDF2 310.000 vòng và AES-GCM của trình duyệt). Mật khẩu không lưu; mỗi lần mở trang nhập lại; khóa đã giải mã chỉ nằm trong bộ nhớ của thẻ. Có nút Khóa lại ngay và Quên mật khẩu (xóa két). Két đang khóa thì đầu trang có dòng nhắc Mở két.
- Gọi API từ trình duyệt: OpenAI, Anthropic (kèm dòng cho phép gọi từ trình duyệt), Google gọi thẳng. Bên trung gian không cho gọi từ trang web thì đặt Địa chỉ chuyển tiếp; mẫu Worker Cloudflare ở docs/cloudflare-worker.js, chỉ chuyển tới máy chủ KingOfAPI và chỉ nhận lời gọi từ trang bản web.
- Bản web: chính sách bảo mật của trang chỉ mở thêm kết nối https cho lời gọi API; mã chạy vẫn chỉ từ chính trang.
- Quy trình GitHub Actions mới "Dua ban web len GitHub Pages": mỗi lần đẩy lên main thì dựng và đưa bản web lên Pages. Pages chưa bật thì chỉ nhắc, không báo lỗi.
- Mục Hướng dẫn mới trong app (Ctrl+7): bắt đầu trong 3 bước, các tab, giữ khóa an toàn, bản web, phím tắt, xử lý lỗi.
- Sửa nhỏ: chi phí tháng hiện cả trên bản web; nút Mở thư mục ẩn trên bản web.
- `npm run check` đạt: 80 bài thử tự động. Đã chạy bản web thật trong trình duyệt với máy chủ giả: đặt mật khẩu két, lưu khóa (kiểm tra kho trình duyệt không chứa khóa dạng chữ thường), tải lại trang thì két khóa, mở két, viết kịch bản, tạo 2 ảnh, Trợ lý code có xem trước, Thư viện, Chi phí đều chạy đúng.

Bài thử: xem mục Bài thử giai đoạn 5 trong docs/HUONG_DAN_CHAY_THU.md.

## 22/12/2026, bản 1.0.1: thư mục lưu và dọn dung lượng

Theo yêu cầu của Mr. Thach trước khi cài:

- Cài đặt (đổi tên từ Cài đặt khóa API) có mục Thư mục lưu: chọn thư mục cho Thư viện (ảnh, kịch bản, prompt, Hộp nhận, danh sách dự án), Dự án code, và nơi hộp thoại Lưu mở sẵn khi xuất file. Đổi thư mục thì app hỏi: chuyển dữ liệu cũ sang, hoặc bắt đầu trống và giữ dữ liệu cũ tại chỗ; thư mục mới đã có dữ liệu của app thì dùng luôn dữ liệu đó. Chọn thư mục đang có file khác thì app tạo thư mục con riêng. Chuyển thì chép đủ rồi mới xóa ở chỗ cũ.
- Khóa API, sổ chi phí và thiết lập ở lại thư mục dữ liệu của app (khóa mã hóa gắn với tài khoản Windows). File cấu hình thư mục: vi-tri-luu.json trong thư mục đó.
- Mục Dung lượng và dọn dẹp: bấm Ước tính dung lượng để xem dung lượng Thư viện, dự án code, dữ liệu chung của app, và các nhóm có thể xóa: bộ đệm của app, bộ đệm trang chat đăng nhập (không mất đăng nhập), tệp tạm còn sót, ảnh thừa (không mục nào trong Thư viện dùng), được chọn sẵn; dữ liệu đăng nhập trang chat (xóa là đăng xuất), lịch sử Hoàn tác của dự án code, ảnh chưa thuộc dự án nào, không chọn sẵn và ghi cảnh báo đỏ. Bấm Xóa mục đã chọn có hộp xác nhận liệt kê từng nhóm.
- Bản web: phần dọn dẹp hiện dung lượng trang đang dùng trên hạn mức của trình duyệt, ảnh thừa, lịch sử Hoàn tác, ảnh chưa thuộc dự án.
- `npm run check` đạt: 86 bài thử tự động. Đã chạy app thật: quét thấy đúng tệp tạm và ảnh thừa cài sẵn, xóa xong hai thứ đó mất, ảnh trong Thư viện còn nguyên. Hộp thoại chọn thư mục của Windows không chạy được trên máy làm việc của Claude; phần chép và chuyển dữ liệu đã thử bằng bài thử tự động.

## 22/12/2026, bản 1.0.2: phân tích ảnh và tab Thiết kế

Theo yêu cầu của Mr. Thach:

- Phân tích ảnh (tab Tạo ảnh, thẻ mới Phân tích ảnh): đưa ảnh vào (kéo thả, Ctrl+V, chọn file), chọn model ảnh sẽ dùng và khổ, bấm Phân tích. AI trả về mô tả chi tiết tiếng Việt, prompt tiếng Anh để tạo lại (sửa được), bản dịch, bảng màu mã hex, chữ có trong ảnh, bố cục, kiểu chữ, negative prompt và từng phần của prompt. Bấm Tạo ảnh từ prompt này, có thể kèm ảnh gốc làm tham chiếu. Giữ 20 lần phân tích gần nhất (ảnh nhỏ để nhận ra).
- Việc mới trong Cài đặt, Model cho từng việc: Phân tích ảnh, thiết kế. Cần model đọc được ảnh; app gợi ý GPT (gpt-6.1-sol) hoặc Gemini.
- Tab mới Thiết kế (Ctrl+4), mở sẵn ở chế độ API: thẻ Theo mẫu có sẵn (bước 1 phân tích mẫu; bước 2 ghi chủ đề, chữ mới, màu, chọn Giống mẫu nhất có thể hoặc Lấy cảm hứng, AI viết prompt tái hiện kèm 2 phương án), thẻ Gợi ý ý tưởng (8 loại thiết kế, chủ đề, chữ, phong cách, màu, người xem, số ý tưởng; mỗi ý tưởng có bố cục, màu, kiểu chữ, prompt), thẻ Tạo ảnh (Gemini, ảnh mẫu tự đưa vào làm tham chiếu).
- Chế độ Đăng nhập: mẫu lệnh Phân tích ảnh để tái hiện (tab Tạo ảnh), Phân tích mẫu thiết kế, Tái hiện mẫu với nội dung mới, Gợi ý ý tưởng thiết kế (tab Thiết kế). App không tự gửi ảnh vào trang chat và không tự đọc câu trả lời: anh đính ảnh, chép câu trả lời về Hộp nhận; câu trả lời phân tích đúng khuôn có nút Xem dạng phân tích.
- Thư viện tự lưu kết quả phân tích, prompt tái hiện và từng ý tưởng (loại Prompt).
- Thứ tự mục đổi: Thiết kế là Ctrl+4, Trợ lý code Ctrl+5, Thư viện Ctrl+6, Cài đặt Ctrl+7, Hướng dẫn Ctrl+8.
- `npm run check` đạt: 89 bài thử tự động. Đã chạy app thật với máy chủ giả: phân tích ảnh, tạo ảnh kèm ảnh gốc, phân tích mẫu, viết prompt tái hiện, gợi ý 2 ý tưởng, tạo 2 ảnh từ ý tưởng, Thư viện lưu đủ.

## Để sau

