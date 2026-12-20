# SmartTro — Nhóm 08 (RIPT1449-20261-03)

## 1. Thành viên
- Nguyễn Đức Trường — B24DCCC271 (Nhóm trưởng)
- Lê Xuân Bách — B24DCCC032
- Lê Đức Đại — B24DCCC044
- Nguyễn Khánh Toàn — B24DCCC261

## 2. Cài đặt & chạy ứng dụng
1. Cài đặt thư viện: `npm install`
2. Tạo file `.env` từ `.env.example` và điền:
  (EXPO_PUBLIC_SUPABASE_URL=https://cjnlupegxxmuhvbypiiu.supabase.co
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_WlpZrIiayhn_YjlNc2uy2g_ZCTL8fFb)

   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (đã gửi kèm trong email nộp bài, hoặc nhìn dòng bên trên)
3. Chạy ứng dụng: `npx expo start` (quét mã QR bằng Expo Go)

## 3. Cơ sở dữ liệu Supabase
- Ứng dụng kết nối trực tiếp Supabase Cloud (7 bảng: `rooms`, `users`, `invoices`, `maintenance`, `notifications`, `viewing_appointments`, `reviews`).
- Bảo mật: Row Level Security (RLS), 2 RPC `assign_tenant_to_room(p_appointment_id)` và `checkout_room(p_room_id)`.
- Storage: Bucket `images` ở chế độ **Private**, hiển thị ảnh qua Signed URL (`src/lib/supabase.ts`).
- Các tệp SQL cấu hình mở rộng & RLS/RPC nằm trong thư mục `supabase/`:
  - `supabase/supabase_improvements.sql`
  - `supabase/supabase_appointments.sql`

## 4. Tài khoản Demo
- Chủ trọ: [chutro@gmail.com] / [123456]
- Người thuê: [khach1@gmail.com] / [123456] (có thể tự đăng ký để test)
