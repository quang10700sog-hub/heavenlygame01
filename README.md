# S_Play — Nền tảng Quiz tương tác (Kahoot + Wayground)

**S_Play** là nền tảng học tập và đố vui tương tác hỗ trợ:
- **Chế độ chơi trực tiếp theo phòng & mã PIN (Live Realtime)** phong cách Kahoot.
- **Chế độ chơi tự do / giao bài tập (Async / Solo)** phong cách Wayground.
- **Đa dạng loại câu hỏi mở rộng**: Trắc nghiệm 1 đáp án, Chọn nhiều đáp án, Đúng/Sai và **Lật ô hình ảnh 3D (Image Reveal)** — từng ô vuông lật dần theo thời gian, đoán đúng càng sớm điểm thưởng càng cao.

## 1. Chạy thử nhanh tại máy (không cần Supabase)
```bash
npm install
npm run dev
```
Truy cập `http://localhost:3000` và bấm **Chơi thử ngay (Demo)** để trải nghiệm đầy đủ 4 loại câu hỏi (bao gồm Lật ô hình ảnh 3D, đồng hồ, streak, âm thanh và bục vinh quang).

## 2. Kết nối Supabase (cho đầy đủ Host Auth, Live Realtime & Lưu trữ)
1. Tạo một project mới trên [Supabase](https://supabase.com/).
2. Vào **SQL Editor** trên Supabase Dashboard, chạy lần lượt 2 file migration:
   - [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql)
   - [`supabase/migrations/0002_company_admin_and_scale.sql`](supabase/migrations/0002_company_admin_and_scale.sql)
   *(Tài khoản đầu tiên đăng ký sẽ tự động trở thành **Admin** công ty; các tài khoản tiếp theo sẽ ở trạng thái chờ Admin phê duyệt trong `/dashboard/admin`.)*
3. Sao chép `.env.example` thành `.env.local` và điền 3 biến môi trường từ **Project Settings → API**:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...
   ```
4. Khởi động lại `npm run dev` và tạo tài khoản Host tại `/auth/signup`.

## 3. Deploy lên Vercel
- Đẩy repo lên GitHub và import vào Vercel.
- Thêm đủ 3 biến môi trường ở mục **Environment Variables** trong Vercel Project Settings rồi deploy.
