# Spec — Giao diện kính lỏng Ngân hà và đổi chủ đề trong app

**Epic ID:** `KM-015`
**Owner:** Product Owner
**Status:** Draft
**Created:** `2026-12-09`
**Traces to:** `intent.md`

---

## 1. Overview

> *One paragraph: what this is, and which line of `intent.md` it serves.*

KM-015 thay diện mạo phẳng, màu đặc của app bằng diện mạo kính lỏng chủ đề **Ngân hà** mà originator đã chọn trên bản mẫu (`docs/epics/KM-015/design/`). Diện mạo mới áp lên mọi màn đang có, ở cả chế độ tối và sáng. App có thêm chỗ chọn chủ đề (lúc đầu chỉ có Ngân hà) và chế độ Hệ thống / Tối / Sáng, lưu riêng trên từng thiết bị. Kèm theo là ba chỗ dùng mà originator chọn đưa vào cùng lúc: xem lại master password đang gõ, dải thông báo đồng bộ ngay trên màn chính, và lọc item theo tên môi trường trên mọi project. Tìm kiếm thu hẹp trong bộ lọc đang chọn và cho thấy rõ điều đó. Cấu trúc và luồng của app giữ nguyên. Spec phục vụ intent §1 ("mỗi lần mở app, thứ hiện ra không phải thứ originator muốn dùng hằng ngày"; "app không cho chọn gì") và toàn bộ §5.

## 2. Constraints applied

> *The skills, standards and docs loaded before writing this spec. A reviewer must
> be able to tell what this spec was bound by.*

| Source | What it constrains |
|---|---|
| `CLAUDE.md` | `.claude/CLAUDE.md`: JavaScript thuần, không build, không phụ thuộc bên thứ ba (ngoại lệ duy nhất là `wrangler`); phân lớp `ui/` → `app.js` → … → `core/`; CSP chỉ `'self'`, không `<script>`/`<style>` inline, không `style="…"`, không `on*="…"`, không tài nguyên ngoài origin; không `innerHTML` với dữ liệu người dùng; không ghi password hay secret ra `console`, lỗi, URL; test chỉ dùng `node:test`; các lệnh `npm test`, `test:browser`, `test:server`, `test:sync`. `~/.claude/CLAUDE.md`: công cụ tìm kiếm, không ảnh hưởng spec |
| `.aidlc/workspace.yaml`, `state.json`, `inputs.json` | `artifact_language: vi`; `strict_mode: true`; chưa có feedback hay lần từ chối; `from_epic: KM-003`, `also_from: KM-004, KM-006`. Không có project skill nào ràng buộc thêm |
| `docs/epics/KM-015/artifacts/intent.md`, `KM-015.md` | Phạm vi, quyết định của originator (2026-12-09), "Not this", 6 câu hỏi mở, tiêu chí "Kiểm được khi" |
| `docs/epics/KM-015/design/` (12 tệp, đã đọc 2026-12-09) | Diện mạo Ngân hà: cảnh nền, bề mặt kính, bảng màu tối/sáng, font Inter 400–700, chuyển động và xử lý giảm chuyển động, cách vẽ nút Hiện/Che, dải đồng bộ, lọc env, màn chọn chủ đề. Bản mẫu dùng style inline, script inline và font từ Google Fonts, nên chỉ để nhìn, không chép cách hiện thực |
| `docs/epics/KM-003/artifacts/spec.md` | FR17 (thứ tự project/env), FR18 (màu env), FR19 (cảnh báo `prod`), FR41 (che secret), FR43 (bộ lọc), FR44 (tìm kiếm), FR45 (sáng/tối theo hệ thống, bị thay), FR46 (3 cột / xếp chồng), NFR08 (hiệu năng), NFR09 (360px, 44×44), NFR10 (trợ năng, 4,5:1), AC42, AC51 |
| `docs/epics/KM-004/artifacts/intent.md`, `plan.md` | Service Worker chỉ precache danh sách cố định, không cache lúc chạy, không `/api/*`; 3 lần chạm tới copy; ô nhập 16px; lớp che `#shield`; giới hạn đã đo: ảnh màn đa nhiệm trên giả lập Android và iOS giữ nội dung đang hiện, và lúc mở màn đa nhiệm trang không có sự kiện nào |
| `docs/epics/KM-006/artifacts/spec.md` | FR31 (trạng thái chung, thứ tự ưu tiên), FR33 (chi tiết đồng bộ), FR34 ("Đồng bộ ngay"), FR35, FR36 (badge và tô sáng xung đột), NFR11 (không chỉ dựa vào màu, vùng `status`), NFR12 (giả lập Android, iOS, tab và app đã cài) |
| `docs/epics/KM-012/KM-012.md` | Việc tự che lại secret trên mobile thuộc KM-012; spec này chỉ xử lý master password ở các màn nhập |
| `docs/07-features.md` | F-VIEW-01, F-VIEW-02, F-SYNC-02, F-PWA-04, F-PWA-05; § "Thiết kế giao diện"; bảng "Thông báo và trạng thái"; nguyên tắc mobile |
| `docs/04-security.md` | Chuỗi CSP nguyên văn (không có chỉ thị cho font, nên `default-src 'none'` chặn font), dòng "Màn đa nhiệm", "Ẩn secret" |
| `src/public/` và `test/` (đã đọc, 2026-12-09) | Một tệp CSS, token màu dạng hex, tối/sáng chỉ theo `prefers-color-scheme`, không có chuyển động; cài đặt thiết bị lưu cục bộ, chưa có khoá chủ đề; app shell precache ~374 KB, chưa có font. Bộ lọc `all`/`unassigned`/`expiring`/`project`/`env`, không có bộ lọc Yêu thích; chọn bộ lọc thì xoá chữ đang tìm; đang tìm thì kết quả vẫn bị giới hạn trong bộ lọc nhưng giao diện giấu điều đó. Trạng thái đồng bộ ở thanh dưới (desktop) và chấm đầu trang (mobile), nút xử lý chỉ ở hộp thoại Đồng bộ. Không ô master password nào có nút hiện. Test đang khoá diện mạo cũ: `test/ui-static.test.js` (tương phản tính từ hex), `test/e2e/sweep.e2e.js` (nền tối đúng `rgb(18, 20, 23)`), các test so chuỗi CSP |
| Trả lời của originator (2026-12-09, phiên `/spec`) | Quyết định ở Concern 3, 4, 5, 7 |

## 3. User scenarios

### 3.1 Primary flow
> *Given / when / then, from the user's point of view.*

1. *Given* app đã cài, chưa từng chọn chủ đề, hệ điều hành đang ở chế độ tối *when* mở app *then* màn mở khoá hiện diện mạo Ngân hà tối: cảnh trời sao có dải ngân hà, bề mặt kính, chữ Inter.
2. *When* gõ master password rồi bấm **Hiện** *then* thấy thứ vừa gõ; *when* bấm **Mở khoá** *then* ô lại che và app mở khoá như trước.
3. *Given* máy đang offline *then* ngay trên màn chính có dải thông báo nói đang không kết nối được, lần đồng bộ thành công gần nhất, và nút **Đồng bộ ngay**, không cần mở hộp thoại Đồng bộ.
4. *When* chọn bộ lọc môi trường `prod` *then* thấy mọi item gán vào một env tên `prod` ở bất kỳ project nào; *when* gõ tìm `stripe` *then* chỉ thấy item khớp trong `prod`, bộ lọc `prod` vẫn hiện là đang chọn; *when* chọn **Tất cả** *then* tìm `stripe` trên cả vault.
5. *When* mở Cài đặt, chọn chế độ **Sáng** *then* toàn app đổi sang Ngân hà sáng ngay, không tải lại; *when* tải lại hoặc mở lại khi offline *then* vẫn là Ngân hà sáng; máy khác của cùng tài khoản không đổi.
6. *When* chọn lại **Hệ thống** rồi đổi chế độ của hệ điều hành *then* app đổi theo ngay, không tải lại.

### 3.2 Edge and error paths
> *Dependency down, permission denied, empty state, boundary inputs, interruption
> and recovery.*

- **Giảm chuyển động:** hệ điều hành bật giảm chuyển động *then* cảnh nền đứng yên, icon đồng bộ không xoay, không có chuyển động nào; diện mạo còn lại giữ nguyên.
- **Trình duyệt không làm mờ được nền phía sau:** bề mặt hiện đục hơn, chữ vẫn đạt tương phản.
- **Chủ đề đã lưu không còn** (ví dụ chủ đề thử đã gỡ): app dùng Ngân hà, giữ chế độ sáng/tối đã chọn, không báo lỗi.
- **Không đọc được lựa chọn đã lưu** (lưu trữ thiết bị bị xoá, chế độ riêng tư): dùng mặc định Ngân hà + Hệ thống.
- **Mở app lần đầu khi offline sau khi đã cài:** chữ vẫn là Inter, có đủ dấu tiếng Việt.
- **Master password đang hiện rồi bỏ đó:** sau 15 giây tự che; chuyển app khác, cửa sổ mất focus, gửi form (đúng hay sai mật khẩu), rời màn hay đóng hộp thoại đều che lại. Chữ đã gõ giữ nguyên.
- **Trạng thái đồng bộ đổi khi dải đang hiện:** dải đổi theo trạng thái ưu tiên cao nhất; hết trạng thái cần chú ý thì dải mất. Chưa đăng ký, đã đăng xuất, đang đồng bộ, có thay đổi chờ, đã đồng bộ: không có dải.
- **"Đồng bộ ngay" trên dải khi offline:** báo ngay không có mạng (KM-006 FR34), không tạo lượt thứ hai.
- **Bộ lọc môi trường:** vault chưa có env nào thì nhóm này không có mục; tên `Prod`, `prod `, `PROD` ở các project khác nhau gộp thành một mục; env đã xoá hoặc thuộc project đã xoá không tạo mục; item gán vào hai env cùng tên chỉ hiện một lần; mục có 0 item thì hiện trạng thái trống như bộ lọc rỗng hôm nay.
- **Tìm không ra trong bộ lọc:** thông điệp nêu chữ đang tìm và bộ lọc đang chọn, có lối tìm trên cả vault.
- **Đổi bộ lọc khi đang có chữ tìm:** chữ tìm giữ nguyên, kết quả theo bộ lọc mới.
- **Trang chủ trên mobile** không phải một bộ lọc: ô tìm ở đó tìm trên cả vault như hôm nay.
- **Đang khoá:** dải đồng bộ không hiện trên màn mở khoá; chủ đề vẫn áp dụng. Chọn chủ đề chỉ làm được khi đã mở khoá, vì Cài đặt chỉ có ở màn chính (Concern 15).

## 4. Functional requirements

| Id | Requirement | Priority | Traces to |
|---|---|---|---|
| `KM-015-FR01` | Mọi màn và thành phần đang có mang diện mạo Ngân hà ở cả chế độ tối và sáng: tạo tài khoản, đăng nhập, mở khoá, lỗi; trang chủ mobile; cột điều hướng; danh sách; chi tiết; thêm/sửa item; mọi hộp thoại (đăng ký, đăng nhập, thay tài khoản, đăng xuất, cài đặt, đồng bộ, lịch sử, project/env, sinh mật khẩu, quét QR, fork, xác nhận); thông báo copy, thanh bản mới, lớp che khi chuyển nền; mọi trạng thái trống. Diện mạo gồm: cảnh nền trời sao có dải ngân hà, sao băng, hành tinh có vành; bề mặt kính mờ nền phía sau; bảng màu tối và sáng; chữ Inter; bo góc dạng viên thuốc. Đối chiếu bằng mắt với `docs/epics/KM-015/design/` | Must | §5 "Mọi màn đang có trông như bản mẫu Ngân hà ở cả chế độ tối và sáng" |
| `KM-015-FR02` | Cấu trúc và luồng giữ nguyên: cùng các màn, nút, bộ lọc, thứ tự thao tác, phím tắt; 3 cột từ 900px, xếp chồng dưới 900px; tab env ngang, Gần đây, Yêu thích trên mobile; tối đa 3 lần chạm từ mở khoá tới copy. Phần tử chỉ có trong bản mẫu mà app không có thì không thêm (xem §7). Ngoại lệ duy nhất là FR11–FR17 | Must | §5 "Chỉ đổi diện mạo" |
| `KM-015-FR03` | Câu chữ đang có giữ nguyên, dùng "item". Câu chữ mới chỉ có ở phần mới (chủ đề, chế độ, Hiện/Che, dải đồng bộ, bộ lọc môi trường, thông điệp tìm trong bộ lọc) | Must | §5 "Câu chữ dùng item" |
| `KM-015-FR04` | Cài đặt có mục **Chủ đề**: danh sách chủ đề, mỗi chủ đề có ảnh xem trước, lúc đầu chỉ có Ngân hà. Chủ đề đang chọn có dấu hiệu không chỉ dựa vào màu và được trình đọc màn hình báo là đang chọn. Chọn chủ đề thì áp dụng ngay, không tải lại | Must | §5 "chọn được chủ đề (lúc đầu chỉ có Ngân hà)" |
| `KM-015-FR05` | Cài đặt có mục **Giao diện** với ba lựa chọn: **Hệ thống** (mặc định), **Tối**, **Sáng**. Ở Hệ thống, app theo chế độ của hệ điều hành và đổi theo ngay khi hệ điều hành đổi, không tải lại. Ở Tối hoặc Sáng, app giữ chế độ đó bất kể hệ điều hành. Thay `KM-003-FR45` | Must | §5 "ba lựa chọn: Hệ thống (mặc định), Tối, Sáng"; §1 "Đổi so với epic trước" |
| `KM-015-FR06` | Chủ đề và chế độ là lựa chọn của thiết bị: còn sau khi tải lại, khoá rồi mở khoá, đăng xuất, cập nhật app và mở offline; áp dụng cả trên màn tạo tài khoản, đăng nhập, mở khoá. Lựa chọn không nằm trong vault, không đồng bộ, không gửi lên server, không được tính là thay đổi chờ đồng bộ | Must | §5 "của từng thiết bị"; "lựa chọn còn sau khi tải lại và khi mở offline"; "Đổi trên máy này không làm máy kia đổi theo" |
| `KM-015-FR07` | Khi mở hoặc tải lại app, khung hình đầu tiên có nội dung đã dùng đúng chủ đề và chế độ đã chọn, không thấy chế độ khác nháy qua | Should | §5 "lựa chọn còn sau khi tải lại" |
| `KM-015-FR08` | Chủ đề đã lưu không còn trong app thì dùng Ngân hà và giữ chế độ đã chọn; lựa chọn không đọc được thì dùng Ngân hà + Hệ thống. Không báo lỗi, không chặn mở khoá | Must | §5 "Thêm một chủ đề thứ hai…" (gỡ chủ đề thử) |
| `KM-015-FR09` | Thêm một chủ đề chỉ cần thêm bộ giá trị diện mạo của nó (màu, cảnh nền, bề mặt, ảnh xem trước, cả tối lẫn sáng) và đăng ký nó vào danh sách chủ đề. Không phải sửa bố cục, màn, luồng hay mã của từng màn. Chủ đề nào cũng phải có đủ chế độ tối và sáng và đạt NFR01 | Must | §5 "Thêm một chủ đề thứ hai không phải sửa bố cục hay từng màn" |
| `KM-015-FR10` | Chữ giao diện dùng Inter, độ đậm 400, 500, 600, 700, có đủ ký tự tiếng Việt, đi kèm app và có sẵn offline ngay từ lần cài đầu; không tải gì từ ngoài origin. Giá trị secret và chỗ đang dùng chữ đều nét giữ chữ đều nét | Must | §5 "Kiểu chữ giống bản mẫu và vẫn có khi offline"; "Mở app lần đầu khi offline…" |
| `KM-015-FR11` | Mỗi ô nhập master password (mở khoá, tạo tài khoản, đăng nhập, đăng ký; màn có hai ô thì mỗi ô một nút, độc lập) có nút **Hiện** / **Che** chuyển giữa che và hiện chữ đã gõ. Nút có tên cho trình đọc màn hình và báo trạng thái đang hiện hay đang che. Bấm nút không đổi chữ đã gõ, không đổi kết quả đo độ mạnh. Mỗi lần màn hay hộp thoại hiện ra, ô bắt đầu ở trạng thái che | Must | §1 "Gõ master password mà không xem lại được"; §5 "xem lại được master password đang gõ" |
| `KM-015-FR12` | Master password đang hiện tự che lại khi xảy ra điều đầu tiên trong: 15 giây kể từ lúc bấm Hiện; gửi form (đúng hay sai); trang bị ẩn hoặc cửa sổ mất focus; rời màn hoặc đóng hộp thoại; app khoá. Chữ đã gõ giữ nguyên | Must | §7 câu 4 (Concern 4) |
| `KM-015-FR13` | Khi trạng thái chung của đồng bộ (KM-006 FR31) là **Lỗi đồng bộ**, **Cần đăng nhập lại** hoặc **Offline**, màn chính có một dải thông báo gồm: ký hiệu và chữ của trạng thái như ở thanh trạng thái; lời giải thích (Lỗi: nguyên nhân như ở hộp thoại Đồng bộ; Cần đăng nhập lại: phiên đã hết, dữ liệu và thay đổi vẫn giữ trên máy; Offline: không kết nối được server, thời điểm thành công gần nhất); và một nút xử lý (Lỗi, Offline: **Đồng bộ ngay**, hành vi như KM-006 FR34; Cần đăng nhập lại: **Đăng nhập lại**, mở đúng luồng đăng nhập lại đang có). Trạng thái khác thì không có dải. Thanh trạng thái, chấm trạng thái và hộp thoại Đồng bộ giữ nguyên | Must | §1 "lời giải thích và nút xử lý chỉ thấy sau khi mở phần Đồng bộ"; §5 "thấy ngay trên màn chính" |
| `KM-015-FR14` | Chỉ có một dải tại một thời điểm, theo thứ tự ưu tiên của KM-006 FR31; đổi theo khi trạng thái đổi, mất khi hết trạng thái cần chú ý, không có nút tắt. Dải thấy được mà không cần cuộn: trên desktop ở mọi lựa chọn bộ lọc và item; trên mobile ở trang chủ và màn danh sách. Dải được thông báo qua vùng `status`, không chiếm focus | Must | §5 "thấy ngay trên màn chính"; intent §1 "Kế thừa, không đổi" (FR31) |
| `KM-015-FR15` | Có nhóm bộ lọc **Môi trường**, mỗi mục là một tên env sống có trong vault đang mở, gộp các env cùng tên ở mọi project (không phân biệt hoa thường, bỏ khoảng trắng đầu cuối), kèm số item. Chọn một mục thì danh sách gồm mọi item có ít nhất một env sống mang tên đó; item chỉ hiện một lần. Env đã xoá hoặc thuộc project đã xoá không tạo mục và không tính. Trên desktop nhóm nằm ở cột điều hướng cùng các bộ lọc đang có; trên mobile là một mục trên trang chủ như mục Dự án. Chỉ chọn một bộ lọc tại một thời điểm, như hôm nay. Thứ tự mục theo lần xuất hiện đầu tiên theo thứ tự project rồi env (KM-003 FR17). Cảnh báo `prod` khi copy (KM-003 FR19) không đổi | Must | §1 "Muốn xem mọi item của một môi trường… trên cả kho"; §5 "xem được item theo tên môi trường trên cả kho"; §7 câu 5 (Concern 5) |
| `KM-015-FR16` | Tìm kiếm thu hẹp trong bộ lọc đang chọn, với mọi bộ lọc: Tất cả, Chưa gán, Sắp hết hạn, theo Project, theo Env, theo Môi trường. Tất cả và ô tìm ở trang chủ mobile tìm trên cả vault. Đang tìm thì bộ lọc vẫn hiện là đang chọn, tiêu đề danh sách nêu cả chữ tìm lẫn bộ lọc, tab env vẫn hiện. Đổi bộ lọc khi đang có chữ tìm thì giữ chữ tìm. Xoá chữ tìm thì về danh sách đầy đủ của bộ lọc. Trường được tìm và cách so khớp giữ nguyên KM-003 FR44 | Must | §5 "Tìm kiếm kết hợp với mọi bộ lọc"; "bỏ bộ lọc thì tìm trên cả vault"; §1 "Đổi so với epic trước" |
| `KM-015-FR17` | Tìm không ra trong một bộ lọc khác Tất cả thì thông điệp trạng thái trống nêu chữ đang tìm và bộ lọc, kèm một nút chuyển sang Tất cả mà giữ chữ tìm | Should | §5 "bỏ bộ lọc thì tìm trên cả vault như trước" |
| `KM-015-FR18` | Chuyển động chỉ gồm: cảnh nền (sao lấp lánh, tinh vân trôi, sao băng, vành hành tinh nghiêng) với chu kỳ từ 6 giây trở lên, và icon xoay ở trạng thái Đang đồng bộ. Khi hệ điều hành bật giảm chuyển động thì không có chuyển động nào | Must | §1 "chuyển động nhẹ"; §5 "ai bật giảm chuyển động thì không thấy chuyển động" |
| `KM-015-FR19` | Trạng thái đồng bộ, badge và tô sáng xung đột giữ nghĩa, chữ, ký hiệu và thứ tự ưu tiên của KM-006 FR31, FR35, FR36; màu lấy từ bảng màu của chủ đề nhưng giữ cùng tông (xanh lá: đã đồng bộ; xanh dương: đang đồng bộ; vàng: thay đổi chờ, xung đột; đỏ: lỗi, cần đăng nhập lại; xám: offline, chỉ trên máy này, đã đăng xuất) | Must | intent §1 "Kế thừa, không đổi"; §5 "trạng thái vẫn không chỉ dựa vào màu" |
| `KM-015-FR20` | Bảng màu env giữ đúng sáu màu và tên màu của KM-003 FR18; mỗi màu có dạng tối và sáng của chủ đề. Màu đã gán cho env không đổi | Must | intent §1 "Kế thừa"; KM-015.md (FR18, AC15) |
| `KM-015-FR21` | Màu thanh trình duyệt và thanh trạng thái của hệ điều hành (khi app hỗ trợ) theo chế độ đang dùng, kể cả khi chọn Tối hay Sáng khác hệ điều hành | Should | §5 "trông như bản mẫu" |
| `KM-015-FR22` | Tài liệu khớp hành vi mới trong cùng thay đổi: `docs/07-features.md` (F-PWA-05, F-VIEW-01, F-VIEW-02, F-SYNC-02, § "Thiết kế giao diện", bảng "Thông báo và trạng thái"); `docs/04-security.md` (CSP thêm font cùng origin, giới hạn khi hiện master password); `docs/epics/KM-003/artifacts/spec.md` ghi chú FR45, AC42 bị thay và AC51 đo theo NFR01 của epic này | Must | §5 "Tài liệu… khớp hành vi mới" |

## 5. Non-functional requirements

| Id | Requirement | Target |
|---|---|---|
| `KM-015-NFR01` | Tương phản, đo được bằng test tự động không cần chụp màn | Mọi cặp chữ/bề mặt ở cả hai chế độ, mọi chủ đề đăng ký: chữ ≥ 4,5:1; vòng focus và viền ô nhập ≥ 3:1 với nền kề. Với bề mặt kính: ghép lớp phủ của bề mặt (theo độ trong của nó) lên **từng** màu có trong cảnh nền ở độ đậm tối đa (nền, tinh vân, lõi ngân hà, hành tinh, sao), lấy kết quả xấu nhất; bỏ qua làm mờ vì làm mờ chỉ pha trộn các màu đó. Chữ nằm thẳng trên cảnh nền thì tính trên từng màu cảnh nền. Giá trị tính từ chính bộ giá trị diện mạo của chủ đề. Ngưỡng của KM-003 NFR10 giữ nguyên |
| `KM-015-NFR02` | Trợ năng kế thừa | KM-003 NFR09, NFR10 và KM-006 NFR11 giữ nguyên cho mọi màn, kể cả phần mới: dùng được chỉ bằng bàn phím, có tên cho trình đọc màn hình, focus thấy được, hộp thoại giữ focus, vùng chạm ≥ 44×44 px, ô nhập ≥ 16px trên mobile, không cuộn ngang ở 360px và 899px |
| `KM-015-NFR03` | Giảm chuyển động | Khi giả lập `prefers-reduced-motion: reduce`: 0 animation và transition đang chạy trên trang ở mọi màn, kể cả trạng thái Đang đồng bộ |
| `KM-015-NFR04` | Hiệu năng trên máy dev (Chrome, trung vị 5 lần) | Ngưỡng KM-003 NFR08 giữ nguyên: mở khoá vault 200 KB ≤ 1,5 s; lưu với vault ~1 MB ≤ 500 ms; lọc, gõ tìm, chọn bộ lọc Môi trường với 500 item ≤ 100 ms mỗi lần. Đổi chủ đề hoặc chế độ: diện mạo mới hiện trong ≤ 200 ms |
| `KM-015-NFR05` | Độ mượt trên giả lập Android (máy Mac của originator), Chrome, cả tab và app đã cài | Cuộn danh sách 200 item và chuyển màn trang chủ → danh sách → chi tiết → quay lại, 5 lần: trung vị thời gian khung ≤ 17 ms, p95 ≤ 33 ms. Số đo (kèm cấu hình giả lập) ghi trong `implement.md`; giả lập iOS ghi số đo, không có ngưỡng. Không đạt thì theo Concern 1 |
| `KM-015-NFR06` | Dung lượng app shell (đường cơ sở 2026-12-09: ~374 KB) | Tệp font cộng lại ≤ 400 KB. Phần tăng không phải font ≤ 100 KB. Ghi cỡ trước/sau và thời gian cài lần đầu trên giả lập Android vào `implement.md` |
| `KM-015-NFR07` | CSP và nguồn tải | App phục vụ dưới đúng chuỗi CSP ở 04 sau khi thêm duy nhất quyền tải font từ cùng origin (Concern 8). Đi qua mọi luồng ở cả hai chế độ: 0 vi phạm CSP, 0 request ra ngoài origin. Không `<script>`/`<style>` inline, không `style="…"`, không `on*="…"`, không `innerHTML` với dữ liệu người dùng; không thêm phụ thuộc bên thứ ba |
| `KM-015-NFR08` | Riêng tư | Lựa chọn chủ đề và chế độ không chứa dữ liệu vault hay danh tính; không gửi lên server (0 request mới khi đổi lựa chọn); không đổi số lần ghi vault. Master password đang hiện không xuất hiện trong `console`, lỗi, URL hay dữ liệu lưu trên máy. Giới hạn đã biết: ảnh màn đa nhiệm có thể giữ master password đang hiện trong tối đa 15 giây (Concern 4) |
| `KM-015-NFR09` | Tương thích | Bắt buộc: Chrome desktop; Chrome trên giả lập Android; Safari trên giả lập iOS; cả tab và app đã cài (KM-006 NFR12). Safari desktop: chạy luồng chính, lỗi ghi vào artifact. Nơi không làm mờ được nền thì bề mặt đục hơn và vẫn đạt NFR01 |
| `KM-015-NFR10` | Kiểm thử và hồi quy | `npm test`, `npm run test:browser`, `npm run test:e2e`, `npm run test:server`, `npm run test:sync` xanh. Mỗi FR có ít nhất một test chỉ rõ id, hoặc một mục kiểm tay trong `verify.md`. Mỗi test cũ bị đổi được liệt kê trong `implement.md` kèm lý do, không sinh lại cho xanh |

## 6. Acceptance criteria

| Id | Given / When / Then |
|---|---|
| `KM-015-AC01` | *Given* desktop 1280×800, giả lập Android và iOS *when* originator đi qua mọi màn và hộp thoại liệt kê ở FR01 ở chế độ Tối rồi Sáng *then* mọi màn mang diện mạo Ngân hà như bản mẫu; originator ghi nhận đạt hoặc không theo từng màn trong `verify.md`, kèm ảnh chụp (FR01) |
| `KM-015-AC02` | *Given* bộ test e2e hiện có của KM-003, KM-004, KM-006 *when* chạy *then* mọi luồng vẫn đạt; vẫn 3 cột ở 900px, xếp chồng ở 899px và 360px, copy được trong ≤ 3 lần chạm sau mở khoá; không có thanh tab dưới, bộ chọn vault, thùng rác hay số thiết bị (FR02) |
| `KM-015-AC03` | *Given* chuỗi giao diện trước và sau epic *when* so *then* chuỗi cũ không đổi, chỉ thêm chuỗi của phần mới; vẫn dùng "item" (FR03) |
| `KM-015-AC04` | *Given* mở Cài đặt *then* có mục Chủ đề với Ngân hà có ảnh xem trước, được báo là đang chọn bằng chữ hoặc ký hiệu và cho trình đọc màn hình; *when* chọn một chủ đề khác (chủ đề thử) *then* diện mạo đổi trong ≤ 200 ms, không tải lại (FR04, NFR04) |
| `KM-015-AC05` | *Given* chưa từng chọn chế độ *then* đang ở Hệ thống; *when* đổi chế độ hệ điều hành sáng ↔ tối *then* app đổi theo, không tải lại; *when* chọn Tối rồi đổi hệ điều hành sang sáng *then* app vẫn tối; *when* chọn Sáng *then* app sáng dù hệ điều hành tối (FR05) |
| `KM-015-AC06` | *Given* đã chọn Sáng *when* tải lại; khoá rồi mở khoá; đăng xuất; cập nhật app lên bản mới; ngắt mạng rồi mở app *then* lần nào cũng là Ngân hà sáng, kể cả trên màn mở khoá và đăng nhập (FR06) |
| `KM-015-AC07` | *Given* hai thiết bị cùng tài khoản đang đồng bộ *when* đổi chế độ trên máy A *then* máy B không đổi; trên máy A không có request mới, không có thay đổi chờ, vault không bị ghi (FR06, NFR08) |
| `KM-015-AC08` | *Given* đã chọn chế độ khác hệ điều hành *when* tải lại và ghi lại các khung hình từ lúc bắt đầu *then* khung hình đầu tiên có nội dung đã ở chế độ đã chọn (FR07) |
| `KM-015-AC09` | *Given* lựa chọn đã lưu trỏ tới một chủ đề không còn *when* mở app *then* app dùng Ngân hà, giữ chế độ đã chọn, không có lỗi và mở khoá được; *given* lựa chọn đã lưu hỏng hoặc bị xoá *then* dùng Ngân hà + Hệ thống (FR08) |
| `KM-015-AC10` | *Given* một chủ đề thử có màu và cảnh nền khác hẳn, đủ tối và sáng *when* thêm nó *then* thay đổi chỉ gồm bộ giá trị diện mạo của nó và một mục đăng ký, không đụng mã bố cục hay mã từng màn; nó hiện trong mục Chủ đề, chọn được, đạt NFR01; gỡ nó ra thì AC09 xảy ra. Diff của lần thử ghi vào `implement.md`, chủ đề thử không giữ lại (FR09) |
| `KM-015-AC11` | *Given* app đã cài trên giả lập Android và iOS rồi ngắt mạng *when* mở app lần đầu sau khi cài *then* chữ hiện bằng Inter đủ bốn độ đậm, chữ có dấu (`Đã khoá`, `Mở khoá`, `ệ`, `ữ`) đúng font; theo dõi mạng không có request font ra ngoài origin (FR10, NFR07) |
| `KM-015-AC12` | *Given* màn mở khoá, tạo tài khoản, đăng nhập, đăng ký *then* mỗi ô master password có nút Hiện/Che riêng, bắt đầu ở trạng thái che, có tên và trạng thái cho trình đọc màn hình, dùng được bằng bàn phím; *when* gõ `Mật khẩu ệ 123` rồi bấm Hiện *then* thấy đúng chuỗi đó; bấm Che thì che lại; chuỗi và mức độ mạnh không đổi (FR11) |
| `KM-015-AC13` | *Given* master password đang hiện *when* lần lượt: chờ 15 giây; gửi form sai mật khẩu; gửi form đúng; ẩn trang; cửa sổ mất focus; đóng hộp thoại; app khoá *then* mỗi lần ô đều che lại, chữ đã gõ còn nguyên (trừ khi luồng cũ tự xoá); 14 giây thì vẫn hiện (FR12) |
| `KM-015-AC14` | *Given* tạo lần lượt Lỗi đồng bộ, Cần đăng nhập lại, Offline (có và không có thay đổi chờ) *then* màn chính có dải đúng ký hiệu, chữ, lời giải thích, nút; *when* bấm Đồng bộ ngay khi Lỗi *then* chạy một lượt trong ≤ 1 s; khi Offline *then* báo ngay không có mạng; *when* bấm Đăng nhập lại *then* mở luồng đăng nhập lại đang có (FR13) |
| `KM-015-AC15` | *Given* lần lượt Đang đồng bộ, N thay đổi chờ, Đã đồng bộ, Chỉ trên máy này, Đã đăng xuất *then* không có dải; *given* Lỗi và Offline cùng đúng *then* chỉ một dải, của Lỗi; *when* lỗi hết *then* dải mất mà không cần thao tác (FR13, FR14) |
| `KM-015-AC16` | *Given* Offline ở 1280×800 với mọi bộ lọc và một item đang mở, và ở 360×640 trên trang chủ và màn danh sách *then* dải thấy được mà không cuộn; vùng `status` có chữ của dải; focus không bị dải lấy; vẫn copy được trong ≤ 3 lần chạm (FR14, NFR02) |
| `KM-015-AC17` | *Given* project A có env `prod`, `uat`; project B có env `PROD `, `dev`; một item gán vào A/prod và B/PROD; một item chỉ ở B/dev; một env `prod` ở project đã xoá *then* nhóm Môi trường có đúng ba mục `prod`, `uat`, `dev` theo thứ tự đó, `prod` có số 1; *when* chọn `prod` *then* item kia hiện đúng một lần; nhóm nằm ở cột điều hướng trên desktop và trên trang chủ mobile (FR15) |
| `KM-015-AC18` | *Given* bộ lọc Môi trường `prod` *when* copy field của item trong đó *then* có cảnh báo `prod` như KM-003 FR19; *given* vault chưa có env *then* nhóm Môi trường không có mục (FR15) |
| `KM-015-AC19` | *Given* lần lượt từng bộ lọc: Chưa gán, Sắp hết hạn, một Project, một Env, một Môi trường *when* gõ chữ khớp cả item trong và ngoài bộ lọc *then* chỉ thấy item trong bộ lọc; bộ lọc vẫn hiện là đang chọn; tiêu đề nêu chữ tìm và bộ lọc; *when* chọn Tất cả *then* chữ tìm còn nguyên và kết quả trên cả vault; *when* xoá chữ tìm *then* về danh sách đầy đủ của bộ lọc. Ô tìm ở trang chủ mobile tìm trên cả vault (FR16) |
| `KM-015-AC20` | *Given* item "Mật khẩu VPN" có `text` "đà nẵng", `secret` "zebra" *when* tìm `mat khau`, `da nang` trong bộ lọc chứa item *then* thấy; *when* tìm `zebra` *then* không thấy (FR16, KM-003 FR44 giữ nguyên) |
| `KM-015-AC21` | *Given* bộ lọc Project A và chữ tìm chỉ khớp item ở project B *then* thông điệp nêu chữ tìm và "A", có nút tìm trên cả vault; *when* bấm *then* chuyển sang Tất cả, giữ chữ, thấy item ở B (FR17) |
| `KM-015-AC22` | *Given* chuyển động bình thường *then* chỉ có animation của cảnh nền (chu kỳ ≥ 6 s) và icon Đang đồng bộ; *given* giả lập giảm chuyển động *when* đi qua mọi màn, kể cả Đang đồng bộ *then* số animation và transition đang chạy là 0 (FR18, NFR03) |
| `KM-015-AC23` | *Given* tạo lần lượt từng trạng thái của KM-006 FR31 và một item có xung đột *when* xem trên desktop và mobile ở cả hai chế độ *then* đúng chữ, ký hiệu, thứ tự ưu tiên và tông màu ở FR19; badge và tô sáng có dấu hiệu ngoài màu; test `status.sync.js` và AC41, AC45 của KM-006 vẫn đạt (FR19) |
| `KM-015-AC24` | *Given* env có sẵn màu đỏ *when* nâng cấp lên bản của epic này *then* env vẫn đỏ ở cả hai chế độ; bộ chọn màu có đủ sáu màu cũ (FR20) |
| `KM-015-AC25` | *Given* hệ điều hành tối, app chọn Sáng *then* màu thanh trình duyệt theo nền sáng; đổi sang Tối thì đổi theo (FR21) |
| `KM-015-AC26` | *Given* bộ giá trị diện mạo của mọi chủ đề đăng ký *when* chạy test tương phản *then* mọi cặp ở NFR01, cả tối lẫn sáng, đạt ngưỡng; test hỏng nếu đổi một giá trị khiến một cặp dưới ngưỡng (NFR01) |
| `KM-015-AC27` | *Given* chỉ dùng bàn phím ở cả hai chế độ *when* làm luồng 3.1 của KM-003, đổi chủ đề và chế độ, bấm Hiện/Che, chọn bộ lọc Môi trường, bấm nút của dải đồng bộ *then* làm trọn được, focus luôn thấy được; ở 899px và 360px không cuộn ngang, vùng chạm ≥ 44×44 px, ô nhập ≥ 16px (NFR02) |
| `KM-015-AC28` | *Given* máy dev và Chrome *when* đo 5 lần *then* trung vị đạt NFR04, gồm bộ lọc Môi trường với 500 item (NFR04) |
| `KM-015-AC29` | *Given* giả lập Android trên máy Mac, tab và app đã cài *when* đo cuộn và chuyển màn theo NFR05 *then* đạt ngưỡng, hoặc originator đã quyết theo Concern 1; số đo Android và iOS có trong `implement.md` (NFR05) |
| `KM-015-AC30` | *Given* app shell trước và sau epic *when* đo *then* font ≤ 400 KB, phần tăng còn lại ≤ 100 KB; số đo và thời gian cài lần đầu có trong `implement.md` (NFR06) |
| `KM-015-AC31` | *Given* app phục vụ dưới CSP ở 04 đã cập nhật, có bộ đếm vi phạm và theo dõi mạng *when* đi qua mọi luồng ở cả hai chế độ *then* 0 vi phạm, 0 request ra ngoài origin; CSP chỉ khác bản cũ ở quyền tải font cùng origin; `dependencies` vẫn rỗng (NFR07) |
| `KM-015-AC32` | *Given* chuỗi đánh dấu làm master password *when* bấm Hiện, mở khoá sai rồi đúng, khoá *then* không có chuỗi đó trong `console`, lỗi, URL hay dữ liệu app lưu trên máy (NFR08) |
| `KM-015-AC33` | *Given* Chrome desktop, giả lập Android, giả lập iOS, tab và app đã cài *when* đi luồng chính ở cả hai chế độ *then* đạt; Safari desktop chạy luồng chính, lỗi ghi vào artifact; nơi tắt làm mờ nền thì AC26 vẫn đúng (NFR09) |
| `KM-015-AC34` | *Given* repo sau khi implement *when* chạy năm lệnh ở NFR10 *then* xanh; mỗi FR chỉ ra một test hoặc mục kiểm tay; `implement.md` liệt kê mỗi test cũ bị đổi kèm lý do, ít nhất gồm test màu nền tối cố định (KM-003 AC42), test tương phản cũ (KM-003 AC51) và các test so chuỗi CSP (NFR10) |
| `KM-015-AC35` | *Given* đã xong *when* verifier đọc `docs/07-features.md`, `docs/04-security.md`, spec KM-003 *then* mỗi mục ở FR22 đã khớp hành vi mới (FR22) |

## 7. Out of scope

> *What this explicitly does not do. Mandatory — an unbounded spec is not a spec.*

- Đổi bố cục theo bản mẫu: danh sách phẳng, thanh tab dưới trên mobile, đưa trạng thái đồng bộ vào cột trái, nút "Sao chép mật khẩu" dính ở đáy (intent §6, originator chọn không làm).
- Phần tử bản mẫu vẽ mà app không có: bộ chọn nhiều vault, số thiết bị đã đồng bộ, thùng rác và khôi phục (KM-008), tag, nhập field từ tệp, quét QR ở màn sửa (intent §6).
- Chủ đề thứ hai trở đi. Chủ đề thử ở AC10 không được giữ lại (intent §6).
- Đồng bộ lựa chọn chủ đề hay chế độ giữa các thiết bị (intent §6).
- Bộ lọc Yêu thích; Yêu thích vẫn chỉ là một mục trên trang chủ mobile (Concern 7).
- Lọc theo nhiều bộ lọc cùng lúc, như hàng chip môi trường chồng lên bộ lọc đang chọn trong bản mẫu (Concern 5).
- Dải thông báo cho xung đột, vault gần giới hạn dung lượng, hay các trạng thái khác FR13 (Concern 12).
- Đổi hành vi của đo độ mạnh mật khẩu, đăng nhập, đồng bộ, gộp, server, `core/` (intent §6; KM-006 FR39).
- Đổi chủ đề khi app đang khoá (Concern 15).
- Tự che lại secret của item trên mobile (KM-012). Chặn ảnh màn đa nhiệm (web không làm được, KM-004).
- Kiểm trên điện thoại thật (KM-014).
- Màn của KM-007 đến KM-010; xem lại phần giao diện trong plan của các epic đó (Concern 6).

## 8. Concerns

> *Every conflict between the intent and a constraint, itself, or something that
> already ships. Each must be resolved inline or deferred with a named owner
> before this spec is approved.*

| # | Concern | Needs | Resolution |
|---|---|---|---|
| 1 | Intent §7 câu 1: hiệu ứng kính và cảnh nền chuyển động có thể không mượt trên giả lập Android; chưa có số đo | Originator | **Hoãn, owner: originator, lúc: đầu implement.** Spec đặt ngưỡng ở NFR05. Engineer đo trước khi dựng hết các màn. Không đạt thì đưa originator số đo của từng mức giảm (kính đục hơn; bỏ làm mờ nền trên máy cảm ứng; cảnh nền tĩnh trên máy cảm ứng) để originator chọn. Mức được chọn ghi vào `implement.md`, vẫn phải đạt NFR01 |
| 2 | Intent §7 câu 2: tương phản của chữ trên kính trong suốt khi nền phía sau chuyển động; test hiện có chỉ tính được màu đặc dạng hex | PO | **Đã quyết (PO):** tính trường hợp xấu nhất bằng cách ghép lớp phủ của bề mặt lên từng màu của cảnh nền ở độ đậm tối đa, bỏ qua làm mờ; không chụp màn (NFR01, AC26). Ngưỡng 4,5:1 không đổi. Thêm ≥ 3:1 cho vòng focus và viền ô nhập vì viền kính mờ dễ chìm. Thay cách đo của KM-003 AC51 |
| 3 | Intent §7 câu 3: kèm font làm app nặng thêm | Originator | **Đã chốt (originator, 2026-12-09): font ≤ 400 KB.** PO thêm trần ≤ 100 KB cho phần tăng không phải font (NFR06) |
| 4 | Intent §7 câu 4: hiện master password có thể lộ ở ảnh màn đa nhiệm. KM-004 đã đo là lúc mở màn đa nhiệm trang không có sự kiện nào, nên che theo sự kiện không đủ | Originator | **Đã chốt (originator, 2026-12-09): tự che lại** sau 15 giây, khi gửi form, khi trang ẩn hay mất focus, khi rời màn, khi khoá (FR12). Phần còn lại (ảnh đa nhiệm chụp trong 15 giây đó) là giới hạn đã biết, ghi ở 04 (FR22, NFR08). Engineer thêm một dòng vào `KM-012.md` để KM-012 xét cùng secret của item |
| 5 | Intent §7 câu 5: đặt lọc theo môi trường ở đâu mà không đổi bố cục. Bản mẫu dùng hàng chip dưới ô tìm, chồng lên bộ lọc đang chọn | Originator | **Đã chốt (originator, 2026-12-09):** một nhóm "Môi trường" trong các bộ lọc đang có, ở cột điều hướng trên desktop và trang chủ trên mobile; một bộ lọc tại một thời điểm (FR15) |
| 6 | Intent §7 câu 6: plan của KM-007 đến KM-010 viết cho diện mạo cũ; KM-007 đã có nhánh | Engineer | **Hoãn, owner: engineer của từng epic, lúc: quay lại epic đó, trước khi implement tiếp.** Xem lại phần giao diện của plan theo FR09 và bộ giá trị diện mạo mới. `KM-007.md` đã ghi; engineer KM-015 thêm cùng dòng vào `KM-008.md`, `KM-009.md`, `KM-010.md` |
| 7 | Intent §5 ghi "đang ở … mục yêu thích mà gõ tìm thì chỉ thấy item trong đó", nhưng app không có bộ lọc Yêu thích: đó là một mục trên trang chủ mobile, và ô tìm ở trang chủ tìm trên cả vault | Originator | **Đã chốt (originator, 2026-12-09): không thêm bộ lọc.** Tìm kiếm thu hẹp theo các bộ lọc đang có cộng bộ lọc Môi trường (FR16). Tiêu chí ở intent §5 hiểu là không có "mục yêu thích" |
| 8 | CSP ở 04 có `default-src 'none'` và không có chỉ thị cho font, nên font kèm app bị chặn. Intent giữ "mọi quy tắc CSP" | PO | **Đã quyết (PO):** thêm đúng một quyền tải font từ `'self'`. Vẫn đúng quy tắc "CSP chỉ cho `'self'`" ở `CLAUDE.md`; không nới gì khác. Sửa 04, header và các test so chuỗi CSP trong cùng thay đổi (NFR07, FR22). Originator xem lại khi duyệt spec |
| 9 | Bản mẫu chỉ có Tối / Sáng, mặc định Tối; intent đòi Hệ thống / Tối / Sáng, mặc định Hệ thống | PO | **Đã quyết (PO): theo intent** (FR05). Quyết định của originator ở intent §5 mới hơn bản mẫu |
| 10 | Bản mẫu khác app thật ở bố cục, câu chữ và tính năng (danh sách phẳng, tab dưới, thùng rác, nhiều vault, số thiết bị) | PO | **Đã quyết (PO): theo app**, trừ ba mục originator chốt (intent §5). Liệt kê ở §7 |
| 11 | Intent §1 ghi "hôm nay gõ tìm thì bộ lọc đang chọn bị bỏ qua". Mã thật: kết quả vẫn bị giới hạn trong bộ lọc nhưng giao diện bỏ đánh dấu bộ lọc, đổi tiêu đề và ẩn tab env, nên trông như tìm trên cả vault; chọn bộ lọc thì xoá chữ đang tìm | PO | **Đã quyết (PO):** mục đích của originator không đổi (tìm thu hẹp trong bộ lọc). FR16 cho thấy rõ bộ lọc khi đang tìm, và đổi quy tắc "chọn bộ lọc thì xoá chữ tìm" thành giữ chữ tìm, vì đó là cách "kết hợp" duy nhất khi chỉ có một bộ lọc tại một thời điểm. Đây là thay đổi hành vi có chủ đích, ghi ở 07 F-VIEW-02. Originator xem lại khi duyệt spec |
| 12 | Bản mẫu có dải cho xung đột; intent §1 và `KM-015.md` chỉ nêu offline, lỗi, cần đăng nhập lại | PO | **Đã quyết (PO): không có dải cho xung đột.** Xung đột không phải trạng thái đồng bộ và đã có số đếm trên màn chính, badge, tô sáng (KM-006 FR35, FR36). Dải offline không có nút tắt, như bản mẫu; mất khi có mạng lại. Originator xem lại khi duyệt spec |
| 13 | Test đang khoá diện mạo cũ: màu nền tối cố định (`sweep.e2e.js`, KM-003 AC42), tương phản chỉ đọc hex trong khối `prefers-color-scheme` (`ui-static.test.js`, AC51), so chuỗi CSP nguyên văn | PO | **Đã quyết (PO):** đổi có chủ đích. Mỗi test đổi liệt kê trong `implement.md` kèm lý do (NFR10, AC34); ngưỡng và ý nghĩa giữ nguyên, chỉ cách đo đổi |
| 14 | Bóng mờ và làm mờ nền tốn GPU; trình duyệt có thể không hỗ trợ | PO | **Đã quyết (PO):** nơi không làm mờ được thì bề mặt đục hơn, vẫn đạt NFR01 (NFR09). Mức giảm vì hiệu năng thuộc Concern 1 |
| 15 | Cài đặt chỉ mở được ở màn chính, nên khi khoá không đổi được chủ đề. Bản mẫu không vẽ chỗ chọn chủ đề ở màn khoá | PO | **Đã quyết (PO):** giữ nguyên, không thêm nút ở màn khoá (FR02). Màn khoá vẫn dùng lựa chọn đã lưu (FR06) |

---

*No implementation detail: no libraries, tables, endpoints or file layouts.*
