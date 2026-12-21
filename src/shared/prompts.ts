// Mẫu prompt cho chế độ Đăng nhập: anh điền vài ô, app ghép thành câu lệnh và chép vào khay nhớ;
// anh tự dán vào khung chat và tự bấm gửi. Mỗi tab có bộ mẫu riêng.

export type WorkspaceId = 'kich-ban' | 'tao-anh' | 'code'

export const WORKSPACE_IDS: readonly WorkspaceId[] = ['kich-ban', 'tao-anh', 'code']

export function isWorkspaceId(value: unknown): value is WorkspaceId {
  return typeof value === 'string' && (WORKSPACE_IDS as readonly string[]).includes(value)
}

export interface PromptField {
  key: string
  label: string
  placeholder: string
  multiline?: boolean
}

export interface PromptTemplate {
  id: string
  workspace: WorkspaceId
  title: string
  description: string
  fields: PromptField[]
  body: string
}

export const PROMPT_TEMPLATES: readonly PromptTemplate[] = [
  // ---------- Viết kịch bản ----------
  {
    id: 'kb-video-ngan',
    workspace: 'kich-ban',
    title: 'Kịch bản video ngắn',
    description: 'Kịch bản chia cảnh cho Shorts, Reels, TikTok: lời thoại, hình ảnh, chữ trên màn hình, thời lượng từng cảnh.',
    fields: [
      { key: 'chu_de', label: 'Chủ đề', placeholder: '3 mẹo giữ ấm cho người làm việc văn phòng mùa đông', multiline: true },
      { key: 'do_dai', label: 'Độ dài (giây)', placeholder: '60' },
      { key: 'nguoi_xem', label: 'Người xem', placeholder: 'dân văn phòng 25 đến 40 tuổi' },
      { key: 'giong', label: 'Giọng văn', placeholder: 'gần gũi, hơi hài hước' }
    ],
    body: `Bạn là biên kịch video ngắn cho mạng xã hội tại Việt Nam.
Viết kịch bản tiếng Việt cho video dọc khoảng {{do_dai}} giây.
Chủ đề: {{chu_de}}
Người xem: {{nguoi_xem}}
Giọng văn: {{giong}}

Yêu cầu:
1. Câu mở đầu giữ chân người xem trong 3 giây đầu.
2. Chia thành các cảnh đánh số. Mỗi cảnh ghi: thời lượng (giây), lời thoại hoặc lời dẫn, hình ảnh trên màn hình, chữ hiện trên màn hình (nếu có).
3. Kết thúc bằng lời kêu gọi ngắn, tự nhiên.
4. Tổng thời lượng các cảnh bằng độ dài yêu cầu.
5. Cuối cùng gợi ý 3 tiêu đề và 3 dòng chữ cho ảnh bìa.`
  },
  {
    id: 'kb-youtube-dai',
    workspace: 'kich-ban',
    title: 'Kịch bản YouTube dài',
    description: 'Dàn ý và lời dẫn cho video 6 đến 12 phút, có phần mở, các ý chính, phần kết và gợi ý hình minh hoạ.',
    fields: [
      { key: 'chu_de', label: 'Chủ đề', placeholder: 'Lịch sử chiếc bánh mì Việt Nam', multiline: true },
      { key: 'do_dai', label: 'Độ dài (phút)', placeholder: '8' },
      { key: 'kenh', label: 'Phong cách kênh', placeholder: 'kể chuyện, giọng trầm ấm' }
    ],
    body: `Bạn là biên kịch YouTube. Viết kịch bản tiếng Việt cho video khoảng {{do_dai}} phút.
Chủ đề: {{chu_de}}
Phong cách kênh: {{kenh}}

Trình bày theo thứ tự:
1. Dàn ý ngắn (các phần và thời lượng dự kiến).
2. Lời dẫn đầy đủ cho từng phần, câu ngắn, dễ đọc thành tiếng.
3. Bên cạnh mỗi đoạn, ghi gợi ý hình minh hoạ hoặc cảnh quay trong ngoặc vuông.
Không bịa số liệu; chỗ nào cần số liệu thì ghi [CẦN KIỂM CHỨNG].`
  },
  {
    id: 'kb-sua',
    workspace: 'kich-ban',
    title: 'Sửa kịch bản có sẵn',
    description: 'Dán kịch bản của anh, AI sửa theo yêu cầu và giữ nguyên ý chính.',
    fields: [
      { key: 'kich_ban', label: 'Kịch bản', placeholder: 'Dán kịch bản vào đây', multiline: true },
      { key: 'yeu_cau', label: 'Muốn sửa gì', placeholder: 'rút còn 45 giây, mở đầu mạnh hơn', multiline: true }
    ],
    body: `Sửa kịch bản dưới đây theo yêu cầu. Giữ ý chính, giữ cách chia cảnh nếu có.
Yêu cầu sửa: {{yeu_cau}}

Kịch bản:
"""
{{kich_ban}}
"""

Trả về bản đã sửa hoàn chỉnh, sau đó liệt kê ngắn những chỗ đã đổi.`
  },

  // ---------- Tạo ảnh ----------
  {
    id: 'anh-chuan-hoa',
    workspace: 'tao-anh',
    title: 'Chuẩn hoá prompt ảnh',
    description: 'Gõ mô tả ngắn tiếng Việt, AI viết thành prompt tiếng Anh chi tiết theo từng phần, kèm bản dịch để anh kiểm tra.',
    fields: [
      { key: 'mo_ta', label: 'Mô tả ngắn', placeholder: 'cô gái đạp xe qua phố cổ Hà Nội buổi sáng mùa thu', multiline: true },
      { key: 'phong_cach', label: 'Phong cách', placeholder: 'ảnh chụp chân thực' },
      { key: 'khung', label: 'Khổ ảnh', placeholder: '16:9' }
    ],
    body: `You are an expert prompt engineer for image generation models (Gemini, GPT Image, Midjourney, Grok).
Turn the short Vietnamese description below into one detailed, well-structured English prompt.

Description: {{mo_ta}}
Style: {{phong_cach}}
Aspect ratio: {{khung}}

Output in this exact order:
1. Final prompt: one paragraph in English, ready to paste.
2. Breakdown with these labeled parts: Subject, Action and pose, Setting and background, Lighting, Camera and composition (shot type, angle, lens), Style and medium, Color palette, Mood, Details to include, Things to avoid.
3. Vietnamese translation of the final prompt, so I can check the meaning.
4. Two alternative versions in English: one more cinematic, one simpler.
Do not invent text or logos in the image unless the description asks for them.`
  },
  {
    id: 'anh-thumbnail',
    workspace: 'tao-anh',
    title: 'Ảnh bìa YouTube',
    description: 'Prompt cho ảnh bìa nổi bật, có chừa chỗ đặt chữ.',
    fields: [
      { key: 'tieu_de', label: 'Tiêu đề video', placeholder: '5 sai lầm khi mới tập chạy bộ', multiline: true },
      { key: 'chu_tren_anh', label: 'Chữ sẽ đặt lên ảnh', placeholder: 'SAI LẦM SỐ 1' },
      { key: 'phong_cach', label: 'Phong cách', placeholder: 'màu tương phản mạnh, biểu cảm rõ' }
    ],
    body: `You are an expert YouTube thumbnail designer and image prompt engineer.
Write an English image prompt for a 16:9 YouTube thumbnail.

Video title (Vietnamese): {{tieu_de}}
Text I will add later (Vietnamese): {{chu_tren_anh}}
Style: {{phong_cach}}

Rules:
- One clear focal subject, strong emotion, high contrast, readable at small size.
- Leave clean empty space on one side for the text; do not render any text in the image.
- Give the final prompt first, then a short Vietnamese explanation of the layout and where to place the text.`
  },
  {
    id: 'anh-tu-anh',
    workspace: 'tao-anh',
    title: 'Viết prompt từ ảnh mẫu',
    description: 'Gửi kèm một ảnh trong khung chat, AI mô tả thành prompt để tạo ảnh tương tự.',
    fields: [{ key: 'ghi_chu', label: 'Muốn đổi gì so với ảnh mẫu', placeholder: 'đổi thành buổi tối, thêm mưa', multiline: true }],
    body: `I attached a reference image. Describe it as a detailed English image-generation prompt that recreates its style, composition, lighting and colors.
Changes I want: {{ghi_chu}}

Output: the final prompt in English first, then a labeled breakdown (Subject, Setting, Lighting, Camera, Style, Colors, Mood), then a Vietnamese translation of the final prompt.`
  },

  // ---------- Trợ lý code ----------
  {
    id: 'code-trang-web',
    workspace: 'code',
    title: 'Làm một trang web',
    description: 'AI hỏi lại vài câu, rồi viết trang web gói trong một file HTML mở được ngay.',
    fields: [
      { key: 'viec', label: 'Trang để làm gì', placeholder: 'trang đăng ký tham dự hội thảo, có form và đếm ngược', multiline: true },
      { key: 'giao_dien', label: 'Giao diện mong muốn', placeholder: 'gọn, màu xanh dương, dùng tốt trên điện thoại' }
    ],
    body: `Tôi không rành lập trình. Hãy giúp tôi làm một trang web.
Việc cần làm: {{viec}}
Giao diện mong muốn: {{giao_dien}}

Cách làm:
1. Trước khi viết code, hỏi tôi tối đa 3 câu thật cần thiết, mỗi câu có sẵn 2 đến 3 lựa chọn để tôi chọn.
2. Sau khi tôi trả lời, viết toàn bộ trang trong MỘT file HTML duy nhất (CSS và JavaScript nằm trong file), không cần cài gì thêm.
3. Giải thích ngắn bằng tiếng Việt cách lưu file và mở bằng trình duyệt.
4. Không dùng dịch vụ trả phí, không đặt khóa bí mật trong code.`
  },
  {
    id: 'code-sua-loi',
    workspace: 'code',
    title: 'Sửa lỗi hoặc thêm tính năng',
    description: 'Dán code hiện có và mô tả lỗi hay tính năng muốn thêm, AI trả về file đã sửa hoàn chỉnh.',
    fields: [
      { key: 'code', label: 'Code hiện có', placeholder: 'Dán code vào đây', multiline: true },
      { key: 'van_de', label: 'Lỗi hoặc điều muốn thêm', placeholder: 'bấm nút Gửi không có gì xảy ra', multiline: true }
    ],
    body: `Tôi không rành lập trình. Đây là code của tôi:
"""
{{code}}
"""

Vấn đề hoặc điều muốn thêm: {{van_de}}

Hãy giải thích ngắn bằng tiếng Việt nguyên nhân, rồi trả về file đã sửa HOÀN CHỈNH (không chỉ đoạn thay đổi) để tôi chép đè lên file cũ.`
  },
  {
    id: 'code-cong-cu',
    workspace: 'code',
    title: 'Công cụ nhỏ trên trình duyệt',
    description: 'Công cụ xử lý chữ, bảng tính nhỏ, máy tính chi phí... chạy ngay trong trình duyệt, không cần cài.',
    fields: [{ key: 'viec', label: 'Công cụ để làm gì', placeholder: 'đếm số chữ và ước thời gian đọc của một kịch bản', multiline: true }],
    body: `Tôi không rành lập trình. Hãy làm cho tôi một công cụ nhỏ chạy trong trình duyệt.
Công cụ để: {{viec}}

Yêu cầu: một file HTML duy nhất, giao diện tiếng Việt, dễ dùng, không gửi dữ liệu lên mạng. Hỏi lại tôi tối đa 2 câu nếu cần, có lựa chọn sẵn. Sau đó trả về file hoàn chỉnh và hướng dẫn mở.`
  }
]

export function templatesFor(workspace: WorkspaceId): PromptTemplate[] {
  return PROMPT_TEMPLATES.filter((t) => t.workspace === workspace)
}

export function getTemplate(id: string): PromptTemplate | undefined {
  return PROMPT_TEMPLATES.find((t) => t.id === id)
}

/** Ghép câu lệnh; ô để trống thì dùng chữ gợi ý của ô đó. */
export function fillTemplate(template: PromptTemplate, values: Record<string, string | undefined>): string {
  return template.body.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    const field = template.fields.find((f) => f.key === key)
    if (!field) return match
    const value = values[key]?.trim()
    return value ? value : field.placeholder
  })
}
