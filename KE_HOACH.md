# Kế hoạch ứng dụng viết kịch bản và tạo ảnh (bản 4)

Người đề xuất: Claude. Ngày: 21/12/2026. Trạng thái: bản 4, Mr. Thach đã duyệt (chốt 1A, 2A, 3A). Bản 4 gộp 10 giai đoạn của bản 3 thành 5 giai đoạn, giữ nguyên toàn bộ tính năng.

Tên làm việc tạm thời: AI Studio PCGX by thsky (đặt theo cách anh đặt tên các app trước; anh đổi tùy ý).

## 0. Quyết định đã chốt và thay đổi qua các bản

Anh đã chốt ngày 21/12/2026: tạo ảnh qua Google Gemini (câu 1A), bản web chỉ anh dùng (câu 2A), app riêng nhưng dùng lại mã của AI Cartoon maker (câu 3A). Bản 2 thêm tab Viết code. Bản 3 (theo yêu cầu của anh ngày 21/12/2026):

- Tab Code đổi thành Trợ lý code: một ô trò chuyện như Claude Code hay Antigravity. Anh chỉ cần nói muốn làm gì; AI tự hỏi lại, tự chọn ngôn ngữ và nền tảng, tự tạo file và cho xem trước (mục 3.5).
- Mỗi tab Viết kịch bản, Tạo ảnh, Trợ lý code có hai chế độ: Đăng nhập (dùng trang chat chính chủ ngay trong app, dùng lại phần đã làm ở AI Cartoon maker) và API (bật bằng công tắc). Khác biệt giữa hai chế độ ở mục 3.0.
- Kế hoạch bản 3 có 10 giai đoạn (0 đến 9).

Bản 4 (theo yêu cầu của anh ngày 21/12/2026): gộp còn 5 giai đoạn, tính năng giữ nguyên. Những phần mở rộng không cần cho mục tiêu chính (chạy lệnh, Python, tạo hàng loạt, thẻ nhân vật, tab Thiết kế, tự cập nhật) chuyển sang danh sách để sau, làm khi anh cần. Cách gộp ở mục 6.

Kiểm tra lại trang https://kingofapi.store/models ngày 21/12/2026, điều đọc thấy trên trang:

- Trang ghi 12 trên 12 model, bộ lọc loại gồm All, Code, Chat, Vision. Không có model tạo ảnh.
- Bấm bộ lọc Code: trang vẫn ghi "Showing 12 of 12 models", không lọc bớt model nào.
- Thẻ model không có nhãn Code; mỗi model chỉ có nhãn Vision, Tools, Reasoning (riêng DeepSeek V4.1 Flash 1017 không có Vision).
- Danh sách máy đọc /v1/models ghi nhóm "code" cho đúng 2 model: gpt-6.1-sol (ngữ cảnh 1 triệu token) và gpt-6.2-sol (400 nghìn token), cùng giá 0,05 USD vào và 0,25 USD ra cho 1 triệu token. Trường "capabilities.code" của cả 12 model đều là false.
- Lúc kiểm tra (12:56 giờ UTC), trang ghi 3 model Claude đang ở trạng thái Degraded, độ sẵn sàng trong 1 giờ khoảng 90 đến 95%.

Suy luận của tôi: cả 12 model đều là model trò chuyện đa năng nên đều viết được code. Nhãn "code" của 2 model GPT Sol là cách KingOfAPI xếp nhóm, chưa có gì cho thấy chúng viết code tốt hơn Claude. Cần thử thực tế trên vài việc của anh. [CẦN KIỂM CHỨNG]

## 1. Tóm tắt trong 5 ý

1. Một phần mềm, hai bản: bản cài trên Windows (file .exe) và bản chạy trên trình duyệt, dùng chung một mã nguồn và bộ công cụ của AI Cartoon maker (Electron, React, Vite, Tailwind, Zustand).
2. Năm khu vực chính: Viết kịch bản, Tạo ảnh (có công cụ chuẩn hoá prompt), Trợ lý code, Thư viện, Cài đặt; thêm Dự án để gom kịch bản, ảnh và code của cùng một việc.
3. Mỗi tab làm việc có công tắc Đăng nhập hoặc API. Đăng nhập: anh chat với ChatGPT, Claude, Gemini bằng tài khoản sẵn có, không tốn tiền API, nhưng AI không tự làm gì trong app. API: AI làm thẳng trong app (viết, tạo ảnh, tạo file code), tính tiền theo lượt dùng.
4. KingOfAPI chỉ có model chữ: dùng cho viết kịch bản, chuẩn hoá prompt và Trợ lý code. Tạo ảnh qua API dùng Google Gemini.
5. Làm theo 5 giai đoạn, giai đoạn nào cũng có file cài để anh thử. Sau giai đoạn 1 anh đã chat được trong cả 3 tab bằng tài khoản sẵn có; sau giai đoạn 3 tạo ảnh được bằng API; giai đoạn 4 có Trợ lý code.

## 2. Điều đã kiểm tra về KingOfAPI

Tôi đọc trực tiếp trang https://kingofapi.store/v1/models, trang chủ và trang tài liệu https://kingofapi.store/docs/api ngày 21/12/2026. Trang danh sách model đọc được không cần khóa.

Dữ kiện (đọc từ trang):

- Danh sách model trả về đúng khuôn dạng của OpenAI (/v1/models), kèm thêm thông tin giá và khả năng của từng model.
- Có 12 model, đều chỉ ra chữ (output là text), 11 model đọc được ảnh đầu vào:
  - Dòng Claude: claude-opus-5-5, claude-sonnet-5-5, claude-haiku-5-5.
  - Dòng GPT: gpt-6-luna, gpt-6-astra, gpt-6.1-sol, gpt-6.2-astra, gpt-6.2-sol, gpt-6.3-astra.
  - Khác: glm-5.3-flash, deepseek-v4.1-flash-1017 (không đọc ảnh), deepseek-v4.1-flash-1214.
- Không model nào có khả năng tạo ảnh (trường image_generation đều là false).
- Địa chỉ gọi API theo tài liệu:
  - Dạng OpenAI: https://kingofapi.store/v1
  - Dạng Anthropic: https://kingofapi.store
  - Đường riêng cho Việt Nam (chỉ để gọi API): https://api.kingofapi.store/v1 và https://api.kingofapi.store
- Xác thực bằng khóa gửi kèm dạng "Authorization: Bearer <khóa>" (chấp nhận cả x-api-key). Có hỗ trợ trả chữ dần dần (streaming).
- Thanh toán từ ví nạp trước, giá niêm yết theo USD trên 1 triệu token. Hệ thống giữ trước chi phí tối đa của mỗi lần gọi, nên app cần đặt giới hạn độ dài trả lời (max_tokens) hợp lý.

Suy luận của tôi (chưa kiểm chứng):

- Tên các model GPT và mục "owned_by: KingOfAPI" do bên trung gian đặt. Tôi không kiểm chứng được model thật phía sau mỗi tên.
- Giá niêm yết (ví dụ claude-opus-5-5 là 0,06 USD cho 1 triệu token đầu vào) thấp bất thường. Cần nạp ít, gọi thử vài lần rồi đối chiếu số dư để biết giá thật. [CẦN KIỂM CHỨNG]
- Tài liệu không nói gọi thẳng từ trình duyệt có bị chặn hay không (CORS). Điều này ảnh hưởng tới cách làm bản web. [CẦN KIỂM CHỨNG khi có khóa thử]
- Trang tài liệu không nêu chính sách lưu nhật ký nội dung; tôi chưa đọc trang chính sách quyền riêng tư của họ.

## 3. Tính năng đã chuẩn hoá

### 3.0. Hai chế độ trong mỗi tab: Đăng nhập và API

Ở góc trên mỗi tab Viết kịch bản, Tạo ảnh, Trợ lý code có công tắc "Dùng API". Tắt là chế độ Đăng nhập, bật là chế độ API. App nhớ lựa chọn của từng tab.

Chế độ Đăng nhập (dùng lại khung chat nhúng của AI Cartoon maker, đã kiểm tra trong mã ngày 21/12/2026):

- Trang chat chính chủ của ChatGPT, Claude, Gemini hiện ngay trong tab; anh đăng nhập một lần bằng tài khoản của mình, tắt app mở lại vẫn còn. Mỗi hãng một vùng lưu phiên riêng. Đổi hãng bằng ô chọn ở đầu khung.
- Bên cạnh khung chat có cột mẫu prompt của tab (mẫu kịch bản, mẫu chuẩn hoá prompt ảnh, mẫu yêu cầu code). Anh bấm Chép, dán vào chat rồi tự bấm gửi.
- Kết quả: anh bấm Sao chép ở câu trả lời, rồi bấm Dán vào app; nội dung vào Hộp nhận và lưu được vào Thư viện. Ảnh tạo trên trang chat thì anh tải về rồi kéo vào Thư viện.
- Không tốn tiền API; giới hạn lượt dùng theo gói tài khoản của anh ở từng hãng.
- Giới hạn quan trọng: theo nguyên tắc đã chốt ở AI Cartoon maker, app không chèn mã, không tự đọc câu trả lời và không tự gõ hay gửi qua phiên đăng nhập. Vì vậy ở chế độ này AI không thể tự tạo file, tự xem trước, tự lưu ảnh hay tự sửa code trong app; nó chỉ là khung chat để anh dùng tay, có thêm mẫu prompt và hộp nhận. Google có thể chặn đăng nhập trong khung nhúng; khi đó có nút mở trang bằng trình duyệt thường.
- Lý do giữ nguyên tắc này: tự động điều khiển trang chat qua phiên đăng nhập trái điều khoản của các hãng, dễ bị khóa tài khoản, và vỡ mỗi khi hãng đổi giao diện.

Chế độ API:

- AI làm thẳng trong app: chữ hiện dần trong trình soạn, chuẩn hoá prompt tự điền vào các ô, tạo ảnh hiện vào lưới, Trợ lý code tự tạo và sửa file rồi cho xem trước.
- Tốn tiền theo lượt dùng; app hiện ước tính chi phí trước những việc tốn nhiều.

Đề xuất của tôi: dùng Đăng nhập cho việc hằng ngày cần ít thao tác (hỏi ý tưởng, viết nháp), bật API khi cần AI làm hộ trong app. Riêng Trợ lý code nên để API làm mặc định, vì chỉ chế độ API mới làm được kiểu Claude Code.

Bản web: trình duyệt không cho nhúng trang chat của các hãng vào trang khác (theo hiểu biết của tôi, cần thử lại khi làm [CẦN KIỂM CHỨNG]). Bản web vì vậy ở chế độ Đăng nhập chỉ có nút mở trang chat ở thẻ mới, cột mẫu prompt và Hộp nhận để dán kết quả.

### 3.1. Cài đặt khóa API

- Nhà cung cấp chính thức: OpenAI, Anthropic, Google (Gemini). Mỗi nơi một ô nhập khóa.
- Nhà cung cấp trung gian: thêm được nhiều bộ, mỗi bộ gồm tên gợi nhớ, kiểu tương thích (OpenAI hoặc Anthropic), địa chỉ gốc (base URL), khóa. Có sẵn mẫu KingOfAPI, chọn giữa đường quốc tế và đường Việt Nam.
- Nút "Thử kết nối": gọi thử một câu ngắn, báo xanh hoặc báo lỗi bằng lời dễ hiểu (sai khóa, hết tiền trong ví, sai địa chỉ, mạng chặn).
- Nút "Tải danh sách model": tự lấy model, hiển thị khả năng (viết chữ, đọc ảnh, tạo ảnh) và giá nếu nhà cung cấp có công bố. Anh tích chọn model nào hiện ra ở các tab.
- Chọn model mặc định cho từng việc: viết kịch bản, chuẩn hoá prompt, đọc ảnh ra prompt, tạo ảnh, Trợ lý code.
- Mục Tài khoản chat: xem hãng nào đã đăng nhập, nút đăng xuất từng hãng, chọn hãng mặc định cho từng tab ở chế độ Đăng nhập.
- Bảo mật: bản Windows mã hóa khóa bằng cơ chế của Windows (như AI Cartoon maker đang làm). Khóa không bao giờ hiện lại nguyên văn, chỉ hiện 4 ký tự cuối. Xuất cấu hình để sao lưu không kèm khóa.

### 3.2. Tab Viết kịch bản

Phần dưới là chế độ API. Chế độ Đăng nhập như mục 3.0, có sẵn mẫu kịch bản.

- Chọn model (Claude hoặc GPT qua KingOfAPI, hoặc qua khóa chính thức).
- Chọn mẫu kịch bản: video YouTube dài, video ngắn 60 giây (Shorts, Reels, TikTok), kịch bản livestream, bài truyền thông, lời thoại nhân vật. Anh tự tạo thêm "Mẫu của tôi".
- Các ô điền: chủ đề, đối tượng xem, độ dài, giọng văn, ngôn ngữ, ghi chú thêm.
- Kết quả hiện dần ngay khi model viết (streaming), sửa trực tiếp được.
- Khung trò chuyện bên phải để yêu cầu sửa từng đoạn ("viết lại cảnh 2 vui hơn").
- Nút "Tách cảnh thành prompt ảnh": chuyển kịch bản thành danh sách cảnh, mỗi cảnh một prompt ảnh, gửi sang tab Tạo ảnh.
- Lưu phiên bản, xuất .docx, .md, .txt.
- Hiện ước tính chi phí của mỗi lần gọi dựa trên giá trong danh sách model.

### 3.3. Tab Tạo ảnh và công cụ chuẩn hoá prompt

Phần dưới là chế độ API. Ở chế độ Đăng nhập, công cụ chuẩn hoá prompt thành một mẫu prompt anh chép vào chat; khung chat mặc định là Gemini.

Công cụ chuẩn hoá prompt (giống cách Grok mở rộng một mô tả ngắn thành prompt chi tiết):

- Anh gõ mô tả ngắn bằng tiếng Việt, ví dụ "bé gái đi học dưới mưa, phong cách hoạt hình".
- Chọn mục đích (thumbnail YouTube, poster truyền thông, minh hoạ bài viết, ảnh nhân vật), phong cách có sẵn, tỷ lệ khung (16:9, 9:16, 1:1, 4:5).
- Bấm "Chuẩn hoá": một model chữ (mặc định model rẻ và nhanh qua KingOfAPI) viết ra prompt có cấu trúc, tách thành các ô sửa được: chủ thể, hành động và biểu cảm, bối cảnh, bố cục và góc máy, ánh sáng, phong cách và chất liệu, màu sắc, chữ xuất hiện trong ảnh, những điều cần tránh.
- Ghép lại thành prompt tiếng Anh hoàn chỉnh, kèm bản dịch tiếng Việt để anh đọc kiểm tra.
- Prompt được viết theo đúng "khẩu vị" của model ảnh anh chọn (có model hợp câu mô tả dài, có model hợp cụm từ khóa).
- Các nút phụ: "Gợi ý 3 biến thể", "Chi tiết hơn", "Ngắn gọn hơn".
- Công tắc "Tự chuẩn hoá trước khi tạo" để mỗi lần bấm Tạo ảnh app tự làm bước này.
- Ảnh ra prompt: thả một ảnh mẫu vào, model đọc ảnh viết lại prompt tương ứng.

Phần tạo ảnh:

- Chọn model ảnh trong danh sách các nhà cung cấp có khả năng tạo ảnh.
- Số ảnh mỗi lần, tỷ lệ, chất lượng (nếu model hỗ trợ), ảnh tham chiếu (nếu model hỗ trợ).
- Kết quả hiện dạng lưới; mỗi ảnh có nút tải về, tạo biến thể, dùng lại prompt, lưu vào dự án.

### 3.4. Thư viện

- Lưu mọi ảnh và kịch bản đã tạo, kèm prompt, model, thời gian, chi phí ước tính.
- Lọc theo dự án, loại (ảnh hoặc kịch bản), model, ngày, thẻ; tìm theo chữ trong prompt.
- Bản Windows lưu vào một thư mục anh chọn trên máy (ảnh là file thật, mở được bằng phần mềm khác). Bản web lưu trong bộ nhớ của trình duyệt, có nút tải về.

### 3.5. Trợ lý code (làm lại ở bản 3)

Mục tiêu: anh không cần biết code. Anh nói muốn có gì, AI hỏi lại những điều cần, tự chọn cách làm, tự viết file và cho anh xem kết quả chạy được.

Giao diện (giống Claude Code hay Antigravity, đã đơn giản hoá):

- Giữa màn hình là một ô trò chuyện duy nhất. Không có ô chọn ngôn ngữ hay nền tảng.
- Cột trái: danh sách dự án code, mỗi dự án là một thư mục riêng; dưới là danh sách file của dự án đang mở.
- Cột phải có 3 thẻ: Xem trước (trang web chạy thật trong khung cách ly), File (đọc code, chỉ để xem), Thay đổi (những gì AI vừa sửa, xanh là thêm, đỏ là bỏ).
- Trên cùng: tên dự án, model đang dùng, công tắc Dùng API, chi phí của dự án tới giờ.

AI chủ động thế nào (chế độ API):

1. Anh gõ, ví dụ: "Làm cho tôi trang đăng ký tham dự hội thảo, có ô họ tên, số điện thoại, nút gửi".
2. AI hỏi lại tối đa 3 câu dễ hiểu khi thiếu thông tin, mỗi câu có nút chọn sẵn (ví dụ: "Trang này để anh mở trên máy hay đưa lên mạng?").
3. AI viết kế hoạch ngắn bằng lời thường (sẽ tạo những file nào, làm gì), anh bấm Làm đi hoặc Sửa kế hoạch.
4. AI tạo và sửa file; mỗi bước hiện một dòng như "Đã tạo index.html". Khung Xem trước tự tải lại.
5. AI tóm tắt đã làm gì và gợi ý bước tiếp theo. Anh nói tiếp để sửa ("nút to hơn, đổi sang màu xanh").
6. Nút Hoàn tác đưa dự án về trước lần sửa gần nhất; nút Tải dự án (.zip) và Mở thư mục.

AI tự chọn nền tảng theo việc: trang web hay công cụ nhỏ chạy trong trình duyệt (HTML, CSS, JavaScript) là mặc định vì xem trước được ngay, không cần cài gì; Google Apps Script cho việc với Google Sheets; Python khi cần xử lý nhiều file trên máy (xem câu hỏi 1 ở mục 8).

Giới hạn an toàn khi AI chủ động:

- AI chỉ đọc và ghi file trong thư mục của dự án (Documents/AI Studio PCGX/Code/<tên dự án>); không đụng file nào khác trên máy.
- Trước mỗi lần sửa, app tự lưu một điểm khôi phục để Hoàn tác.
- Giai đoạn đầu AI không chạy lệnh trên máy. Khi có tính năng chạy lệnh hoặc cài gói (danh sách để sau), mỗi lần app hiện lệnh kèm giải thích và chỉ chạy khi anh bấm Cho phép.
- Xem trước chạy trong khung cách ly: trang không đọc được file trên máy, không thấy khóa API.
- Mỗi yêu cầu có giới hạn số bước và mức chi phí; vượt thì AI dừng và hỏi anh.
- AI không ghi khóa API hay mật khẩu vào code; app cảnh báo nếu thấy chuỗi giống khóa API trong file.

Ở chế độ Đăng nhập: khung chat Claude, ChatGPT hoặc Gemini như mục 3.0, có mẫu yêu cầu code. Anh chép code AI trả lời, bấm Dán vào dự án, app lưu thành file và cho xem trước. Cách này dùng được nhưng phải làm tay từng bước.

Ở bản web: dự án lưu trong bộ nhớ của trình duyệt, tải về dạng .zip; không chạy lệnh.

Model mặc định: xem câu hỏi 2 ở mục 8. Mọi model của KingOfAPI đều có nhãn Tools (gọi công cụ), điều kiện để AI tự tạo và sửa file; cần thử thực tế qua KingOfAPI ở giai đoạn 4 [CẦN KIỂM CHỨNG].

### 3.6. Đề xuất thêm (anh chưa nêu, tôi đề xuất)

- Dự án: gom kịch bản, prompt và ảnh của một video hay một chiến dịch vào một chỗ.
- Theo dõi chi phí: tổng chi theo ngày, tháng, theo nhà cung cấp; đặt mức cảnh báo.
- Tạo hàng loạt: từ danh sách cảnh của kịch bản, tạo ảnh lần lượt cho từng cảnh, có hàng đợi.
- Thẻ nhân vật: lưu mô tả cố định của một nhân vật (ngoại hình, trang phục, phong cách vẽ) để mọi prompt giữ nhân vật nhất quán.
- Thư viện prompt mẫu và phong cách mẫu, anh tự thêm.
- Tab Thiết kế (giai đoạn sau): đặt chữ, logo lên ảnh theo khổ chuẩn (thumbnail YouTube 1280x720, ảnh Facebook, poster), xuất PNG.
- Tự chuyển model dự phòng khi một model báo lỗi.
- Tự cập nhật phiên bản mới cho bản Windows.

## 4. Phác thảo giao diện

Bản phác thảo bằng hình có 6 màn hình. Mô tả ngắn:

- Bên trái là thanh điều hướng cố định: Dự án, Viết kịch bản, Tạo ảnh, Trợ lý code, Thư viện, Cài đặt. Dưới cùng hiện chi phí trong tháng và trạng thái kết nối.
- Góc trên các tab làm việc có công tắc Dùng API.
- Viết kịch bản (chế độ API): cột trái là ô điền và mẫu, giữa là trình soạn, phải là khung trò chuyện để sửa.
- Tạo ảnh (chế độ API): cột trái là mô tả ngắn, nút Chuẩn hoá và các ô prompt; bên phải là lưới ảnh.
- Tạo ảnh ở chế độ Đăng nhập: khung chat Gemini chính chủ ở giữa, cột trái là mẫu prompt, cột phải là Hộp nhận.
- Trợ lý code: cột trái dự án và file, giữa là ô trò chuyện, phải là Xem trước, File, Thay đổi.
- Thư viện: thanh lọc, lưới ảnh, thẻ kịch bản và dự án code, khung chi tiết bên phải.
- Cài đặt: khóa chính thức, khóa trung gian, tài khoản chat đã đăng nhập.

## 5. Kiến trúc đề xuất (giải thích dễ hiểu)

- Một mã nguồn chung cho giao diện và phần "nói chuyện" với các nhà cung cấp API. Bản Windows bọc mã này trong Electron để thành phần mềm cài đặt. Bản web dùng chính mã này đưa lên một trang web.
- Mỗi nhà cung cấp là một "bộ chuyển đổi" riêng. Thêm nhà cung cấp mới chỉ cần thêm một bộ chuyển đổi, không phải sửa các tab. Nhờ vậy, nếu KingOfAPI ngừng hoạt động, anh chỉ việc đổi sang nơi khác.
- Khung chat đăng nhập dùng lại mã của AI Cartoon maker: mỗi hãng một vùng lưu phiên riêng, chỉ hiện trang https của chính hãng, cửa sổ đăng nhập Google, Apple, Microsoft mở trong app, liên kết khác mở bằng trình duyệt.
- Trợ lý code chạy một vòng lặp: AI đề xuất bước, app thực hiện (tạo file, sửa file, tải lại xem trước) trong thư mục dự án rồi báo kết quả lại cho AI, cho tới khi xong hoặc cần hỏi anh.
- Bản Windows gọi API từ phần lõi của app (không qua trình duyệt), nên không vướng chặn CORS và khóa được mã hóa trên máy.
- Bản web có hai cách; anh đã chọn cách A (câu 2A ở bản 1):
  - Cách A, dùng một mình: khóa lưu trong trình duyệt của anh, có mật khẩu mở khóa; thêm một máy chủ chuyển tiếp rất nhỏ (Cloudflare Worker) chỉ để vượt chặn CORS, không lưu khóa.
  - Cách B, dùng cho nhóm: có đăng nhập; khóa lưu trên máy chủ, trình duyệt của người dùng không bao giờ thấy khóa; ghi lại ai đã dùng bao nhiêu.

## 6. Kế hoạch từng giai đoạn

Bản 4 gộp 10 giai đoạn thành 5. Mỗi giai đoạn vẫn kết thúc bằng một file cài .exe (qua GitHub Releases như AI Cartoon maker) để anh thử.

Bảng gộp:

| Giai đoạn bản 4 | Gồm các giai đoạn bản 3 |
| --- | --- |
| 1. Nền tảng và chat đăng nhập | 0 Khung app, 1 Khóa API và công tắc, 2 Chat đăng nhập |
| 2. Viết bằng API | 3 Viết kịch bản, 4 Chuẩn hoá prompt |
| 3. Tạo ảnh và Thư viện | 5 Tạo ảnh, 7 Thư viện, dự án, chi phí |
| 4. Trợ lý code | 6 Trợ lý code phần 1 |
| 5. Bản web và hoàn thiện | 8 Bản web, cộng sửa lỗi và chỉnh theo góp ý của anh |
| Để sau, làm khi anh cần | 9 Mở rộng |

Đổi lại khi gộp: mỗi lần thử anh có nhiều thứ hơn để kiểm tra (khoảng 2 đến 3 nhóm việc thay vì 1), và một lỗi ở phần đầu của giai đoạn có thể phát hiện muộn hơn. Để bớt rủi ro này, ở giữa mỗi giai đoạn tôi vẫn đẩy mã lên GitHub; anh muốn thử sớm thì tải bản dựng thử ở mục Actions, không bắt buộc.

### Giai đoạn 1. Nền tảng và chat đăng nhập

- Mục tiêu: khung app có 6 mục; Cài đặt nhập khóa chính thức và khóa KingOfAPI, thử kết nối, tải danh sách model; công tắc Dùng API ở mỗi tab; chat đăng nhập ChatGPT, Claude, Gemini trong cả 3 tab, kèm cột mẫu prompt và Hộp nhận.
- Trạng thái: xong, bản cài v0.1.0.
- Anh thấy: cài .exe, mở app, dán khóa KingOfAPI báo xanh; tắt công tắc API thì tab hiện trang chat chính chủ, đăng nhập một lần dùng được ở cả 3 tab.
- Cách thử: dán khóa thật và một khóa sai; đăng nhập Claude và Gemini; chép một mẫu prompt vào chat, dán câu trả lời vào Hộp nhận.
- Mốc: từ đây app dùng được hằng ngày bằng tài khoản sẵn có, chưa tốn tiền API.

### Giai đoạn 2. Viết bằng API

- Mục tiêu: tab Viết kịch bản chế độ API (chữ hiện dần, mẫu kịch bản, sửa qua trò chuyện, xuất .docx); công cụ chuẩn hoá prompt trong tab Tạo ảnh (mô tả ngắn ra prompt có cấu trúc, sửa từng ô, bản tiếng Anh kèm bản dịch, ảnh ra prompt).
- Trạng thái: xong, bản cài v0.2.0.
- Anh thấy: viết xong một kịch bản thật bằng claude-sonnet-5-5 qua KingOfAPI; gõ một câu tiếng Việt, bấm Chuẩn hoá, ra prompt chi tiết.
- Cách thử: sửa một cảnh qua trò chuyện, xuất .docx; chép prompt sang Gemini so với prompt anh tự viết.

### Giai đoạn 3. Tạo ảnh và Thư viện

- Mục tiêu: tạo ảnh bằng API Gemini (lưới kết quả, tải về, biến thể, ảnh tham chiếu); Thư viện lưu tự động kịch bản, ảnh và nội dung Hộp nhận; gom theo dự án; bảng chi phí theo ngày và tháng.
- Trạng thái: xong mã, bản cài v0.3.0; chờ anh thử với khóa Google thật.
- Anh thấy: bấm Tạo ảnh ra 4 ảnh; mọi thứ đã làm nằm trong Thư viện, lọc được.
- Cách thử: tạo một bộ thumbnail thật; tạo một dự án, gom kịch bản và ảnh vào; đóng mở lại app xem dữ liệu còn đủ.
- Mốc: đủ chuỗi việc chính của app: viết kịch bản, chuẩn hoá prompt, tạo ảnh, lưu trữ.

### Giai đoạn 4. Trợ lý code

- Mục tiêu: ô trò chuyện, AI hỏi lại bằng nút chọn, viết kế hoạch, tạo và sửa file trong thư mục dự án, xem trước trang web, Hoàn tác, Tải .zip; dự án code vào Thư viện. Chưa chạy lệnh trên máy.
- Anh thấy: gõ "làm trang đăng ký tham dự hội thảo", trả lời 2 đến 3 câu, bấm Làm đi; khung Xem trước hiện trang bấm thử được.
- Cách thử: yêu cầu 3 lần sửa liên tiếp bằng lời thường, rồi Hoàn tác một lần; thử cùng việc với 2 model.
- Trạng thái: xong mã, bản cài v0.4.0; chưa thử với KingOfAPI thật.

### Giai đoạn 5. Bản web và hoàn thiện

- Mục tiêu: bản web theo cách A ở mục 5, đưa lên mạng; sửa lỗi và chỉnh theo góp ý của anh sau 4 giai đoạn trước; hướng dẫn sử dụng trong app.
- Anh thấy: mở link web trên máy khác và trên điện thoại, dùng được các tab (chế độ Đăng nhập mở trang chat ở thẻ mới).
- Cách thử: làm một việc trọn vẹn trên bản web: viết kịch bản, chuẩn hoá prompt, tạo ảnh, tải về.
- Trạng thái: xong mã, bản cài v1.0.0; bản web lên GitHub Pages sau khi anh bật Pages. Chưa thử với KingOfAPI thật; chưa biết KingOfAPI có cho trình duyệt gọi thẳng không (có địa chỉ chuyển tiếp dự phòng).

### Để sau, làm khi anh cần

- Trợ lý code phần 2: chạy lệnh và cài gói có hỏi anh từng lần, dự án Python, Apps Script.
- Tạo hàng loạt ảnh từ kịch bản, thẻ nhân vật, tab Thiết kế (đặt chữ lên ảnh), tự cập nhật bản Windows.

## 7. Rủi ro và lưu ý

- Khóa API ở bản web: nếu khóa nằm trong trình duyệt, ai dùng chung máy hoặc một tiện ích trình duyệt độc hại có thể đọc được. Đề xuất: không lưu khóa trên máy dùng chung; nếu dùng cho nhóm thì làm cách B (khóa nằm trên máy chủ).
- Dữ liệu đi qua bên trung gian: mọi chữ và ảnh gửi qua KingOfAPI đều đi qua máy chủ của họ, và trang tài liệu không nói họ lưu những gì. Đề xuất: không đưa dữ liệu cá nhân, tài liệu nội bộ hay thông tin chưa công bố qua KingOfAPI; việc đó dùng khóa chính thức. App sẽ có nhãn nhắc ở ô chọn model.
- Tính ổn định của trung gian: dịch vụ trung gian có thể đổi giá, đổi tên model hoặc ngừng hoạt động bất cứ lúc nào. Thiết kế bộ chuyển đổi ở mục 5 giúp đổi nhà cung cấp nhanh.
- Chế độ Đăng nhập: các hãng có thể đổi giao diện trang chat hoặc chặn đăng nhập trong khung nhúng (Google hay chặn). App chỉ hiển thị trang, nên đổi giao diện không làm hỏng app, nhưng có lúc anh phải dùng nút mở bằng trình duyệt thường.
- Trợ lý code chạy nhiều bước nên tốn hơn một lần hỏi đáp; giới hạn chi phí mỗi yêu cầu ở mục 3.5 để tránh bất ngờ.
- Code do AI viết: có thể sai hoặc thiếu an toàn. Đọc trước khi chạy, không dán khóa API, mật khẩu hay dữ liệu cá nhân vào ô code, nhất là khi dùng model qua trung gian.
- Chi phí: ví nạp trước bị giữ tiền theo độ dài tối đa của câu trả lời, nên app đặt giới hạn hợp lý cho từng loại việc. Giá niêm yết cần đối chiếu thực tế như đã nêu ở mục 2. Tạo ảnh thường tính tiền theo từng ảnh và đắt hơn nhiều so với viết chữ; app sẽ hiện ước tính trước khi tạo hàng loạt.
- Giới hạn của model ảnh qua trung gian: KingOfAPI hiện không có model ảnh. Nếu sau này dùng một trung gian khác có model ảnh, thường gặp: cách gọi khác với chuẩn chính thức, thiếu tùy chọn (tỷ lệ, ảnh tham chiếu), ảnh bị nén hoặc giảm độ phân giải, chậm hơn, bị từ chối nội dung mà không rõ lý do. Mỗi trung gian cần thử riêng.
- Bản quyền và nội dung: ảnh có nhân vật, thương hiệu hoặc người thật có thể vướng bản quyền hoặc bị model từ chối; cần kiểm tra trước khi đăng.
- Cảnh báo cài đặt trên Windows: app chưa ký số sẽ bị SmartScreen cảnh báo. Mua chứng chỉ ký số là chi phí riêng, chỉ cần khi phát hành rộng.

## 8. Câu hỏi cần anh quyết (giữ từ bản 3, anh chưa trả lời)

Câu 1. Trợ lý code (giai đoạn 4) làm loại dự án nào?

- A. Trang web và công cụ nhỏ chạy trong trình duyệt (HTML, CSS, JavaScript): xem trước ngay, không cần cài gì (tôi đề xuất).
- B. Thêm Python ngay từ đầu: làm được việc xử lý file trên máy nhưng cần cài Python và cần tính năng chạy lệnh, nên giai đoạn 4 dài thêm đáng kể.

Câu 2. Model mặc định cho Trợ lý code?

- A. Thử cả claude-sonnet-5-5 và gpt-6.1-sol qua KingOfAPI ở giai đoạn 4 rồi chọn theo kết quả thực tế, anh đổi lúc nào cũng được (tôi đề xuất).
- B. Chốt luôn claude-sonnet-5-5.
- C. Chốt luôn gpt-6.1-sol (KingOfAPI xếp vào nhóm code).

Câu 3. Chế độ mặc định khi mở mỗi tab lần đầu?

- A. Viết kịch bản và Tạo ảnh mở ở Đăng nhập, Trợ lý code mở ở API; sau đó app nhớ lựa chọn cuối của từng tab (tôi đề xuất).
- B. Tất cả mở ở Đăng nhập.
- C. Tất cả mở ở API.

Các câu đã chốt trước đó: tạo ảnh qua Gemini (1A), bản web chỉ anh dùng (2A), app riêng dùng lại mã AI Cartoon maker (3A).

## 9. Giả định đã tự quyết

- Tên app tạm: AI Studio PCGX by thsky.
- Giao diện tiếng Việt; prompt ảnh xuất bằng tiếng Anh kèm bản dịch tiếng Việt.
- Mã nguồn để trên GitHub của anh như các dự án trước; tôi cần anh tạo một kho mã riêng tư trống trước giai đoạn 1.
- Model mặc định cho chuẩn hoá prompt là một model rẻ và nhanh của KingOfAPI (glm-5.3-flash hoặc claude-haiku-5-5), anh đổi được.

## 10. Danh sách cần kiểm chứng

- Mục 2: giá thật của KingOfAPI so với giá niêm yết.
- Mục 2 và mục 5: KingOfAPI có cho gọi thẳng từ trình duyệt hay không (ảnh hưởng bản web).
- Mục 2 và mục 7: chính sách lưu dữ liệu của KingOfAPI (trang chính sách quyền riêng tư chưa đọc).
- Mục 5: gói miễn phí của Cloudflare Worker có đủ cho nhu cầu cá nhân hay không.
- Mục 3.0: bản web không nhúng được trang chat của các hãng.
- Mục 3.5: gọi công cụ (tạo, sửa file) qua KingOfAPI có chạy ổn với từng model hay không.

## Nguồn

- https://kingofapi.store/v1/models
- https://kingofapi.store/
- https://kingofapi.store/docs/api
