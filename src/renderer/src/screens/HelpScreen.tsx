import { isWeb } from '../platform'

const h2 = 'text-[15px] font-semibold'
const p = 'text-[13px] leading-relaxed'
const box = 'flex flex-col gap-2 rounded-xl border border-line bg-surface p-4'

/** Hướng dẫn dùng app, viết cho người không rành kỹ thuật. */
export function HelpScreen(): React.JSX.Element {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-6">
      <h1 className="text-[17px] font-bold">Hướng dẫn</h1>

      <section className={box}>
        <h2 className={h2}>Bắt đầu trong 3 bước</h2>
        <ol className={`${p} list-decimal pl-5`}>
          <li>
            Vào Cài đặt. Dán khóa KingOfAPI ở thẻ KingOfAPI, bấm Lưu và thử. Muốn tạo ảnh thì dán thêm khóa Google (Gemini) lấy ở aistudio.google.com. Có khóa
            Grok (xAI) thì dán ở thẻ xAI (Grok), có khóa Meta Model API (lấy ở dev.meta.ai) thì dán ở thẻ Meta (Muse); không có thì để trống.
          </li>
          <li>Ở cuối trang Cài đặt, chọn model cho từng việc: Viết kịch bản, Viết tiểu thuyết, Chuẩn hoá prompt ảnh, Phân tích ảnh, Vẽ bằng mã, Viết code.</li>
          <li>
            Mở một tab, bật công tắc Dùng API ở góc phải trên để dùng khóa; tắt công tắc để chat bằng tài khoản ChatGPT, Claude, Gemini, Grok, Muse sẵn có.
          </li>
        </ol>
      </section>

      <section className={box}>
        <h2 className={h2}>Các tab</h2>
        <p className={p}>
          Viết kịch bản: điền chủ đề, độ dài, người xem rồi bấm Viết kịch bản. Gõ yêu cầu sửa bằng lời thường, mỗi lần sửa thành một bản mới. Xuất .docx hoặc
          .md.
        </p>
        <p className={p}>
          Viết tiểu thuyết (chế độ API): tạo truyện, dựng Kinh thư (ý tưởng, thể loại, giọng văn, thế giới, luật không được phá, các hồi) và Nhân vật, bấm Lập
          dàn ý để AI chia chương, rồi mở từng chương bấm Viết chương. Mỗi lần viết, app gửi kèm kinh thư, nhân vật kèm tình trạng hiện tại, Sổ mạch truyện, tóm
          tắt các chương trước (3 chương gần nhất đầy đủ, chương xa một dòng) và nguyên văn đoạn cuối chương liền trước, nên chương sau nối liền và không mâu
          thuẫn chương trước. Viết xong, app tự Ghi nhớ mạch truyện: tóm tắt chương, cập nhật nhân vật, sự thật mới, tuyến truyện mở hay khép, mốc thời gian.
          Soát liền mạch để AI tìm chỗ mâu thuẫn; Sửa bằng AI để sửa theo lời dặn (có Hoàn tác). Xuất cả truyện ra .docx hoặc .md. Ở chế độ Đăng nhập, dùng mẫu
          lệnh của tab, hoặc trong chương bấm Chép gói bối cảnh viết chương để dán sang trang chat.
        </p>
        <p className={p}>
          Tạo ảnh: gõ mô tả ngắn tiếng Việt, bấm Chuẩn hoá để có prompt tiếng Anh đầy đủ, rồi Tạo ảnh từ prompt này. Tạo ảnh cần khóa Google chính thức.
        </p>
        <p className={p}>
          Phân tích ảnh (tab Tạo ảnh, thẻ Phân tích ảnh): đưa một ảnh vào, bấm Phân tích. AI trả về mô tả chi tiết, bảng màu, chữ có trong ảnh và prompt tiếng
          Anh để tạo lại; bấm Tạo ảnh từ prompt này, có thể kèm ảnh gốc làm tham chiếu. Cần model đọc được ảnh: chọn GPT hoặc Gemini cho việc Phân tích ảnh,
          thiết kế ở Cài đặt.
        </p>
        <p className={p}>
          Thiết kế: thẻ Theo mẫu có sẵn phân tích một mẫu anh thích (poster, banner, ảnh bìa), rồi anh ghi chữ và chủ đề mới, AI viết prompt tái hiện cùng phong
          cách. Thẻ Gợi ý ý tưởng: chọn loại thiết kế, gõ chủ đề, AI đưa vài ý tưởng khác nhau kèm bố cục, màu, kiểu chữ và prompt. Bấm Tạo ảnh để dựng bằng
          Gemini; chữ tiếng Việt trong ảnh do AI vẽ đôi khi sai dấu, anh nên kiểm và sửa bằng phần mềm thiết kế nếu cần.
        </p>
        <p className={p}>
          Vẽ bằng mã (tab Thiết kế, thẻ Vẽ bằng mã): AI viết thiết kế dạng mã SVG, app vẽ ra ảnh PNG, nên dùng được khóa KingOfAPI dù KingOfAPI không có model
          vẽ ảnh. Chữ tiếng Việt in đúng dấu, và khi bật font quy định thì ảnh dùng đúng file font anh đã tải lên. Hợp với poster, banner, thiệp, infographic,
          logo, bìa có chữ; không hợp với ảnh chụp, cảnh vật, nhân vật vẽ chi tiết. Điền chủ đề, chữ, màu, chọn khổ rồi bấm Vẽ thiết kế; hoặc bấm Vẽ bằng mã ở
          thẻ Theo mẫu có sẵn (dựng lại mẫu đã phân tích) và ở từng ý tưởng của thẻ Gợi ý ý tưởng. Gõ yêu cầu sửa bằng lời thường để có bản mới; tải PNG, SVG
          hoặc lưu vào Thư viện.
        </p>
        <p className={p}>
          Muse (trợ lý AI của Meta) có trong khung chat Đăng nhập, mở trang muse.ai. Nếu trang đăng nhập Facebook hoặc Instagram không chạy được trong khung,
          bấm nút Cookie trên thanh khung chat (hoặc vào Cài đặt, Đăng nhập bằng cookie): đăng nhập Muse ở Chrome hoặc Edge của anh, xuất cookie bằng tiện ích
          Cookie-Editor (dạng JSON), dán vào và bấm Nạp. Cookie cho toàn quyền vào tài khoản Meta, Meta có thể bắt đăng nhập lại hoặc khóa tạm khi thấy phiên
          lạ; bấm Xóa cookie để đăng xuất. Cách này dùng được cho cả ChatGPT, Claude, Gemini, Grok.
        </p>
        <p className={p}>
          Kết quả phân tích ảnh, prompt tái hiện, ý tưởng và prompt chuẩn hoá được gom thành khối có thẻ: khối Prompt (tiếng Anh, bản dịch, từng phần) và khối
          Phân tích chi tiết (mô tả, bảng màu, chữ trong ảnh, bố cục, kiểu chữ, nên tránh). Nút Chép ở góc khối chép đúng thẻ đang mở; bấm một ô màu để chép mã
          màu.
        </p>
        <p className={p}>
          Tự đổi model khi treo: ở Phân tích ảnh, Theo mẫu có sẵn và Gợi ý ý tưởng, ô Treo quá cho chọn 45, 90 hoặc 150 giây (hoặc Không tự đổi model). Nếu
          model chưa trả chữ nào sau thời gian đó, hoặc đang viết mà đứng im quá thời gian đó, hoặc báo lỗi, app tự dừng và gửi lại cho model dự phòng (tối đa 2
          model, ưu tiên GPT, Gemini, Claude có trong danh sách khóa của anh). Thẻ tiến độ cho biết model đang chạy, đã chờ bao lâu, model sẽ chuyển sang; kết
          quả ghi rõ đã đổi từ model nào sang model nào.
        </p>
        <p className={p}>
          Bản quyền (Cài đặt, mục Bản quyền và Quản trị khóa): app dùng khóa dạng AIS1-..., không gắn với máy, không cần mạng. Người cấp khóa tạo tài khoản quản
          trị trong app Windows bằng mật khẩu (ít nhất 8 ký tự), rồi ở mục Cấp khóa mới ghi tên người dùng, hạn dùng nếu có, bấm Tạo khóa và Chép khóa gửi cho
          họ. Người dùng dán khóa ở màn hình mở app hoặc mục Bản quyền. App chỉ bắt nhập khóa từ bản có khóa công khai của tài khoản quản trị; khóa thu hồi
          ngừng chạy ở bản dựng sau. Quên mật khẩu quản trị thì không lấy lại được, nên sao lưu file quản trị và giữ mật khẩu ở chỗ an toàn.
        </p>
        <p className={p}>
          Tạo ảnh hàng loạt từ kịch bản (tab Tạo ảnh, thẻ Hàng loạt từ kịch bản): chọn kịch bản trong Thư viện (hoặc dán kịch bản có các dòng "## Cảnh 1", "-
          Hình:"), bấm Lấy cảnh. App ghép sẵn prompt cho mỗi cảnh từ mô tả hình, phong cách chung và nhân vật cần giữ giống nhau; bấm AI viết prompt để AI viết
          prompt tiếng Anh chi tiết cho từng cảnh. Sửa prompt từng cảnh, bỏ chọn cảnh không cần ảnh, chọn 1 hoặc 2 ảnh mỗi cảnh và dự án để lưu. Khung trên cùng
          ghi trước số ảnh, số lượt gọi Google và tiền ước tính (theo giá mỗi ảnh anh nhập ở Thư viện, thẻ Chi phí). App tạo lần lượt từng cảnh; bấm Dừng thì
          dừng sau cảnh đang tạo, bấm Chạy tiếp để tạo các cảnh còn lại, kể cả sau khi tắt app mở lại. Khóa Google hết hạn mức thì app dừng cả đợt và ghi rõ
          cách xử lý. Tải ảnh (.zip) lấy mọi ảnh, đặt tên theo số cảnh.
        </p>
        <p className={p}>
          Đang chạy mà chuyển thẻ hay chuyển mục: việc vẫn chạy tiếp, quay lại thấy đúng tiến độ hoặc kết quả, ảnh và chữ đã nhập vẫn còn. Chỉ khi tắt app thì
          việc đang chạy mới dừng.
        </p>
        <p className={p}>
          Font chữ quy định (tab Thiết kế, thẻ Font chữ quy định): bấm Tải font lên để thêm file TTF, OTF, WOFF, WOFF2; app đọc tên font và cho xem trước bằng
          chữ Việt. Chọn kiểu chữ và chỗ dùng (tiêu đề, nội dung, điểm nhấn). Bật công tắc Chỉ sử dụng các bộ font chữ quy định thì mọi prompt Theo mẫu, Gợi ý ý
          tưởng, Tạo ảnh và mẫu lệnh ở chế độ Đăng nhập chỉ nêu các font này; tắt thì AI chọn font tự do. AI tạo ảnh không nạp được file font, chỉ vẽ theo tên
          và kiểu chữ trong prompt, nên chữ có thể chưa giống hệt.
        </p>
        <p className={p}>
          Ở chế độ Đăng nhập, app không tự gửi ảnh vào trang chat và không tự đọc câu trả lời: anh chép mẫu lệnh Phân tích ảnh, tự đính ảnh vào khung chat của
          ChatGPT hay Gemini rồi gửi; chép câu trả lời, bấm Dán vào Hộp nhận, rồi bấm Xem dạng phân tích để xem gọn trong app.
        </p>
        <p className={p}>
          Trợ lý code: nói thứ muốn làm, ví dụ một trang đăng ký. AI hỏi lại bằng nút chọn, viết kế hoạch, anh bấm Làm đi thì AI tự viết file và cho xem trước.
          Trang báo lỗi thì bấm Nhờ AI sửa lỗi. Hoàn tác để quay lại lần sửa trước, Tải .zip để lấy file.
        </p>
        <p className={p}>
          Thư viện: mọi kịch bản, prompt, ảnh, dự án code đã làm; thẻ Chi phí ghi số token đã dùng và tiền ước tính. Khung Token đã dùng ở thanh bên trái cho
          biết nhanh mỗi nền tảng (GPT, Claude, Gemini, Grok...) đã dùng bao nhiêu token qua khóa API, trong tháng hoặc từ trước tới nay; chat ở chế độ Đăng
          nhập không tính được. Dự án: gom mọi thứ của cùng một video, đặt Đang làm để việc mới tự vào đó.
        </p>
      </section>

      <section className={box}>
        <h2 className={h2}>Giữ khóa và dữ liệu an toàn</h2>
        <ul className={`${p} list-disc pl-5`}>
          <li>Không dán khóa API vào khung chat, vào code hay gửi cho ai. App chỉ hiện 4 ký tự cuối của khóa.</li>
          <li>
            Bên trung gian như KingOfAPI đi qua máy chủ của họ: không gửi dữ liệu cá nhân, tài liệu nội bộ hay nội dung chưa công bố qua đó. Ô chọn model có
            nhắc khi đang dùng bên trung gian.
          </li>
          <li>Đặt trần chi tiêu ở trang của bên cung cấp, và xem thẻ Chi phí trong Thư viện thường xuyên.</li>
          <li>
            Muốn lưu Thư viện hay dự án code sang ổ khác, vào Cài đặt, mục Thư mục lưu. Máy đầy thì dùng mục Dung lượng và dọn dẹp ngay dưới đó; các nhóm ghi
            chữ đỏ là thứ không lấy lại được.
          </li>
        </ul>
      </section>

      <section className={box}>
        <h2 className={h2}>Bản web</h2>
        <p className={p}>
          Bản web dùng chung giao diện với app Windows nhưng lưu mọi thứ trong trình duyệt đang mở (khóa, Thư viện, dự án code), không đồng bộ với app Windows.
          Chỉ mở bản web trên máy và trình duyệt của anh.
        </p>
        <ul className={`${p} list-disc pl-5`}>
          <li>
            Lần đầu, vào Cài đặt, đặt mật khẩu két rồi mới nhập khóa. Mỗi lần mở lại trang, nhập mật khẩu két để mở khóa. Quên mật khẩu thì xóa két và nhập lại
            khóa.
          </li>
          <li>Chế độ Đăng nhập trên web mở trang chat ở thẻ mới, vì trình duyệt không cho nhúng ChatGPT, Claude, Gemini vào trang.</li>
          <li>
            Khóa chính thức OpenAI, Anthropic, Google gọi thẳng được từ trình duyệt. Bên trung gian nào báo lỗi CORS khi Thử kết nối thì cần một địa chỉ chuyển
            tiếp: tạo Worker miễn phí ở Cloudflare bằng file docs/cloudflare-worker.js trong kho mã, rồi dán địa chỉ Worker vào mục Địa chỉ chuyển tiếp ở cuối
            trang Cài đặt.
          </li>
          <li>Xóa dữ liệu duyệt web của trang là mất két, Thư viện và dự án code trên trình duyệt đó. Tải .zip các dự án code quan trọng về máy.</li>
        </ul>
        {isWeb() ? null : <p className="text-[12px] text-muted">Anh đang dùng app Windows; phần này chỉ áp dụng khi mở bản web.</p>}
      </section>

      <section className={box}>
        <h2 className={h2}>Phím tắt</h2>
        <ul className={`${p} list-disc pl-5`}>
          <li>Ctrl+1 đến Ctrl+9: chuyển giữa các mục theo thứ tự trên thanh bên trái.</li>
          <li>Ctrl+Enter ở ô mô tả ảnh: chuẩn hoá prompt. Enter ở ô Trợ lý code: gửi; Shift+Enter: xuống dòng.</li>
          <li>Ctrl+V ở ô ảnh tham chiếu: dán ảnh vừa chép.</li>
        </ul>
      </section>

      <section className={box}>
        <h2 className={h2}>Khi gặp lỗi</h2>
        <ul className={`${p} list-disc pl-5`}>
          <li>Báo sai khóa: kiểm tra đã dán đủ khóa, không thừa dấu cách; bấm Lưu và thử lại.</li>
          <li>Báo hết tiền hoặc quá giới hạn: nạp thêm hoặc chờ vài phút ở trang của bên cung cấp.</li>
          <li>Không thấy model: bấm Thử kết nối để tải lại danh sách model.</li>
          <li>Câu trả lời bị cắt vì quá dài: nhắn "viết tiếp", hoặc ở Trợ lý code bấm Làm tiếp.</li>
          <li>Tạo ảnh báo model không tồn tại: chọn model ảnh khác trong danh sách.</li>
        </ul>
      </section>
    </div>
  )
}
