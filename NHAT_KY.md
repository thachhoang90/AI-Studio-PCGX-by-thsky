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

## 23/12/2026, bản 1.2.2: font quy định, Viết tiểu thuyết, khung token, Grok

Theo yêu cầu của Mr. Thach (số phiên bản theo anh ghi):

- Tab Thiết kế, thẻ mới Font chữ quy định: tải file TTF, OTF, WOFF, WOFF2 (nút hoặc kéo thả), app đọc tên font trong file (WOFF2 lấy theo tên file), xem trước bằng câu tiếng Việt có dấu, đổi tên, kiểu chữ (không chân, có chân, viết tay, trang trí, đơn cách) và chỗ dùng (mọi chỗ, tiêu đề, nội dung, điểm nhấn). Công tắc Chỉ sử dụng các bộ font chữ quy định ở đầu tab Thiết kế: bật thì phân tích mẫu, prompt tái hiện, gợi ý ý tưởng, tạo ảnh và mẫu lệnh ở chế độ Đăng nhập chỉ nêu các font đã tải lên, ghi rõ font của từng khối chữ; tắt thì tự do như cũ. Font lưu trong thư mục dữ liệu của app (bản web: trong trình duyệt). AI tạo ảnh không nạp được file font, chỉ vẽ theo tên và mô tả kiểu chữ.
- Mục mới Viết tiểu thuyết (Ctrl+3), mở sẵn ở chế độ API, việc mới Viết tiểu thuyết trong Cài đặt (gợi ý Claude Opus, Sonnet; trần 16 000 token mỗi lần). Mỗi truyện có Kinh thư (AI dựng từ ý tưởng, giữ ô anh đã viết), Nhân vật (kèm tình trạng hiện tại), Dàn ý (AI lập tiếp từng đợt, sửa, đổi thứ tự), Sổ mạch truyện (sự thật đã xác lập, tuyến truyện mở hay khép, mốc thời gian) và các chương.
- Cách giữ liền mạch: mỗi lần viết chương, app gửi kinh thư, nhân vật kèm tình trạng, sổ mạch truyện, tóm tắt 3 chương gần nhất, một dòng cho các chương xa hơn, nguyên văn đoạn cuối chương liền trước, dàn ý chương này và hướng của chương sau; vượt trần 70 000 ký tự thì bớt phần nhớ xa trước. Viết xong, app tự Ghi nhớ mạch truyện (tóm tắt chương, cập nhật nhân vật, sự thật, tuyến truyện, mốc thời gian). Chạm trần độ dài thì tự viết tiếp tối đa 2 lần. Có Viết tiếp, Sửa bằng AI (Hoàn tác được), Soát liền mạch, xuất cả truyện .docx hoặc .md. Mỗi truyện một file trong thư mục Thư viện/tieu-thuyet, chuyển cùng khi đổi thư mục Thư viện.
- Chế độ Đăng nhập của tab: 3 mẫu lệnh (Dựng kinh thư, Lập dàn ý chương, Viết một chương); trong chương có Chép gói bối cảnh viết chương, Chép lệnh ghi nhớ và Dán kết quả ghi nhớ; Hộp nhận có nút Đưa vào chương đang mở.
- Khung Token đã dùng ở thanh bên trái: token qua khóa API theo nền tảng (GPT, Claude, Gemini, Grok, DeepSeek, GLM, Qwen, khác), có thanh màu, chọn Tháng hoặc Tất cả, cập nhật ngay sau mỗi lần gọi.
- Grok: chat đăng nhập Grok (grok.com) cạnh ChatGPT, Claude, Gemini; thẻ khóa API xAI (Grok) trong Cài đặt để trống sẵn; Grok Imagine thêm vào danh sách model ảnh mà prompt viết cho.
- Thứ tự mục đổi: Viết tiểu thuyết Ctrl+3, Tạo ảnh Ctrl+4, Thiết kế Ctrl+5, Trợ lý code Ctrl+6, Thư viện Ctrl+7, Cài đặt Ctrl+8, Hướng dẫn Ctrl+9.
- `npm run check` đạt: 98 bài thử tự động. Đã chạy app thật với máy chủ giả: dựng kinh thư, lập dàn ý 3 chương, viết 3 chương (chương 2 chạm trần, app tự viết tiếp), ghi nhớ, soát liền mạch, sửa và hoàn tác; tải 2 font thật, xem trước, bật công tắc thì yêu cầu gợi ý ý tưởng và mẫu lệnh Đăng nhập có ràng buộc font; thẻ Grok và thẻ xAI hiện đúng; khung token hiện Claude và GPT. Bản web: lưu font, lưu và xóa truyện trong trình duyệt chạy đúng.

## 24/12/2026, bản 1.2.3: Vẽ bằng mã, sửa lỗi mất việc khi chuyển thẻ

Theo yêu cầu của Mr. Thach:

- Tab Thiết kế, thẻ mới Vẽ bằng mã: model chữ (KingOfAPI hoặc khóa chính thức) viết thiết kế dạng SVG, app vẽ ra ảnh PNG ngay trong máy. Chọn loại (8 loại cũ, thêm Infographic và Tự do), chủ đề, chữ (mỗi dòng một khối), màu, phong cách, khổ (16:9, 9:16, 1:1, 4:5, 3:4, A4). Mỗi bản vẽ sửa tiếp bằng lời (giữ tối đa 6 bản), tải PNG (nét gấp đôi), tải SVG, lưu vào Thư viện, chép mã. Việc mới Vẽ bằng mã (SVG) trong Cài đặt, gợi ý Claude Sonnet, trần 16 000 token; token tính vào khung Token đã dùng.
- Bật font quy định thì AI chỉ dùng tên các font đã tải lên và app nhúng file font vào bản vẽ, nên ảnh PNG và file SVG hiện đúng font ở mọi máy. Tắt thì AI dùng font có sẵn trên Windows có đủ dấu tiếng Việt.
- Nút Vẽ bằng mã ở thẻ Theo mẫu có sẵn (gửi kèm ảnh mẫu và phân tích, dựng lại bố cục với nội dung mới) và ở từng ý tưởng của thẻ Gợi ý ý tưởng.
- Mã SVG được làm sạch trước khi hiện và lưu: bỏ script, foreignObject, hoạt ảnh, thuộc tính sự kiện, liên kết và ảnh từ mạng.
- Sửa lỗi Mr. Thach gặp: Phân tích ảnh đang chạy mà chuyển thẻ hay mục thì bị dừng và mất. Nguyên nhân: mỗi màn hình tự dừng việc khi đóng. Nay việc gọi AI chạy ngầm, ảnh đã đưa vào, lựa chọn, lời báo và ô đang gõ được giữ trong lúc app mở. Đã sửa cùng lỗi ở Chuẩn hoá prompt, Tạo ảnh (Gemini), Viết kịch bản, Theo mẫu có sẵn, Gợi ý ý tưởng và Trợ lý code (AI viết xong vẫn ghi file và cuộc trò chuyện, quay lại thì app nạp lại). Viết tiểu thuyết và Vẽ bằng mã vốn chạy ngầm từ đầu.
- `npm run check` đạt: 102 bài thử tự động. Đã chạy app thật với máy chủ giả: chuyển thẻ và mục giữa lúc Phân tích ảnh đang chạy, quay lại vẫn thấy đang chạy rồi ra kết quả; tương tự với Viết kịch bản và Trợ lý code. Vẽ bằng mã: vẽ, sửa thành bản 2, lưu Thư viện (ảnh PNG đúng font Caladea đã tải lên), vẽ từ ý tưởng; mã script trong câu trả lời bị bỏ.

## 24/12/2026, bản 1.2.4: Muse của Meta

Theo yêu cầu của Mr. Thach (bản 1.2.3 đã phát hành nên Muse vào bản này):

- Chat đăng nhập có thêm Muse (trợ lý AI của Meta, ra mắt 9/2026), hãng thứ 5 cạnh ChatGPT, Claude, Gemini, Grok. Trang mở là muse.ai theo tin của Meta; khung chat cho đăng nhập qua tài khoản Meta, Facebook, Instagram.
- Thẻ khóa API mới Meta (Muse) trong Cài đặt: Meta Model API, kiểu OpenAI, địa chỉ api.meta.ai/v1, khóa lấy ở dev.meta.ai, model như muse-spark-1.3 (theo tài liệu dev.meta.ai đọc ngày 24/12/2026). App bỏ các model ảnh, video, giọng nói khỏi danh sách viết chữ. Chưa thử với khóa thật; chưa rõ Meta có cấp khóa cho tài khoản ở Việt Nam không. Khung Token đã dùng có thêm dòng Muse.
- Đăng nhập bằng cookie (Cài đặt, hoặc nút Cookie trên thanh khung chat): dán cookie xuất từ trình duyệt (JSON của Cookie-Editor, EditThisCookie, dạng cookies.txt, hoặc "tên=giá trị; ..."). Tiến trình chính đọc lại và chỉ nhận cookie thuộc tên miền của hãng đã chọn, ghi thẳng vào kho cookie của khung chat hãng đó rồi mở lại trang. Cookie không có hạn được đặt hạn 30 ngày. Nút Xóa cookie đăng xuất khung chat đó. Giao diện ghi rõ cookie cho toàn quyền vào tài khoản và Meta có thể bắt đăng nhập lại hoặc khóa tạm.
- Bản cài bật mã hóa kho cookie của app bằng tài khoản Windows (cầu chì enableCookieEncryption của Electron), nên cookie dán vào và phiên đăng nhập của cả 5 khung chat không nằm dạng chữ thường trên ổ đĩa. Cookie cũ được mã hóa dần khi trang ghi lại.
- Bản web không nhúng được khung chat nên không có phần cookie.
- `npm run check` đạt: 105 bài thử tự động. Đã chạy app thật: khung chat hiện 5 hãng, nút Cookie mở đúng mục Cài đặt, nạp 3 cookie thì nhận 2 (muse.ai, facebook.com), bỏ 1 (tên miền lạ), xóa cookie chạy đúng, cookie nạp vào nằm trong kho cookie của khung Muse.

## 25/12/2026, bản 1.2.5: kết quả chia thẻ, tự đổi model khi treo

Theo yêu cầu của Mr. Thach:

- Kết quả Phân tích ảnh (tab Tạo ảnh và tab Thiết kế) gom thành 2 khối có thẻ: Prompt để tạo lại (Tiếng Anh sửa được, Bản dịch tiếng Việt, Từng phần) và Phân tích chi tiết (Mô tả, Bảng màu, Chữ trong ảnh, Bố cục, Kiểu chữ, Nên tránh). Nút Chép ở góc khối chép thẻ đang mở. Bảng màu thành các ô lớn, bấm để chép mã màu. Thẻ đang mở được nhớ trong lúc app mở.
- Cùng kiểu khối có thẻ cho: Prompt tái hiện ở bước 2 của Theo mẫu có sẵn (Tiếng Anh, Bản dịch, Phương án khác), từng ý tưởng ở Gợi ý ý tưởng (Ý tưởng, Bố cục, Chữ và font, Màu, Prompt, Bản dịch; các thẻ ý tưởng đổi thẻ cùng lúc để so sánh), Chuẩn hoá prompt (Tiếng Anh, Bản dịch).
- Tự đổi model khi treo (Mr. Thach gặp: Phân tích mẫu ở tab Thiết kế đứng ở "Dừng (0 ký tự)" với gpt-6.3-astra qua KingOfAPI): ô Treo quá (45, 90, 150 giây hoặc Không tự đổi, mặc định 90). Quá thời gian mà chưa có chữ, hoặc đứng im giữa chừng, hoặc model báo lỗi khi chưa viết gì, app dừng lượt đó và gửi lại cho model dự phòng (tối đa 2: model khác tên theo gợi ý của việc Phân tích ảnh, rồi GPT, Gemini, Claude có trong khóa của anh, cuối cùng là cùng model qua kết nối khác). Áp dụng cho Phân tích ảnh, Viết prompt tái hiện và Gợi ý ý tưởng.
- Thẻ tiến độ thay dòng "AI đang xem ảnh...": model đang chạy, số giây, số ký tự đã nhận, còn bao nhiêu giây thì chuyển, model sẽ chuyển sang, các lần đã chuyển. Kết quả ghi rõ đã đổi từ model nào sang model nào.
- Phân tích mẫu ở tab Thiết kế đã chạy ngầm từ bản 1.2.3: chuyển thẻ hay mục rồi quay lại vẫn thấy tiến độ và kết quả, ảnh và lựa chọn còn nguyên. Ảnh chụp anh gửi ghi Bản Windows 1.2.2 nên lỗi mất tác vụ anh gặp là của bản cũ.
- `npm run check` đạt: 107 bài thử tự động. Đã chạy app thật với máy chủ giả có một model cố tình treo: sau 45 giây app chuyển sang gpt-6.1-sol và ra kết quả, giữa chừng chuyển mục rồi quay lại vẫn thấy thẻ tiến độ; Phân tích mẫu ở tab Thiết kế chuyển thẻ, chuyển mục giữa chừng vẫn ra kết quả.

## 26/12/2026, bản 1.2.6: khóa bản quyền và tài khoản quản trị

Theo yêu cầu của Mr. Thach (làm theo cách đã dùng ở AI Cartoon maker bản 1.12.3, đổi tiền tố khóa):

- Khóa bản quyền dạng AIS1-XXXXX-..., không gắn mã máy, không cần máy chủ: mỗi khóa ghi tên người dùng, ngày cấp, hạn dùng (có thể không hết hạn) và mã khóa, được ký bằng chữ ký số Ed25519. App phát cho người dùng chỉ mang khóa công khai để kiểm chữ ký, nên không ai tự làm ra khóa nếu không có file quản trị và mật khẩu. Khóa của AI Cartoon maker không dùng được cho app này.
- Tài khoản quản trị (Cài đặt, Quản trị khóa, chỉ ở app Windows): tạo bằng mật khẩu, app sinh cặp khóa; khóa bí mật mã hóa bằng mật khẩu (scrypt, AES-256-GCM) trong file quan-tri.json ở thư mục dữ liệu của app, không bao giờ vào kho mã. Đăng nhập, cấp khóa (tên, hạn, ghi chú), chép khóa, thu hồi, sao lưu file quản trị và nhận file quản trị từ máy khác.
- Người dùng: màn hình nhập khóa khi mở app (khi bản dựng đã bật khóa), mục Bản quyền ở Cài đặt cho biết khóa cấp cho ai, hạn dùng, gỡ khóa.
- Bật khóa: khi Mr. Thach gửi khóa công khai của tài khoản quản trị, khóa công khai được ghi vào src/shared/licenseConfig.ts và từ bản dựng đó app bắt nhập khóa. Bản này chưa có khóa công khai nên chưa bắt nhập khóa. Thu hồi: mã khóa thu hồi ghi vào cùng file, có hiệu lực ở bản dựng sau (app không gọi máy chủ).
- Bản web: nhập và kiểm khóa ngay trong trình duyệt (WebCrypto), lưu khóa trong trình duyệt; không có quản trị khóa.
- Giới hạn: kho mã công khai nên người rành code có thể tự dựng lại một bản bỏ phần kiểm khóa. Khóa chặn người dùng thường chép file cài cho nhau, không chặn được người tự dựng app từ mã nguồn.
- `npm run check` đạt: 119 bài thử tự động. Đã chạy app thật: tạo tài khoản quản trị, cấp 2 khóa; dựng thử bản có khóa công khai thì app hiện màn hình nhập khóa, khóa sai dạng bị từ chối, khóa đã cấp mở được app.

## 30/12/2026, bản 1.2.7: bật khóa bản quyền

- Ghi khóa công khai của tài khoản quản trị Mr. Thach gửi vào src/shared/licenseConfig.ts. Từ bản này app Windows và bản web bắt nhập khóa AIS1 do tài khoản quản trị đó cấp; khóa cấp từ tài khoản quản trị khác không dùng được.
- Màn hình nhập khóa vẫn có nút Tôi là quản trị, cần cấp khóa, nên máy có tài khoản quản trị vẫn đăng nhập và tự cấp khóa được ngay tại màn hình này.
- Thêm bài thử kiểm khóa công khai trong cấu hình là khóa Ed25519 hợp lệ. `npm run check` đạt: 120 bài thử. Đã chạy app thật với thư mục dữ liệu trống: app hiện màn hình nhập khóa, khóa sai dạng và khóa do tài khoản quản trị khác cấp bị từ chối.

## 02/01/2027, bản 1.2.8: tạo ảnh hàng loạt từ kịch bản

Theo yêu cầu của Mr. Thach (mục Tạo ảnh hàng loạt trong phần để sau của kế hoạch bản 4):

- Tab Tạo ảnh có thẻ mới Hàng loạt từ kịch bản. Bước 1: chọn kịch bản trong Thư viện hoặc dán kịch bản, bấm Lấy cảnh; app đọc các cảnh theo khuôn của app (## Cảnh N, - Hình:, - Lời:, - Chữ trên màn hình:), nhận cả "Cảnh 3:" và "Scene 4", tối đa 60 cảnh.
- Bước 2: phong cách chung, nhân vật và bối cảnh cần giữ giống nhau, khổ ảnh, có vẽ chữ trên màn hình vào ảnh không. Mỗi cảnh có sẵn prompt ghép nhanh (không tốn tiền); bấm AI viết prompt thì model của việc Chuẩn hoá prompt viết prompt tiếng Anh cho từng cảnh, mỗi lượt 8 cảnh, lặp cùng mô tả nhân vật để các ảnh giống nhau, có tự đổi model khi treo như bản 1.2.5. Sửa được prompt từng cảnh, bỏ chọn cảnh không cần ảnh.
- Bước 3: model ảnh Gemini, 1 hoặc 2 ảnh mỗi cảnh, dự án để lưu (chọn dự án có sẵn hoặc tạo dự án mang tên kịch bản). Ước tính trước khi chạy: số ảnh, số lượt gọi Google và tiền theo giá mỗi ảnh anh nhập ở Thư viện, thẻ Chi phí (chưa nhập giá thì app ghi rõ là chưa có giá, không tự đoán).
- Chạy lần lượt từng cảnh, thanh tiến độ, Dừng (dừng sau cảnh đang tạo), Chạy tiếp, Tạo lại từng cảnh. Việc chạy tiếp khi chuyển thẻ hay mục; danh sách cảnh, prompt và ảnh đã tạo được lưu trên máy nên tắt app mở lại vẫn chạy tiếp được. Tải ảnh (.zip) đặt tên file theo số cảnh.
- Lỗi hết hạn mức của Google (mã 429, RESOURCE_EXHAUSTED): app dừng cả đợt, giữ ảnh đã tạo, ghi rõ cần bật thanh toán ở Google AI Studio hoặc chờ hạn mức làm mới rồi bấm Chạy tiếp. Lời báo 429 của Google ở các chỗ khác cũng ghi rõ như vậy.
- `npm run check` đạt: 124 bài thử tự động. Đã chạy app thật với máy chủ giả: lấy 3 cảnh từ kịch bản trong Thư viện, AI viết prompt cho 3 cảnh, tạo 3 ảnh (giữa chừng chuyển thẻ và mục, quay lại vẫn chạy), ảnh vào đúng dự án đang làm; tắt app mở lại vẫn còn danh sách cảnh; một cảnh gặp lỗi hết hạn mức thì app dừng và hiện lời hướng dẫn.

## Để sau

