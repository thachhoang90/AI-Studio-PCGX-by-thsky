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
          <li>Vào Cài đặt. Dán khóa KingOfAPI ở thẻ KingOfAPI, bấm Lưu và thử. Muốn tạo ảnh thì dán thêm khóa Google (Gemini) lấy ở aistudio.google.com.</li>
          <li>Ở cuối trang Cài đặt, chọn model cho từng việc: Viết kịch bản, Chuẩn hoá prompt ảnh, Viết code.</li>
          <li>Mở một tab, bật công tắc Dùng API ở góc phải trên để dùng khóa; tắt công tắc để chat bằng tài khoản ChatGPT, Claude, Gemini sẵn có.</li>
        </ol>
      </section>

      <section className={box}>
        <h2 className={h2}>Các tab</h2>
        <p className={p}>Viết kịch bản: điền chủ đề, độ dài, người xem rồi bấm Viết kịch bản. Gõ yêu cầu sửa bằng lời thường, mỗi lần sửa thành một bản mới. Xuất .docx hoặc .md.</p>
        <p className={p}>Tạo ảnh: gõ mô tả ngắn tiếng Việt, bấm Chuẩn hoá để có prompt tiếng Anh đầy đủ, rồi Tạo ảnh từ prompt này. Tạo ảnh cần khóa Google chính thức.</p>
        <p className={p}>
          Phân tích ảnh (tab Tạo ảnh, thẻ Phân tích ảnh): đưa một ảnh vào, bấm Phân tích. AI trả về mô tả chi tiết, bảng màu, chữ có trong ảnh và prompt tiếng Anh để tạo lại; bấm Tạo ảnh từ prompt này, có thể kèm ảnh gốc làm tham chiếu. Cần model đọc được ảnh: chọn GPT hoặc Gemini cho việc Phân tích ảnh, thiết kế ở Cài đặt.
        </p>
        <p className={p}>
          Thiết kế: thẻ Theo mẫu có sẵn phân tích một mẫu anh thích (poster, banner, ảnh bìa), rồi anh ghi chữ và chủ đề mới, AI viết prompt tái hiện cùng phong cách. Thẻ Gợi ý ý tưởng: chọn loại thiết kế, gõ chủ đề, AI đưa vài ý tưởng khác nhau kèm bố cục, màu, kiểu chữ và prompt. Bấm Tạo ảnh để dựng bằng Gemini; chữ tiếng Việt trong ảnh do AI vẽ đôi khi sai dấu, anh nên kiểm và sửa bằng phần mềm thiết kế nếu cần.
        </p>
        <p className={p}>
          Ở chế độ Đăng nhập, app không tự gửi ảnh vào trang chat và không tự đọc câu trả lời: anh chép mẫu lệnh Phân tích ảnh, tự đính ảnh vào khung chat của ChatGPT hay Gemini rồi gửi; chép câu trả lời, bấm Dán vào Hộp nhận, rồi bấm Xem dạng phân tích để xem gọn trong app.
        </p>
        <p className={p}>Trợ lý code: nói thứ muốn làm, ví dụ một trang đăng ký. AI hỏi lại bằng nút chọn, viết kế hoạch, anh bấm Làm đi thì AI tự viết file và cho xem trước. Trang báo lỗi thì bấm Nhờ AI sửa lỗi. Hoàn tác để quay lại lần sửa trước, Tải .zip để lấy file.</p>
        <p className={p}>Thư viện: mọi kịch bản, prompt, ảnh, dự án code đã làm; thẻ Chi phí ghi số token đã dùng và tiền ước tính. Dự án: gom mọi thứ của cùng một video, đặt Đang làm để việc mới tự vào đó.</p>
      </section>

      <section className={box}>
        <h2 className={h2}>Giữ khóa và dữ liệu an toàn</h2>
        <ul className={`${p} list-disc pl-5`}>
          <li>Không dán khóa API vào khung chat, vào code hay gửi cho ai. App chỉ hiện 4 ký tự cuối của khóa.</li>
          <li>Bên trung gian như KingOfAPI đi qua máy chủ của họ: không gửi dữ liệu cá nhân, tài liệu nội bộ hay nội dung chưa công bố qua đó. Ô chọn model có nhắc khi đang dùng bên trung gian.</li>
          <li>Đặt trần chi tiêu ở trang của bên cung cấp, và xem thẻ Chi phí trong Thư viện thường xuyên.</li>
          <li>Muốn lưu Thư viện hay dự án code sang ổ khác, vào Cài đặt, mục Thư mục lưu. Máy đầy thì dùng mục Dung lượng và dọn dẹp ngay dưới đó; các nhóm ghi chữ đỏ là thứ không lấy lại được.</li>
        </ul>
      </section>

      <section className={box}>
        <h2 className={h2}>Bản web</h2>
        <p className={p}>
          Bản web dùng chung giao diện với app Windows nhưng lưu mọi thứ trong trình duyệt đang mở (khóa, Thư viện, dự án code), không đồng bộ với app Windows. Chỉ mở bản web trên
          máy và trình duyệt của anh.
        </p>
        <ul className={`${p} list-disc pl-5`}>
          <li>Lần đầu, vào Cài đặt, đặt mật khẩu két rồi mới nhập khóa. Mỗi lần mở lại trang, nhập mật khẩu két để mở khóa. Quên mật khẩu thì xóa két và nhập lại khóa.</li>
          <li>Chế độ Đăng nhập trên web mở trang chat ở thẻ mới, vì trình duyệt không cho nhúng ChatGPT, Claude, Gemini vào trang.</li>
          <li>Khóa chính thức OpenAI, Anthropic, Google gọi thẳng được từ trình duyệt. Bên trung gian nào báo lỗi CORS khi Thử kết nối thì cần một địa chỉ chuyển tiếp: tạo Worker miễn phí ở Cloudflare bằng file docs/cloudflare-worker.js trong kho mã, rồi dán địa chỉ Worker vào mục Địa chỉ chuyển tiếp ở cuối trang Cài đặt.</li>
          <li>Xóa dữ liệu duyệt web của trang là mất két, Thư viện và dự án code trên trình duyệt đó. Tải .zip các dự án code quan trọng về máy.</li>
        </ul>
        {isWeb() ? null : <p className="text-[12px] text-muted">Anh đang dùng app Windows; phần này chỉ áp dụng khi mở bản web.</p>}
      </section>

      <section className={box}>
        <h2 className={h2}>Phím tắt</h2>
        <ul className={`${p} list-disc pl-5`}>
          <li>Ctrl+1 đến Ctrl+8: chuyển giữa các mục theo thứ tự trên thanh bên trái.</li>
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
