# 07 · Đặc tả chức năng

Ký hiệu trạng thái: ✅ đã có trong v1 (`legacy/envvault.html`) · 🆕 mới ở v2 · ⏳ để sau · ✖ đã bỏ. Các mục P3 và tuỳ chọn đã được xếp hạng ở `docs/epics/KM-011/artifacts/intent.md`.
Ký hiệu ưu tiên: **P1** bắt buộc cho bản đầu · **P2** nên có · **P3** tuỳ chọn.

## 1. Tài khoản và mở khoá

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-AUTH-01 | Tạo tài khoản cục bộ chỉ với master password (nhập 2 lần, thanh đo độ mạnh, cảnh báo nếu < 12 ký tự), không cần mạng; đăng ký username lên server làm sau trong app, giữ nguyên bộ khoá và dữ liệu (KM-006 spec Concern 9) | P1 | ✅ |
| F-AUTH-02 | Đăng nhập trên thiết bị mới; máy đang có tài khoản khác thì hỏi, Huỷ là mặc định | P1 | ✅ |
| F-AUTH-03 | Mở khoá bằng master password, chạy được cả khi offline | P1 | ✅ (v1 dùng file) → 🆕 |
| F-AUTH-04 | Mở khoá bằng passkey (vân tay/Face ID), bật hoặc tắt theo từng thiết bị | P1 | 🆕 |
| F-AUTH-05 | Khoá thủ công; tự khoá khi không thao tác; tự khoá khi app chuyển sang nền (mobile) | P1 | ✅ (khoá nền đã kiểm trên giả lập Android và iOS) |
| F-AUTH-06 | Đổi master password | P1 | ✅ → 🆕 (theo luồng mới) |
| F-AUTH-07 | Quản lý thiết bị: xem và thu hồi session | P2 | 🆕 |
| F-AUTH-08 | Đăng xuất (tuỳ chọn xoá dữ liệu cục bộ; còn thay đổi chưa lên server thì nêu số lượng và phải gõ xác nhận) | P1 | ✅ |
| F-AUTH-09 | Xoay khoá của một vault; xoay khoá tài khoản | P1 (trước `KM-014`, KM-011) | 🆕 |
| F-AUTH-10 | Recovery key in ra giấy; đặt lại mật khẩu bằng passkey khi quên | P1 (trước `KM-014`, KM-011) | 🆕 |
| F-AUTH-11 | Chỉnh thời gian tự khoá trong cài đặt (desktop: không thao tác, mặc định 10 phút; mobile: sau khi chuyển nền, mặc định 60 giây) | P1 | ✅ |

## 1b. Vault

Schema, API, lưu trữ và sync hỗ trợ nhiều vault từ đầu (M1–M3). Giao diện quản lý vault làm sau.

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-VLT-01 | Tạo sẵn một vault mặc định khi đăng ký; mọi chức năng khác chạy trên vault đang chọn | P1 | 🆕 |
| F-VLT-02 | Tạo, đổi tên, đặt màu, xoá vault (xoá phải nhập lại mật khẩu, không xoá được vault cuối cùng) | P2 | 🆕 |
| F-VLT-03 | Chuyển vault: bộ chọn ở đầu cột trái (desktop) hoặc đầu trang chủ (mobile); tìm kiếm có tuỳ chọn "mọi vault" | P2 | 🆕 |
| F-VLT-04 | Chuyển hoặc sao chép item sang vault khác (scope bị bỏ vì env thuộc vault cũ) | P3 | ⏳ (KM-011) |

## 2. Project và môi trường

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-PRJ-01 | Thêm project, kèm danh sách env khởi tạo (mặc định `dev, uat, staging, prod`) | P1 | ✅ |
| F-PRJ-02 | Đổi tên hoặc xoá project; xoá thì hỏi xác nhận và báo số item bị ảnh hưởng | P1 | ✅ |
| F-PRJ-03 | Thêm, đổi tên, xoá env | P1 | ✅ |
| F-PRJ-04 | Sắp xếp thứ tự project/env | P2 | 🆕 |
| F-PRJ-05 | Đặt màu cho env (ví dụ prod màu đỏ); env prod hiện cảnh báo nhẹ khi copy | P2 | 🆕 |

## 3. Item

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-ITM-01 | Tạo item theo loại với field mẫu. Bước 1 chọn loại (lưới icon + mô tả), bước 2 điền form. Loại: login, api_key, token, ssh, doc, note (v1) và **db, server, vpn** (v2) | P1 | ✅ (v2 thêm 3 loại) |
| F-ITM-02 | Thêm, xoá, sắp xếp field tuỳ ý; đổi `kind` của field | P1 | ✅ |
| F-ITM-03 | **Gán item vào nhiều env, kể cả khác project** | P1 | ✅ |
| F-ITM-04 | Sửa item: mọi env được gán đều thấy giá trị mới | P1 | ✅ |
| F-ITM-05 | **Fork** item cho một env (tạo bản riêng, gỡ env đó khỏi item gốc, lưu `forkedFrom`) | P1 | ✅ |
| F-ITM-06 | Nhân bản item | P2 | ✅ |
| F-ITM-07 | Xoá item: chuyển vào thùng rác (tombstone `deletedAt`, giữ nội dung) | P1 | ✅ → 🆕 |
| F-ITM-08 | Lịch sử phiên bản (20 bản), xem diff, khôi phục | P1 | ✅ (v2 thêm diff) |
| F-ITM-09 | Ngày hết hạn và danh sách "Sắp hết hạn" (≤ 14 ngày) | P2 | ✅ |
| F-ITM-10 | Sinh mật khẩu ngay cạnh field `secret`: chế độ *Ngẫu nhiên* (độ dài 8–64, chữ hoa, số, ký tự đặc biệt) và *Dễ nhớ* (ghép từ) | P2 | ✅ (v2 thêm tuỳ chọn) |
| F-ITM-11 | Tag, đánh dấu yêu thích | P3 | Yêu thích ✅ (chỉ màn hẹp); màn rộng và tag ⏳ (KM-011) |
| F-ITM-12 | **Thùng rác**: xem, khôi phục item đã xoá trong 30 ngày; *Xoá vĩnh viễn* từng item hoặc *Dọn thùng rác*; tự xoá trắng khi quá 30 ngày | P1 | 🆕 |
| F-ITM-13 | Badge ⚠ cho item có xung đột đồng bộ, **tô sáng đúng field/thuộc tính bị xung đột**, kèm nút "Đã xử lý" | P1 | ✅ |
| F-ITM-14 | Hiện chip "Dùng chung: uat, staging (+1 project khác)" trong chi tiết item | P1 | ✅ |
| F-ITM-15 | **Field OTP (TOTP)**: nhập secret base32 hoặc URI `otpauth://`, hoặc **quét QR** bằng camera / từ ảnh chụp màn hình; màn xem hiện mã hiện tại kèm đếm ngược, copy mã | P2 | 🆕 |
| F-ITM-16 | **Field từ file**: field nhiều dòng đọc nội dung từ file văn bản (≤ 64 KB, ví dụ `.ovpn`, cert, SSH key) và tải lại thành file đúng tên ở màn xem | P2 | 🆕 |

## 4. Xem và tìm kiếm

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-VIEW-01 | Các bộ lọc: Tất cả · Chưa gán · Sắp hết hạn · theo Project · theo Env · theo **Môi trường** (gộp env cùng tên ở mọi project, không phân biệt hoa thường, bỏ khoảng trắng đầu cuối; thứ tự theo project rồi env; env đã xoá không tính). Một bộ lọc tại một thời điểm. Desktop: nhóm Môi trường ở cột điều hướng; mobile: trên trang chủ (KM-015) | P1 | ✅ |
| F-VIEW-02 | Tìm kiếm theo tiêu đề, field không phải secret, ghi chú, tag (Cmd/Ctrl+K). Tìm **thu hẹp trong bộ lọc đang chọn**: bộ lọc vẫn hiện là đang chọn, tiêu đề nêu chữ tìm và bộ lọc, tab env vẫn hiện. Đổi bộ lọc thì **giữ chữ tìm** (trước KM-015: xoá chữ tìm). Tất cả và ô tìm ở trang chủ mobile tìm trên cả vault. Không thấy gì trong một bộ lọc thì có nút "Tìm trên cả vault" giữ chữ tìm (KM-015) | P1 | ✅ trừ tag; tìm theo tag ⏳ (KM-011) |
| F-VIEW-03 | Copy field (xoá clipboard sau 30 giây), hiện/ẩn secret | P1 | ✅ |
| F-VIEW-04 | Mở URL trong tab mới | P1 | ✅ |
| F-VIEW-05 | Gần đây/yêu thích ở màn hình chính trên mobile | P2 | ✅ |

## 5. Đồng bộ và dữ liệu

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-SYNC-01 | Đồng bộ tự động, ưu tiên offline, theo từng vault, **gộp theo field** (xem [05-sync.md](05-sync.md)) | P1 | ✅ |
| F-SYNC-02 | Thanh trạng thái đồng bộ và nút "Đồng bộ ngay". Khi **Lỗi đồng bộ**, **Cần đăng nhập lại** hoặc **Offline**, màn chính có thêm một dải dưới thanh đầu: ký hiệu, chữ, lời giải thích và nút **Đồng bộ ngay** / **Đăng nhập lại**; không có nút tắt, tự mất khi hết trạng thái (KM-015) | P1 | ✅ |
| F-SYNC-03 | Xem và khôi phục snapshot trên server (theo từng vault) | P2 | 🆕 |
| F-DATA-01 | Tải backup đã mã hoá (`keymesh-backup`), chọn một hoặc tất cả vault | P1 | ✅ (v1 là chính file) → 🆕 |
| F-DATA-02 | Import backup v2 vào vault đang chọn hoặc vault mới | P1 | 🆕 |
| F-DATA-03 | **Export sang Bitwarden JSON** (dạng tổ chức) **theo từng vault**: mỗi cặp `Project/env` thành một collection, item dùng chung có nhiều `collectionIds`. Field `otp` đầu tiên của item login thành `login.totp`; các field còn lại thành custom field | P2 | 🆕 |
| F-DATA-04 | Export plaintext JSON/CSV, phải nhập lại mật khẩu và đọc cảnh báo | P3 | ⏳ (KM-011) |
| F-DATA-05 | Nhật ký hoạt động (đăng nhập, thiết bị, lỗi xung đột) | P3 | 🆕 |
| F-DATA-06 | **Bản sao tự động ra file** (chỉ Chromium desktop): chọn file một lần, app tự ghi đè `keymesh-backup` sau mỗi lần lưu/sync; chỉ ghi, không đọc để sync; báo khi cần cấp lại quyền | P2 | 🆕 |

## 6. PWA và mobile

| ID | Chức năng | Ưu tiên | Trạng thái |
|---|---|---|---|
| F-PWA-01 | Cài được lên màn hình chính (manifest, icon), mở ở chế độ standalone | P1 | ✅ giả lập Android và iOS |
| F-PWA-02 | Mở được khi offline (Service Worker cache app shell) | P1 | ✅ giả lập Android và iOS |
| F-PWA-03 | Báo khi có phiên bản app mới và cho bấm để tải lại | P2 | ✅ |
| F-PWA-04 | Giao diện mobile riêng (xem bên dưới) | P1 | ✅ một phần: màn đa nhiệm vẫn lộ nội dung trên giả lập Android và iOS, đã chấp nhận cho M2 (04, KM-012) |
| F-PWA-05 | Chủ đề và giao diện: Cài đặt › **Chủ đề** (hiện có Ngân hà) và **Giao diện** Hệ thống (mặc định, theo hệ điều hành) / Tối / Sáng. Lưu ở thiết bị này (`localStorage`), không đồng bộ, áp dụng từ khung hình đầu kể cả màn mở khoá và khi offline. Thanh trình duyệt theo chế độ đang dùng (KM-015) | P1 | ✅ |
| F-PWA-06 | Share target: chia sẻ link từ app khác vào để tạo nhanh item `doc` (chỉ Android) | P3 | ✖ (KM-011) |

---

## Thiết kế giao diện

Diện mạo theo chủ đề **Ngân hà** (KM-015, bản mẫu `docs/epics/KM-015/design/`): cảnh nền thiên hà sau mọi màn, các
bảng là kính mờ (`backdrop-filter`; nơi không làm mờ được thì bề mặt đục cùng màu), nút và bộ lọc dạng viên thuốc, font
Inter tự host (giá trị vẫn dùng font monospace). Chỉ cảnh nền chuyển động, chậm (chu kỳ ≥ 6 giây), cộng ký hiệu ↻ khi
đang đồng bộ; bật "giảm chuyển động" thì không gì chuyển động. Tương phản chữ ≥ 4,5:1, viền ô nhập và vòng focus ≥ 3:1
trên mọi điểm của cảnh nền, ở cả hai chế độ (`test/theme-contrast.test.js`). Bố cục và luồng dưới đây không đổi.

Mỗi chủ đề là một tệp `src/public/themes/<id>.css` (token hai chế độ, cảnh nền, ảnh xem trước) cộng một dòng `<link
data-theme-id>` trong `index.html`; thêm chủ đề không sửa mã khác.

Ô master password (tạo tài khoản, mở khoá, đăng nhập, đăng ký) có nút **Hiện/Che**. Đang hiện thì tự che lại sau 15
giây, khi gửi form, khi trang ẩn, khi cửa sổ mất focus, khi rời màn hoặc đóng hộp thoại, khi app khoá (giới hạn ở
[04](04-security.md)).

### Desktop (≥ 900px): 3 cột như v1

```
┌──────────────┬────────────────────┬──────────────────────────────┐
│ 🔍 Tìm (⌘K)  │ Payment GW › uat   │ Partner X portal   [Sửa] [⋯] │
│ ★ Tất cả     │ ──────────────────  │ LOGIN · Dùng chung: uat,     │
│ ○ Chưa gán   │ LOGIN Partner X ⇆  │          staging             │
│ ⏰ Sắp hết hạn│ API   Stripe test  │ Username  acme_uat     [⧉]   │
│ ▾ Payment GW │ DOC   Runbook      │ Password  ••••••  [👁] [⧉]   │
│    dev       │                    │ URL       https://…    [↗]   │
│   ▸uat       │                    │ Ghi chú …                    │
│    staging   │                    │ Lịch sử (4) · Fork cho env…  │
│ ▸ CRM        │          [+ Item]  │                              │
├──────────────┴────────────────────┴──────────────────────────────┤
│ ● Đã đồng bộ · 2 phút trước                         🔒 Khoá       │
└──────────────────────────────────────────────────────────────────┘
```

### Mobile (< 900px): dạng stack, chú trọng **xem và copy nhanh**

```
 Màn 1: Trang chủ            Màn 2: Env             Màn 3: Item
┌───────────────────┐   ┌───────────────────┐   ┌───────────────────┐
│ KeyMesh     ● 🔒  │   │ ‹ Payment GW      │   │ ‹ uat        [Sửa]│
│ ┌───────────────┐ │   │ [dev][uat][stg][p]│   │ Partner X portal  │
│ │ 🔍 Tìm…        │ │   │ ───────────────── │   │ LOGIN · ⇆ uat,stg │
│ └───────────────┘ │   │ LOGIN Partner X ⇆ │   │ ┌───────────────┐ │
│ Gần đây           │   │ API   Stripe test │   │ │Username       │ │
│  Partner X · uat  │   │ DOC   Runbook     │   │ │acme_uat   [⧉] │ │
│  Stripe · dev     │   │                   │   │ ├───────────────┤ │
│ Dự án             │   │                   │   │ │Password       │ │
│  Payment GW   4 › │   │                   │   │ │•••••• [👁][⧉] │ │
│  CRM          3 › │   │                   │   │ └───────────────┘ │
│ ⏰ Sắp hết hạn (1) │   │             [ + ] │   │ Lịch sử · Fork    │
└───────────────────┘   └───────────────────┘   └───────────────────┘
```

Nguyên tắc cho mobile:

- **Từ lúc mở app đến lúc copy được mật khẩu: tối đa 3 lần chạm sau khi mở khoá** (mở khoá → chạm item ở *Gần đây* → copy).
- Env của một project hiện thành **tab ngang** để chuyển nhanh giữa uat và staging.
- Vùng chạm tối thiểu 44×44 px. Ô tìm kiếm luôn ở đầu trang chủ.
- Sửa item mở màn hình toàn trang; field secret dùng `autocomplete="off"`, `autocapitalize="off"` và `spellcheck="false"`.
- Vuốt từ mép trái hoặc bấm "‹" để quay lại; điều hướng dựa trên `history.pushState` để nút Back của Android hoạt động đúng.
- Khi chuyển nền thì khoá sau 60 giây (chỉnh được trong cài đặt) và che nội dung (Android: hiện lớp phủ trắng khi `visibilitychange` để màn đa nhiệm không chụp lại secret; đã đo: lớp phủ không kịp với ảnh của màn đa nhiệm trên Android và iOS, xem giới hạn ở [04](04-security.md)).

### Thông báo và trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Đã đồng bộ | ✓ xanh "Đã đồng bộ · thời điểm" |
| Đang đồng bộ | ↻ xanh dương "Đang đồng bộ…" |
| Có thay đổi chưa push | • vàng "N thay đổi chờ". N là số item, project, env khác bản đã đồng bộ (KM-006 FR32) |
| Offline | ○ xám "Offline – N thay đổi chờ", hoặc "Offline" khi N = 0 |
| Lỗi hoặc cần đăng nhập lại | ⚠ đỏ "Lỗi đồng bộ" / "Cần đăng nhập lại", chạm vào để xem chi tiết |
| Chưa đăng ký / đã đăng xuất | ○ xám "Chỉ trên máy này" / "Đã đăng xuất" (KM-006) |
| Vault từ 1 000 000 byte | "⚠ Vault gần giới hạn dung lượng", chi tiết nêu giới hạn 2 000 000 byte; không chặn |
| Có xung đột | Badge ⚠ trên item và số lượng ở trang chủ |

Thứ tự ưu tiên khi nhiều trạng thái cùng đúng: lỗi hoặc cần đăng nhập lại > đang đồng bộ > offline > thay đổi chờ > đã đồng bộ. Desktop: thanh dưới cùng; mobile: chấm ở đầu trang. Mọi trạng thái có ký hiệu và chữ, không chỉ dựa vào màu; màu là token của chủ đề, đủ tương phản ở cả hai chế độ.

Ba trạng thái cần người dùng làm gì (KM-015) có thêm **dải** ngay dưới thanh đầu, thấy được mà không cuộn (desktop: mọi bộ lọc và item; mobile: trang chủ và danh sách), được đọc qua vùng `status` mà không lấy focus. Chỉ một dải tại một thời điểm, theo thứ tự ưu tiên trên:

| Trạng thái | Dải |
|---|---|
| Lỗi đồng bộ | ⚠ "Lỗi đồng bộ" + nguyên nhân như ở hộp thoại Đồng bộ + nút **Đồng bộ ngay** |
| Cần đăng nhập lại | ⚠ "Cần đăng nhập lại" + "Phiên đăng nhập đã hết. Dữ liệu và thay đổi vẫn giữ trên máy." + nút **Đăng nhập lại** |
| Offline | ○ "Offline" / "Offline – N thay đổi chờ" + "Không có kết nối tới server." và lần thành công gần nhất + nút **Đồng bộ ngay** (báo ngay là không có mạng) |

## Tiêu chí chấp nhận cho kịch bản chính

1. Tạo item "Partner X" gán vào `PaymentGW/uat` và `PaymentGW/staging` trên laptop. Trong ≤ 60 giây, item hiện trên điện thoại ở **cả hai** env.
2. Đổi mật khẩu của item trên điện thoại khi đang **offline**, rồi bật mạng lại. Laptop nhận được mật khẩu mới, và lịch sử có bản cũ.
3. Laptop và điện thoại cùng sửa **field Password** của item đó khi offline, rồi cả hai online. Item còn lại một bản, có badge ⚠ trên field Password, và lịch sử chứa bản thua.
   - Laptop sửa Password, điện thoại sửa Ghi chú của cùng item khi offline, rồi cả hai online. Item có **cả hai thay đổi** và **không** có badge ⚠.
   - Laptop gán item thêm vào `PaymentGW/prod`, điện thoại gán thêm vào `CRM/uat` khi offline. Sau khi đồng bộ, item nằm ở cả bốn env.
4. Mở app trên iPhone khi đang ở chế độ máy bay: vẫn mở khoá được bằng Face ID và xem được dữ liệu.
5. Fork item cho `staging`. Sửa bản fork không ảnh hưởng bản ở `uat`.
6. Export Bitwarden rồi import vào Vaultwarden thử nghiệm: item "Partner X" nằm trong 2 collection `PaymentGW/uat` và `PaymentGW/staging`.
7. Xoá item trên laptop. Item biến khỏi danh sách trên cả hai thiết bị, hiện trong *Thùng rác*. Khôi phục trên điện thoại thì item quay lại đủ field và lịch sử trên cả hai thiết bị.
8. Bật bản sao file trên Chrome desktop, sửa một item. Trong ≤ 15 giây file được ghi lại; import file đó vào một tài khoản thử nghiệm mở được bằng master password và thấy thay đổi vừa sửa.
