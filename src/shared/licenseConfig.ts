// Cấu hình bản quyền đóng vào bản dựng (bản 1.2.6).
// ADMIN_PUBLIC_KEYS: khóa công khai của tài khoản quản trị (chép ở Cài đặt, mục Quản trị khóa).
// Danh sách trống thì app không bắt nhập khóa. Khóa công khai không phải bí mật; tuyệt đối không
// ghi khóa bí mật hay mật khẩu quản trị vào đây.
// REVOKED_KEY_IDS: mã các khóa đã thu hồi; khóa có mã ở đây không dùng được ở bản dựng sau.

// Bản 1.2.7: khóa công khai của tài khoản quản trị Mr. Thach gửi ngày 30/12/2026.
export const ADMIN_PUBLIC_KEYS: readonly string[] = ['rIpyN-G3zORpGfu66WB74SxSYusko4C4KfyWaLMtuxM']

export const REVOKED_KEY_IDS: readonly string[] = []
