# HVL Player

Ứng dụng nghe nhạc cá nhân, xây bằng Next.js App Router, Supabase và một phần tử `HTMLAudioElement` persistent. Giao diện là dark-first, responsive và có khu vực quản trị riêng cho bài hát/người dùng.

## Cài đặt và chạy local

Yêu cầu Node.js 20.19+ (khuyến nghị bản LTS mới hơn). Cài dependencies rồi sao chép biến môi trường:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Điền `.env.local` như sau:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
```

`SUPABASE_SECRET_KEY` chỉ được đọc trong `src/lib/supabase/admin.ts`, một module `server-only`. Không đặt tiền tố `NEXT_PUBLIC_`, không đưa key này vào Vercel Preview logs, browser, hay client component.

Các kiểm tra trước khi deploy:

```bash
npm test
npm run lint
npm run build
```

## Supabase được kỳ vọng

Schema đã có sẵn, ứng dụng không chạy migration hay thay đổi schema:

- `public.profiles`: `id`, `display_name`, `role` (`admin | listener`), `is_active`, timestamps.
- `public.tracks`: `id`, `title`, `artist`, `album`, `track_number`, `storage_path`, `cover_path`, `duration_seconds`, `is_active`, timestamps.
- private Storage bucket: `music`.

RLS phải cho listener active đọc track active và tạo signed URL theo chính sách của bạn; admin cần upload/delete object và quản lý data. Với upload, app kiểm tra lại admin ở API trước khi insert metadata. File MP3 được browser upload thẳng lên Storage, không đi qua Vercel function.

Tạo admin đầu tiên trực tiếp qua Supabase Dashboard/Auth (hoặc quy trình nội bộ hiện có), sau đó bảo đảm profile tương ứng có `role = 'admin'` và `is_active = true`. Các tài khoản tiếp theo tạo từ `/admin/users`; không có đăng ký công khai.

## Storage và signed URL

MP3 được lưu dạng `hvl/<uuid>-<ten-khong-dau>.mp3`, ví dụ `hvl/550e8400-e29b-41d4-a716-446655440000-chim-sau-trong-mua.mp3`. `slugifyFilename` có test cho tên tiếng Việt.

Tại `/admin/tracks`, admin có thể chọn nhiều MP3 trong một lần. Trước upload, app đọc các ID3v2 text frames khi có (`TIT2`, `TPE1`, `TALB`, `TRCK`) để điền title, artist, album và thứ tự. Hàng đợi cho phép sửa từng bài; upload lần lượt để một file lỗi không làm dừng cả lô, và các file lỗi có thể chỉnh rồi thử lại.

Mỗi lần người dùng bắt đầu phát một bài, client gọi `GET /api/tracks/:id/play`. API kiểm tra session/profile active/track active, đọc path từ database và trả signed URL 20 phút. URL không được lưu localStorage, không dùng public URL, và MP3 không bị proxy qua Vercel.

Ảnh bìa tùy chọn hiện nhận WebP và đặt ở `covers/<uuid>-cover.webp`. Nếu bucket của bạn bị chặn MIME ngoài MP3, tạo một private image bucket riêng hoặc nới policy MIME trước khi dùng ảnh bìa; cấu hình “MP3-only” và “cover trong cùng bucket” không thể cùng đúng ở tầng Storage.

Khi insert metadata thất bại sau upload, API cố gắng xóa object vừa tải để tránh orphan. Khi xóa track, object Storage bị xóa trước; nếu bước này lỗi, record database được giữ nguyên. Nếu Storage xóa được nhưng database xóa lỗi, UI hiển thị thông báo để admin xử lý record còn lại thủ công. Trường hợp file có mà record thiếu có thể dọn bằng Dashboard Storage; record có mà file thiếu cần xóa/đổi record từ trang admin hoặc Dashboard.

## Background playback và PWA

`AudioProvider` tạo đúng một `HTMLAudioElement` tại protected layout, vì vậy di chuyển giữa `/player`, `/admin/tracks`, `/admin/users` không tự làm dừng nhạc. Nó không pause khi `visibilitychange`, mất focus hay khóa màn hình. Lần phát đầu luôn phải do người dùng tap/click.

Khi trình duyệt hỗ trợ, Media Session được cập nhật metadata và xử lý play, pause, next, previous, seek và position state; vì vậy lock-screen controls sẽ hoạt động trên các thiết bị hỗ trợ. Manifest tại `/manifest.webmanifest` cho phép cài PWA. Không có service worker cache signed URL hoặc dữ liệu private.

Đây là best-effort theo giới hạn nền tảng: iOS Safari, Android Chrome và PWA có chính sách khác nhau; web không thể đảm bảo tiếp tục phát sau khi người dùng force-close browser/PWA. Hãy test Android bằng cách cài PWA, phát bài, khóa màn hình và dùng notification/lock-screen controls. Trên iPhone, mở Safari hoặc PWA đã cài, bắt đầu phát bằng tap, khóa màn hình rồi thử các control hệ thống.

## Deploy Vercel

1. Push repository lên Git provider và import vào Vercel.
2. Khai báo cả ba biến môi trường ở Production (và Preview nếu cần).
3. Build command: `npm run build`; install command: `npm install`.
4. Trong Supabase Auth, thêm domain Vercel vào redirect URLs/site URL nếu cấu hình Auth yêu cầu.

Không sử dụng secret key ở frontend và không cấp Vercel token nào không cần thiết.

## Responsive và kiểm thử quyền

Kiểm tra `/login`, `/player`, `/admin/tracks`, `/admin/users` ở 320, 375, 430, 768, 1024 và 1440px. Player có safe-area padding ở đáy; trên mobile bảng quản trị chuyển thành card và input có font 16px để tránh iOS zoom.

Phân quyền không chỉ là UI: protected layouts, `requireActiveUser`, `requireAdmin` và từng admin route handler đều kiểm tra server-side. Tài khoản bị khóa bị từ chối ở request tiếp theo; logout pause audio, xóa source và reset Zustand. Admin không thể tự khóa/xóa mình, và API chặn xóa/hạ quyền/khóa admin active cuối cùng.
