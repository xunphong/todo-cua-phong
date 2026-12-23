# Phong Work — ghi chú dự án

> Đọc file này trước khi tiếp tục chỉnh sửa project. Cập nhật lại sau mỗi thay đổi lớn.

## Mục đích
PWA quản lý task cho Phong Work, giao diện tiếng Việt. App dùng Supabase để lưu task/brand, chạy bằng HTML/CSS/JavaScript thuần, không có build tooling/package.json.

## Cấu trúc hiện tại
- `index.html` — markup UI, modal, các nút/handler inline `onclick`.
- `css/app.css` — stylesheet tổng; responsive và design tokens ở đầu file.
- `js/app.js` — state dùng chung, kết nối Supabase, task CRUD, lọc, lịch, bulk task, xếp lại lịch, hàng đợi hôm nay, đồng hồ làm việc, đo thời gian việc (focus timer), nhắc tiến độ, khởi động app.
- `js/reports.js` — KPI/dashboard (cập nhật các số trong card "Hôm nay"), biểu đồ và lịch sử báo cáo.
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
- `.todayCard` (`#todayCard`) là bản thử "câu trả lời là việc tiếp theo" (đang thử, chưa quyết định giữ). Thứ tự: (1) `.todayHead` gồm ngày `#todayDate` và giờ `#todayClock`; (2) `#mustDo` việc tiếp theo, khối nổi bật duy nhất; (3) `.wcLine` một dòng `#wcStatus · #wcLeft · #wcFocus` cùng câu nhắc `#wcNudge`; (4) `<details class="todayMore">` "Chi tiết hôm nay" chứa KPI (`.kpiTop`, `#kpiProgress`, `.kpiRow` 4 ô), `#mustNext` (việc sau đó) và `#workClock` (`#wcFinish`, `#wcFocusLabel`) cùng dòng giờ làm.
- Bản backup trước khi thử nằm ở `_backup_hero_v1/` (index.html, css/app.css, js/app.js). Xóa thư mục này sau khi người dùng chọn bản giữ lại.
- Không dùng khung lồng nhau: chỉ `.mustDoItem.is-current` có nền. Các việc khác và các dòng số liệu chỉ dùng đường kẻ mảnh. Lý do: bản trước có khoảng 8 khung chồng nhau, nhìn như lưới ô vuông.
- Breakpoint: `≤900px` `.todayTop` vẫn 2 cột (`minmax(0,1fr) minmax(260px,340px)`); `≤700px` về 1 cột, `.clockGrid` 2×2, đồng hồ `clamp(34px,10vw,44px)`; `≤400px` KPI xếp dọc trong từng ô.
- Đồng hồ `#todayClock` cỡ `clamp(36px,4.6vw,44px)` trên desktop.
- Breakpoint: `≤900px` vẫn 2 cột co lại (`minmax(0,1fr) minmax(260px,340px)`), KPI full-width; `≤700px` về 1 cột, KPI chuyển 2×2 có vạch chia ngang/dọc; `≤400px` KPI xếp dọc trong từng ô.

## Các luồng chính
- Task: thêm/sửa/xóa, hoàn thành, tìm kiếm/lọc, chọn ngày trên calendar.
- Bộ lọc tháng của task mặc định là tháng hiện tại (`monthFilter = TODAY.slice(0, 7)`); qua tháng mới thì tự theo tháng mới nếu trước đó đang ở tháng hiện tại. Có thể chọn "Tất cả tháng" hoặc tháng khác thủ công; reset bộ lọc quay về tháng hiện tại. Tháng mặc định không bị tính là filter đang bật. `reportMonth` mặc định theo tháng hiện tại và tự chuyển khi qua tháng nếu đang theo tháng hiện tại.
- Báo cáo theo brand: `reportBrandFilter` ('' = tất cả, '__none__' = task không brand, còn lại là id brand) lọc đồng thời tổng task hoàn thành, biểu đồ danh mục, Video output, Posting output, bảng "Theo brand" và lịch sử tháng. Bảng "Theo brand" tổng hợp số task Đăng Bài/Edit Video đã hoàn thành, tổng task hoàn thành và tổng task của từng brand trong tháng (đang lọc theo phạm vi brand của báo cáo). Menu brand báo cáo liệt kê mọi brand kể cả brand đã ẩn để xem lại báo cáo cũ; bộ lọc brand báo cáo độc lập với bộ lọc brand danh sách task.
- Brand: CRUD/ẩn (không xóa task cũ), chọn màu HEX; brand `active` không có hoặc khác `false` vẫn được xem là active.
- Bulk: paste danh sách hoặc clipboard có hyperlink → xem trước → chọn brand/category/platform và ngày → insert Supabase. Tự chia ngày theo T2–T6; cần kiểm thử link và lịch ngày sau sửa.
- Replan: chỉ chọn task **Edit Video chưa xong và đã quá hạn** (`date < TODAY`), xem trước rồi cập nhật ngày vào các ngày làm việc T2–T6 bắt đầu từ ngày làm việc gần nhất.
- Hàng đợi hôm nay (`mustDoList()` trong `app.js`): task chưa xong có `date <= TODAY`, sắp theo ngày (quá hạn trước), rồi ưu tiên `urgent`, rồi `createdAt`. Việc đầu tiên là **việc đỏ / đang làm** (`currentTaskId`, `.task.is-current` trong danh sách Tasks cũng được tô đỏ). Tick việc đỏ thì việc kế tiếp tự lên đầu.
- Đồng hồ làm việc (`updateWorkClock()`): giờ làm T2–T6 `WORK_BLOCKS` = 08:30–12:00 và 13:00–17:30 (giờ Việt Nam). Hiển thị trạng thái, số phút còn lại trong ngày, giờ dự kiến xong hàng đợi (`planToday()` xếp từng việc vào các khối còn lại; "Không kịp hôm nay" nếu tràn), và thời gian đo việc đang làm.
- Ước lượng thời gian (`estimateMinutes(cat)`): trung bình các lần đo của danh mục, bỏ lần dưới 5 phút; nếu chưa có dữ liệu dùng mặc định `DEFAULT_MINUTES` (Edit Video 90, Design 45, Đăng Bài 15, Feedback 20 phút). **Các mặc định này là giả định, chưa được người dùng xác nhận.**
- Đo thời gian việc (focus timer): "▶ Bắt đầu đo" / "Hủy đo" trên việc đỏ. `startFocus(id)` ghi trạng thái vào localStorage; `finishFocus` chạy khi tick và lưu thời lượng. Chỉ đo được một việc một lúc; bắt đầu việc khác sẽ ghi đè. Đo theo đồng hồ tường, không tạm dừng nên thời gian nghỉ được tính vào.
- Nhắc tiến độ (`renderNudge()` / `nudgeText()`): câu nhắc hiển thị trong card; toast chỉ hiện một lần mỗi khung 30 phút trong giờ làm. Mục tiêu video ngày `DAILY_VIDEO_TARGET = 5`, chỉ tính task `Edit Video` đã xong trong ngày. Câu chứa "Sẽ thiếu" được tô đỏ (`.wcNudge.is-warn`).
- LocalStorage (không đồng bộ giữa các thiết bị, không lưu vào Supabase): `pw-durations-v1` (thời lượng đo, giữ 20 lần gần nhất mỗi danh mục) và `pw-focus-v1` (việc đang đo). Nếu thấy số liệu ước lượng bất thường, xóa `pw-durations-v1` trong DevTools.
- Việc quá hạn vẫn nằm đầu hàng đợi cho đến khi được replan hoặc hoàn thành. Chưa có quyết định về việc tự động dời ngày.

## Kiểm soát truy cập (PIN + thiết bị được cấp quyền)
- `tasks`/`brands` có RLS, policy gọi `public.pw_has_access()`. Hàm trả `true` khi `auth.uid()` có trong `public.pw_authorized_devices` với `authorized_until > now()`. Thiếu quyền thì Supabase trả 0 dòng (app hiện "Đã tải · chưa có task"), **dữ liệu không bị xoá**.
- `public.pw_unlock(p_pin text)` (SECURITY DEFINER) kiểm tra PIN 6 số với `public.pw_pin_security.pin_hash` (pgcrypto), sai 5 lần thì khoá 15 phút, đúng thì upsert `pw_authorized_devices` hạn 30 ngày.
- Màn hình PIN nằm inline trong `index.html` (`#pwPinDesign`, `#pwPinLayer`, `#pwPinPreviewLogic`) — lấy từ nhánh `feature/task-reminders-preview` (commit `11d2a40`, `7dd019e`). **Không xoá khối này**: thiếu nó thì thiết bị hết hạn sẽ không có cách mở khoá lại.
- Luồng khởi động: `js/app.js` chỉ gán `window.pwStartAfterUnlock = () => startApp();`, không tự gọi `startApp()` trong `init()`. Script PIN kiểm tra `rpc('pw_has_access')` trước, nếu chưa có quyền thì hiện form PIN; sau khi mở khoá mới gọi hook để tải task.
- Khi sửa luồng khởi động/PIN, tăng `?v=` của script trong `index.html` để tránh cache cũ.

## Trạng thái công việc gần nhất
- Đã tách reports/dashboard và brand manager ra file riêng.
- Đã chuyển reminders vào `js/reminders.js` và cập nhật đường dẫn nạp.
- Đã khôi phục các hàm bulk task và replan bị thiếu; có xử lý lỗi mạng/DB và reset trạng thái nút.
- Đã sửa lọc brand active và style palette thống nhất hơn.
- Đã thay palette kem/sage bằng hệ cobalt/lavender/coral/teal; đồng bộ CSS, JS, chart, reminder, manifest và `theme-color`.
- Đã chuyển font toàn app sang Inter (Google Fonts variable) và bỏ link Montserrat/Open Sans không dùng.
- Đã thêm hàng đợi hôm nay, đồng hồ làm việc, đo thời gian việc, nhắc tiến độ và tô đỏ việc hiện tại trong danh sách Tasks (xem mục "Các luồng chính").
- Đã gộp hero, KPI, hàng đợi, đồng hồ và nhắc tiến độ thành một card "Hôm nay" (`#todayCard`). Đã bỏ dòng tóm tắt `#todayLine` (đếm sai khi có việc quá hạn), bỏ khung lồng nhau và giảm cỡ đồng hồ.
- Đã sửa `#wcNudge`, `#mustDo`, `#workClock` bị trùng ID khi có hai khối cũ còn sót trong HTML.
- Đề xuất thiết kế kiểu Apple (chưa làm): một việc nổi bật với nút "Bắt đầu" và "Dời sang ngày mai", KPI dạng vòng tròn, đồng hồ và danh sách "Tiếp theo" để sau nút "Xem chi tiết", chỉ dùng 3 cỡ chữ và một màu nhấn. Chờ người dùng chọn có làm bản thử hay không.
- Validation gần nhất: `node --check` thành công cho `js/app.js`, `js/reports.js`; cân thẻ `<div>` trong `index.html` (142/142). Đã kiểm tra tĩnh (grep ID, không trùng ID). **Chưa mở trình duyệt để xem layout desktop/mobile.** Các lần kiểm tra trước đó: `js/brands.js`, `js/reminders.js` chạy `node --check`; manifest parse JSON; `git diff --check` không có lỗi đáng kể.
- Chưa test trong trình duyệt các mục sau: tick việc đỏ và việc kế tiếp có lên đầu không, đo thời gian và lưu localStorage, câu nhắc đổi màu khi thiếu việc, layout ≤700px.
- Việc chưa quyết định: xác nhận các thời lượng mặc định; xử lý việc quá hạn (replan sang hôm nay hay để nguyên); có thêm nút tạm dừng đo không; có reset `pw-focus-v1` khi sang ngày mới không.
- Chưa có browser automation/test suite; chưa xác nhận thao tác DB live. Khi tiếp tục, ưu tiên mở PWA và thử CRUD task, bulk paste/link, replan trên Supabase test/đúng môi trường.

## Hướng dẫn khi sửa tiếp
1. Trước hết xem `git status` và đọc đúng các file/luồng liên quan; không ghi đè thay đổi đang có.
2. Tôn trọng schema Supabase hiện tại; không tự đổi tên cột hoặc thêm cột DB nếu chưa xác nhận schema.
3. Với UI, kiểm tra desktop + mobile và giữ accessibility (focus, label, trạng thái disabled/hidden).
4. Sau sửa, chạy `node --check` cho JS đã đổi, parse `manifest.webmanifest`, `git diff --check`; rà ID/hàm mà HTML inline gọi.
5. Báo rõ phần nào đã test offline/tĩnh và phần nào cần test trên Supabase/browser.

## Mốc tham chiếu gần nhất
Thư mục làm việc: `M:\Vs Code\todo-cua-phong` (Windows). `index.html` là entry point. Không có service worker được phát hiện trong lần rà gần nhất.
