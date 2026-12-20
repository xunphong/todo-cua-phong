# Phong Work — ghi chú dự án

> Đọc file này trước khi tiếp tục chỉnh sửa project. Cập nhật lại sau mỗi thay đổi lớn.

## Mục đích
PWA quản lý task cho Phong Work, giao diện tiếng Việt. App dùng Supabase để lưu task/brand, chạy bằng HTML/CSS/JavaScript thuần, không có build tooling/package.json.

## Cấu trúc hiện tại
- `index.html` — markup UI, modal, các nút/handler inline `onclick`.
- `css/app.css` — stylesheet tổng; responsive và design tokens ở đầu file.
- `js/app.js` — state dùng chung, kết nối Supabase, task CRUD, lọc, lịch, bulk task, xếp lại lịch, khởi động app.
- `js/reports.js` — KPI/dashboard, biểu đồ và lịch sử báo cáo.
- `js/brands.js` — quản lý brand (thêm/sửa/ẩn, màu HEX).
- `js/reminders.js` — nhắc việc phía client, được nạp động sau khi app tải dữ liệu.
- `manifest.webmanifest` — metadata PWA, màu nền/primary.

Script được nạp cuối `index.html` theo thứ tự `reports.js`, `brands.js`, `app.js`. Đây là classic scripts, **không chuyển sang `type="module"` nếu chưa refactor inline handlers**: nhiều hàm được gọi trực tiếp từ thuộc tính HTML và dựa vào global scope.

## Kiến trúc / quy ước
- Vanilla JS; thư viện CDN hiện được dùng: Supabase JS, Chart.js, chartjs-plugin-datalabels.
- Không thêm dependency/build tool khi chưa có lý do rõ.
- Giữ `app.js` làm phần điều phối/state chung; tách những nhóm tương đối độc lập và đủ lớn (reports, brands).
- Hàm `iso()` xử lý ngày theo giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7), không phụ thuộc timezone của máy; ngày task dạng `YYYY-MM-DD`.
- Ghi chú, link, voice script, priority và ngày hạn gốc được đóng gói trong cột `note` qua `packMeta()` / `unpackMeta()` với prefix `[[PW_META]]`.
- Khi đổi vị trí `reminders.js`, nhớ sửa path được nạp trong `startApp()` của `js/app.js`.

## Giao diện
- Hướng thẩm mỹ hiện tại: Apple-inspired, tối giản, trẻ trung; nền sáng **xanh-trắng**, màu chính **cobalt** (`#5578F6` / `#405FCB`), điểm nhấn lavender (`#A58AE8`), coral (`#F08078`), teal (`#39A99A`). Palette kem/sage cũ đã bỏ.
- Font: **Inter** (Google Fonts variable `wght@400..800`, nạp trong `index.html`) đứng đầu cả `--font-body` và `--font-head`; fallback hệ thống `-apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif`. Inter cần mạng; offline sẽ fallback font hệ thống.
- Design tokens ở đầu `css/app.css`: `--bg-a:#F5F7FF`, `--bg-b:#EEF2FF`, `--paper:#FFFFFF`, `--paper-soft:#F6F7FC`, `--ink:#24263A`, `--ink-soft:#555A73`, `--muted:#858AA1`, `--line:#E7E9F2`, `--line-strong:#D6DAE8`, `--green:#5578F6`, `--green-dark:#405FCB`, `--green-soft:#E8EDFF`, `--green-tint:#F1F4FF`, `--video:#5688F5`, `--design:#A58AE8`, `--post:#F08078`, `--feedback:#39A99A`, `--danger:#C94E58`, `--danger-soft:#FCEDEF`.
- Màu danh mục/platform: `COLORS = { 'Edit Video':'#5688F5', 'Design':'#A58AE8', 'Đăng Bài':'#F08078', 'Feedback':'#39A99A' }`, `PLATFORM_COLORS = ['#5688F5','#A58AE8','#F08078','#39A99A']` trong `app.js`. Fallback brand/category trung tính: `#A7ACC2`, `#8A90A6`, `#D9DDEA`; fallback brand chính `#5578F6`.
- Màu brand do người dùng lưu trong Supabase **không được đổi** khi chỉnh palette.
- Đã đồng bộ palette cho: CSS (nút, tab, chip, focus ring, scrollbar, modal, lịch, form), Chart.js (`js/reports.js`), CSS inject của reminder (`js/reminders.js`), `theme-color` và `manifest.webmanifest`.
- Khi thêm màu mới, ưu tiên token sẵn có; tránh hardcode palette khác tông.

### Bố cục hero "Hôm nay"
- `.todayCard` là grid 2 cột trên desktop/tablet: trái là giờ/ngày/việc hôm nay (`.todayText`), phải là hộp KPI + thanh tiến độ (`.todaySide`). `.kpiRow` (4 ô thống kê) là hàng riêng full chiều ngang (`grid-column:1/-1`) có vạch chia dọc giữa các ô.
- Breakpoint: `≤900px` vẫn 2 cột co lại (`minmax(0,1fr) minmax(260px,340px)`), KPI full-width; `≤700px` về 1 cột, KPI chuyển 2×2 có vạch chia ngang/dọc; `≤400px` KPI xếp dọc trong từng ô.

## Các luồng chính
- Task: thêm/sửa/xóa, hoàn thành, tìm kiếm/lọc, chọn ngày trên calendar.
- Bộ lọc tháng của task mặc định là tháng hiện tại (`monthFilter = TODAY.slice(0, 7)`); qua tháng mới thì tự theo tháng mới nếu trước đó đang ở tháng hiện tại. Có thể chọn "Tất cả tháng" hoặc tháng khác thủ công; reset bộ lọc quay về tháng hiện tại. Tháng mặc định không bị tính là filter đang bật. `reportMonth` mặc định theo tháng hiện tại và tự chuyển khi qua tháng nếu đang theo tháng hiện tại.
- Báo cáo theo brand: `reportBrandFilter` ('' = tất cả, '__none__' = task không brand, còn lại là id brand) lọc đồng thời tổng task hoàn thành, biểu đồ danh mục, Video output, Posting output, bảng "Theo brand" và lịch sử tháng. Bảng "Theo brand" tổng hợp số task Đăng Bài/Edit Video đã hoàn thành, tổng task hoàn thành và tổng task của từng brand trong tháng (đang lọc theo phạm vi brand của báo cáo). Menu brand báo cáo liệt kê mọi brand kể cả brand đã ẩn để xem lại báo cáo cũ; bộ lọc brand báo cáo độc lập với bộ lọc brand danh sách task.
- Brand: CRUD/ẩn (không xóa task cũ), chọn màu HEX; brand `active` không có hoặc khác `false` vẫn được xem là active.
- Bulk: paste danh sách hoặc clipboard có hyperlink → xem trước → chọn brand/category/platform và ngày → insert Supabase. Tự chia ngày theo T2–T6; cần kiểm thử link và lịch ngày sau sửa.
- Replan: chỉ chọn task **Edit Video chưa xong và đã quá hạn** (`date < TODAY`), xem trước rồi cập nhật ngày vào các ngày làm việc T2–T6 bắt đầu từ ngày làm việc gần nhất.
- Reminders: client-side only, chỉ hoạt động khi trang đang mở; không ghi DB.

## Trạng thái công việc gần nhất
- Đã tách reports/dashboard và brand manager ra file riêng.
- Đã chuyển reminders vào `js/reminders.js` và cập nhật đường dẫn nạp.
- Đã khôi phục các hàm bulk task và replan bị thiếu; có xử lý lỗi mạng/DB và reset trạng thái nút.
- Đã sửa lọc brand active và style palette thống nhất hơn.
- Đã thay palette kem/sage bằng hệ cobalt/lavender/coral/teal; đồng bộ CSS, JS, chart, reminder, manifest và `theme-color`.
- Đã chuyển font toàn app sang Inter (Google Fonts variable) và bỏ link Montserrat/Open Sans không dùng.
- Đã bố cục lại hero "Hôm nay" (2 cột, KPI full-width) và cho bộ lọc tháng mặc định theo tháng hiện tại, tự chuyển khi sang tháng mới.
- Validation gần nhất: `node --check` thành công cho `js/app.js`, `js/reports.js`, `js/brands.js`, `js/reminders.js`; manifest parse JSON được; `git diff --check` không có lỗi whitespace đáng kể.
- Chưa có browser automation/test suite; chưa xác nhận thao tác DB live. Khi tiếp tục, ưu tiên mở PWA và thử CRUD task, bulk paste/link, replan trên Supabase test/đúng môi trường.

## Hướng dẫn khi sửa tiếp
1. Trước hết xem `git status` và đọc đúng các file/luồng liên quan; không ghi đè thay đổi đang có.
2. Tôn trọng schema Supabase hiện tại; không tự đổi tên cột hoặc thêm cột DB nếu chưa xác nhận schema.
3. Với UI, kiểm tra desktop + mobile và giữ accessibility (focus, label, trạng thái disabled/hidden).
4. Sau sửa, chạy `node --check` cho JS đã đổi, parse `manifest.webmanifest`, `git diff --check`; rà ID/hàm mà HTML inline gọi.
5. Báo rõ phần nào đã test offline/tĩnh và phần nào cần test trên Supabase/browser.

## Mốc tham chiếu gần nhất
Thư mục làm việc: `M:\Vs Code\todo-cua-phong` (Windows). `index.html` là entry point. Không có service worker được phát hiện trong lần rà gần nhất.
