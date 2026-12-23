// Các mục trên thanh điều hướng bên trái. Dùng chung cho bản Windows và bản web.
// Mỗi giai đoạn sau sẽ lấp nội dung cho một mục (xem KE_HOACH.md).

export type SectionId = 'du-an' | 'kich-ban' | 'tieu-thuyet' | 'tao-anh' | 'thiet-ke' | 'code' | 'thu-vien' | 'cai-dat' | 'huong-dan'

export interface Section {
  id: SectionId
  label: string
  /** Câu mô tả hiện trên trang khi mục còn trống. */
  summary: string
  /** Giai đoạn trong kế hoạch sẽ làm phần này. */
  phase: number
}

export const SECTIONS: readonly Section[] = [
  { id: 'du-an', label: 'Dự án', summary: 'Gom kịch bản, prompt và ảnh của cùng một video hay chiến dịch.', phase: 3 },
  {
    id: 'kich-ban',
    label: 'Viết kịch bản',
    summary: 'Chat bằng tài khoản sẵn có hoặc viết bằng API (Claude, GPT), sửa bằng trò chuyện, xuất .docx.',
    phase: 2
  },
  {
    id: 'tieu-thuyet',
    label: 'Viết tiểu thuyết',
    summary: 'Truyện dài nhiều chương: kinh thư, nhân vật, dàn ý, viết từng chương có sổ mạch truyện để giữ liền mạch.',
    phase: 7
  },
  { id: 'tao-anh', label: 'Tạo ảnh', summary: 'Chuẩn hoá prompt từ mô tả ngắn rồi tạo ảnh bằng Gemini, hoặc chat bằng tài khoản sẵn có.', phase: 2 },
  { id: 'thiet-ke', label: 'Thiết kế', summary: 'Tái hiện một mẫu thiết kế với nội dung mới, hoặc nhận gợi ý ý tưởng kèm prompt rồi tạo ảnh.', phase: 6 },
  { id: 'code', label: 'Trợ lý code', summary: 'Nói việc muốn làm, AI hỏi lại, tự tạo file và cho xem trước ngay trong app.', phase: 4 },
  { id: 'thu-vien', label: 'Thư viện', summary: 'Mọi ảnh, kịch bản và code đã tạo, lọc theo dự án, model, ngày.', phase: 3 },
  { id: 'cai-dat', label: 'Cài đặt', summary: 'Khóa API, thư mục lưu, dọn dung lượng.', phase: 1 },
  { id: 'huong-dan', label: 'Hướng dẫn', summary: 'Cách bắt đầu, từng tab, giữ khóa an toàn, bản web, xử lý lỗi.', phase: 5 }
]

export const DEFAULT_SECTION: SectionId = 'tao-anh'

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === 'string' && SECTIONS.some((s) => s.id === value)
}

/** Đọc mục từ phần # của địa chỉ (bản web) để mở lại đúng trang khi tải lại. */
export function sectionFromHash(hash: string): SectionId {
  const id = hash.replace(/^#\/?/, '')
  return isSectionId(id) ? id : DEFAULT_SECTION
}
