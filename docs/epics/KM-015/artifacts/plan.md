# Implementation Plan — Giao diện kính lỏng Ngân hà và đổi chủ đề trong app

**Epic ID:** `KM-015`
**Author:** Engineer
**Status:** Draft
**Created:** `2026-12-09`
**Traces to:** `spec.md`

---

## 1. Approach

Diện mạo tách khỏi bố cục bằng **biến CSS theo chủ đề**. `styles.css` giữ toàn bộ bố cục và hình dạng (bo viên thuốc, kính, khoảng cách) nhưng chỉ tham chiếu token (`var(--text)`, `var(--surface)`, `var(--scene-…)`). Mỗi chủ đề là một tệp `src/public/themes/<id>.css` chứa hai khối token `[data-theme="<id>"][data-mode="dark|light"]`, phần vẽ cảnh nền vào các ô cố định của `#scene`, và ảnh xem trước vẽ bằng CSS. Chủ đề được đăng ký bằng đúng một dòng `<link rel="stylesheet" href="themes/<id>.css" data-theme-id="<id>" data-theme-name="…">` trong `index.html`; thanh chọn chủ đề và phần khởi động đều đọc danh sách từ chính các thẻ `<link>` đó, nên thêm chủ đề là thêm một tệp CSS và một dòng đăng ký (FR09, AC10). Cảnh nền là một khối `<div id="scene" aria-hidden="true">` với 16 ô `<i>` chung trong `index.html`; chủ đề nào muốn vẽ gì thì dùng các ô đó, không màn nào biết về cảnh nền.

Lựa chọn chủ đề và chế độ lưu ở **`localStorage`** (khoá `keymesh.appearance`, giá trị `{"theme":"galaxy","mode":"system"}`), đọc bởi một **script cổ điển đồng bộ** `js/appearance-boot.js` đặt trong `<head>` ngay sau các stylesheet. Script này gán `data-theme`, `data-mode` lên `<html>`, sửa `<meta name="theme-color">` và theo dõi `prefers-color-scheme` trước khi `<body>` được vẽ, nên khung hình đầu tiên đã đúng (FR07, AC08). Phương án bị loại: giữ lựa chọn trong `meta.settings` của IndexedDB như các cài đặt thiết bị khác. IndexedDB chỉ đọc được bất đồng bộ, nên hoặc nháy chế độ hệ thống trước rồi mới đổi (trái FR07), hoặc phải ẩn trang tới khi đọc xong (chậm mở khoá, và bộ lưu trữ hỏng thì phải có thêm đường lui). Hai đánh đổi được nêu để reviewer quyết: (1) app lần đầu dùng `localStorage` và lần đầu có một script không phải module; giá trị lưu không chứa dữ liệu vault hay danh tính (NFR08), và các test dò chuỗi đánh dấu ở `localStorage` vẫn chạy. (2) `CLAUDE.md` ghi "ES module": plan thêm ngoại lệ có lý do vào `docs/02-architecture.md` và `CLAUDE.md`.

Ba phần chức năng mới nằm ở chỗ chúng thuộc về và không đụng `core/`: bộ lọc Môi trường và tìm trong bộ lọc ở `vault-query.js` (thuần, test bằng `node:test`) và `app.js`; nút Hiện/Che ở một helper UI `js/ui/reveal.js` có đồng hồ tiêm vào được để test 15 giây không cần chờ thật; dải đồng bộ ở `js/ui/sync-status.js` cạnh thanh và chấm trạng thái đang có, dùng lại `statusText`, `SYMBOL`, `CAUSES`. Font Inter đi kèm app dưới dạng tệp woff2 cùng origin, CSP chỉ thêm `font-src 'self'` (Concern 8). Rủi ro lớn nhất là độ mượt trên giả lập Android (Concern 1), nên cảnh nền và kính được dựng và đo ở bước 3, **trước** khi sửa từng màn.

## 2. Files

| Path | Change | Why |
|---|---|---|
| `src/public/index.html` | Thêm `<link>` đăng ký chủ đề Ngân hà, `<script src="js/appearance-boot.js">` trong `<head>`, một `<meta name="theme-color">` (bỏ hai thẻ theo media), `<link rel="preload">` font, khối `#scene` 16 ô | FR04, FR07, FR09, FR10, FR21 |
| `src/public/js/appearance-boot.js` (mới) | Script cổ điển: đọc `localStorage`, kiểm giá trị, chọn chủ đề có trong danh sách `<link data-theme-id>` (không có thì `galaxy`), giải chế độ, gán thuộc tính, theo dõi `matchMedia`, cập nhật `theme-color`. Đưa API nhỏ lên `globalThis.keymeshAppearance` cho module dùng lại | FR05–FR08, FR21 |
| `src/public/js/appearance.js` (mới) | Module cho UI: `cleanAppearance(raw)`, `resolveMode(pref, systemDark)`, `listThemes(doc)`, `readAppearance()`, `setAppearance({theme, mode})` (ghi `localStorage`, gán lại thuộc tính, không tải lại). Phần thuần không đụng DOM để test bằng Node | FR04–FR08 |
| `src/public/themes/galaxy.css` (mới) | Token tối và sáng (chữ, bề mặt kính `rgba`, bề mặt đục khi không làm mờ, viền, focus, trạng thái đồng bộ, sáu màu env, `--scene-*`), vẽ cảnh nền vào `#scene > i:nth-child(n)`, keyframes (chu kỳ ≥ 6 s), ảnh xem trước `.theme-preview[data-for="galaxy"]` | FR01, FR09, FR18, FR19, FR20, NFR01 |
| `src/public/styles.css` | Viết lại theo diện mạo bản mẫu: bỏ khối token `:root` và `prefers-color-scheme` (chuyển sang chủ đề), chỉ dùng `var(--…)`; lớp `.glass` với `backdrop-filter` và `@supports not` dùng bề mặt đục; bo viên thuốc; `@font-face` Inter; `@media (prefers-reduced-motion: reduce)` tắt mọi animation và transition; kiểu cho dải đồng bộ, nút Hiện/Che, nhóm Môi trường, mục Chủ đề/Giao diện. Bố cục 3 cột / xếp chồng 900px giữ nguyên | FR01, FR02, FR10, FR18, NFR02, NFR03, NFR09 |
| `src/public/fonts/InterVariable.woff2` (mới), `src/public/fonts/OFL.txt` (mới) | Inter 4.x bản variable (wght 400–700 dùng được, có tiếng Việt) và giấy phép OFL. Tải một lần từ bản phát hành chính thức `rsms/inter`, ghi checksum trong `implement.md`. Nếu tệp > 400 KB thì thay bằng ba tệp con `latin`, `latin-ext`, `vietnamese` có `unicode-range` | FR10, NFR06 |
| `src/public/_headers` | CSP thêm `font-src 'self'` | NFR07, Concern 8 |
| `src/public/manifest.webmanifest` | `background_color` và `theme_color` theo nền Ngân hà (chỉ dùng cho màn khởi động của app đã cài) | FR21 |
| `src/public/js/ui/settings-dialog.js` | Thêm mục **Chủ đề** (nhóm radio, mỗi chủ đề có ảnh xem trước và dấu ✓ + chữ "Đang dùng") và mục **Giao diện** (radio Hệ thống / Tối / Sáng). Gọi `setAppearance`, không qua `app.changeSettings` (không ghi vault, không ghi `meta.settings`) | FR04, FR05, FR06, NFR08 |
| `src/public/js/ui/reveal.js` (mới) | `passwordField(input, { clock, doc, win })`: bọc ô master password với nút Hiện/Che (`aria-pressed`, tên "Hiện master password"/"Che master password"), tự che sau 15 s, khi `submit` (pha capture), `visibilitychange` ẩn, `blur` của cửa sổ, khi ô rời DOM; trả `mask()` để luồng khoá gọi | FR11, FR12 |
| `src/public/js/ui/gate.js` | Dùng `passwordField` cho ô của tạo tài khoản (hai ô, mỗi ô một nút), đăng nhập, mở khoá | FR11 |
| `src/public/js/ui/account-dialogs.js` | Dùng `passwordField` cho master password ở hộp thoại đăng ký và đăng nhập lại. Ô token đăng ký giữ nguyên (không phải master password) | FR11 |
| `src/public/js/vault-query.js` | Thêm `envNameKey(name)`, `envNameGroups(vault)` (gộp theo tên đã trim + lowercase, thứ tự project rồi env, số item không trùng), nhánh `k: 'envname'` trong `matchesFilter`, đếm trong `filterCounts`; `sharedChip` coi `envname` như không có project lọc | FR15 |
| `src/public/js/app.js` | `setFilter` giữ `query`; `setQuery(q, { everywhere })` chuyển về `all` khi gọi từ trang chủ mobile; kiểm `envname` còn sống sau khi vault đổi (như project/env hôm nay); thêm `showAllWithQuery()` cho nút ở FR17; gọi mask các ô đang hiện khi `lock()` qua disposer có sẵn | FR12, FR15, FR16, FR17 |
| `src/public/js/ui/nav.js` | Bộ lọc luôn đánh dấu đang chọn kể cả khi đang tìm; thêm nhóm **Môi trường** dưới nhóm Dự án | FR15, FR16 |
| `src/public/js/ui/list.js` | Tiêu đề "Kết quả cho “q” trong <bộ lọc>" khi bộ lọc khác Tất cả; tab env vẫn hiện khi đang tìm; tiêu đề cho `envname`; thông điệp trống FR17 với nút "Tìm trên cả vault" | FR16, FR17 |
| `src/public/js/ui/shell.js` | Ô tìm: trên màn hẹp ở trang chủ (`pane === 'nav'`) gọi `setQuery(q, { everywhere: true })`; thêm chỗ cho dải đồng bộ trong `buildMain` (trên danh sách ở desktop, đầu trang chủ và màn danh sách ở mobile); vẽ lại dải cùng vùng `sync` | FR14, FR16 |
| `src/public/js/ui/sync-status.js` | `renderSyncBanner(app)`: chỉ cho `error`, `needs-login`, `offline`; ký hiệu, chữ, lời giải thích (`CAUSES`, lần thành công gần nhất), nút **Đồng bộ ngay** (`app.syncNow()`) hoặc **Đăng nhập lại** (`openLogin`). Chữ của dải nằm trong `role="status"`; nút không tự lấy focus | FR13, FR14, FR19 |
| `src/public/js/ui/icons.js` | Thêm icon mắt / mắt gạch cho Hiện/Che, icon cho nhóm Môi trường nếu thiết kế cần | FR11, FR15 |
| `src/public/sw.js` | Sinh lại bằng `npm run sw-version` (thêm font, chủ đề, script mới vào SHELL) | FR06, FR10 |
| `testkit/e2e/driver.mjs` | Thêm `reducedMotion(on)`, `runningAnimations()` (`document.getAnimations()`), bộ đếm vi phạm CSP (`securitypolicyviolation`) và danh sách request ngoài origin | NFR03, NFR07 |
| `test/appearance.test.js` (mới) | `cleanAppearance`, `resolveMode`, chủ đề lạ → `galaxy` giữ chế độ, giá trị hỏng → mặc định | FR05, FR08 |
| `test/theme-contrast.test.js` (mới) | Đọc mọi `themes/*.css` đăng ký trong `index.html`; với từng chế độ: ghép bề mặt `rgba` lên **từng** `--scene-*` (và lên lớp nền hộp thoại đã ghép), lấy xấu nhất; chữ ≥ 4,5:1, focus và viền ô nhập ≥ 3:1; bề mặt đục fallback cũng đạt; kiểm phần vẽ cảnh nền chỉ dùng `var(--scene-*)`/`transparent` để danh sách màu là đủ | NFR01, AC26, Concern 2 |
| `test/ui-static.test.js` | Bỏ test AC51 cũ (chuyển sang `theme-contrast`); test `index.html` cho phép đúng hai script (`appearance-boot.js` cổ điển, `shell.js` module); test CSS cho `url(` chỉ với `../fonts/*.woff2` cùng origin; thêm kiểm `font-src 'self'` là khác biệt duy nhất so với CSP cũ | NFR07, NFR10 |
| `test/vault-query.test.js` | Thêm ca AC17, AC18 (vault chưa có env), AC19, AC20 cho `envNameGroups`, `matchesFilter('envname')`, `queryItems` với mọi bộ lọc + chữ tìm | FR15, FR16 |
| `test/reveal.test.js` (mới) | Đồng hồ giả: 14 s vẫn hiện, 15 s che; submit, ẩn trang, blur, rời DOM, `mask()` đều che; giá trị giữ nguyên | FR12, AC13 |
| `test/settings.test.js` | Ca: lựa chọn chủ đề không nằm trong `cleanSettings` / `meta.settings` | FR06, NFR08 |
| `test/e2e/sweep.e2e.js` | Test KM-003 AC42 đổi thành kiểm Hệ thống/Tối/Sáng (không còn so `rgb(18, 20, 23)`); thêm đi qua màn ở cả hai chế độ với bộ đếm CSP; chụp ảnh từng màn | FR05, NFR07, AC01 |
| `test/e2e/theme.e2e.js` (mới) | AC04–AC06, AC08, AC09, AC11 (font qua `document.fonts`), AC22, AC25, AC27 phần chủ đề | FR04–FR10, FR18, FR21 |
| `test/e2e/filters.e2e.js` (mới) | AC17–AC21 trên UI desktop và 360px | FR15–FR17 |
| `test/e2e/account.e2e.js`, `test/e2e/lock.e2e.js` | AC12, AC13 (ẩn trang, mất focus, khoá, sai/đúng mật khẩu), AC32 | FR11, FR12, NFR08 |
| `test/e2e/mobile.e2e.js` | Chọn bộ lọc rồi tìm không còn xoá chữ tìm (nếu test cũ khoá hành vi đó: đổi có chủ đích, ghi `implement.md`) | FR16, NFR10 |
| `test/e2e/perf.e2e.js` | Thêm đo chọn bộ lọc Môi trường với 500 item và thời gian đổi chế độ (≤ 200 ms) | NFR04 |
| `test/sync/banner.sync.js` (mới) | AC14–AC16 trên `wrangler pages dev` thật, dùng cách tạo trạng thái của `status.sync.js` | FR13, FR14 |
| `test/server/routing-headers.server.js`, `testkit/serve.mjs` | Chuỗi CSP mới đọc từ `_headers`; test nào so nguyên văn thì cập nhật | NFR07 |
| `docs/04-security.md` | CSP thêm `font-src 'self'`; dòng "Hiện master password" (tự che 15 s, giới hạn ảnh đa nhiệm); dòng "Lựa chọn giao diện ở `localStorage`" | FR22 |
| `docs/07-features.md` | F-PWA-05, F-VIEW-01, F-VIEW-02 (tìm trong bộ lọc, giữ chữ tìm khi đổi bộ lọc, bộ lọc Môi trường), F-SYNC-02 (dải), § "Thiết kế giao diện", bảng "Thông báo và trạng thái" | FR22 |
| `docs/02-architecture.md`, `.claude/CLAUDE.md` | Cây repo thêm `themes/`, `fonts/`, `appearance-boot.js`; ngoại lệ "script cổ điển duy nhất" và quy tắc thêm chủ đề | Quy ước CLAUDE.md |
| `docs/epics/KM-003/artifacts/spec.md` | Ghi chú FR45, AC42 bị thay bởi KM-015 FR05; AC51 đo theo KM-015 NFR01 | FR22 |
| `docs/epics/KM-008/KM-008.md`, `KM-009/KM-009.md`, `KM-010/KM-010.md`, `KM-012/KM-012.md` | Dòng nhắc xem lại giao diện theo KM-015 (Concern 6); dòng KM-012 xét cùng master password đang hiện (Concern 4) | Concern 4, 6 |
| `docs/epics/KM-015/evidence/` (mới) | Script đo trên giả lập Android/iOS qua CDP (theo mẫu `docs/epics/KM-006/evidence/ac51-verify/scripts/`), ảnh chụp | NFR05, AC01, AC29 |

## 3. Order

1. **Công cụ test.** Thêm vào `testkit/e2e/driver.mjs`: giả lập giảm chuyển động, đếm animation đang chạy, đếm vi phạm CSP, ghi request ngoài origin. Sau bước này test có thể *thấy* được NFR03, NFR07; mọi test cũ vẫn xanh vì chưa có gì đổi.
2. **Cơ chế chủ đề + font + CSP.** Tạo `appearance-boot.js`, `appearance.js`, `themes/galaxy.css` (chỉ token, chưa có cảnh nền), chuyển token khỏi `styles.css`, thêm `@font-face` và tệp font, `font-src 'self'` ở `_headers`, cập nhật `index.html`, các test tĩnh, `theme-contrast.test.js`, `appearance.test.js`, test AC42 ở `sweep.e2e.js`, chuỗi CSP ở test server; `npm run sw-version`. Sau bước này: app dùng màu Ngân hà và chữ Inter trên bố cục cũ, chế độ theo `data-mode` (vẫn mặc định Hệ thống), contrast đo theo NFR01; `npm test`, `test:e2e`, `test:server` xanh.
3. **Cảnh nền, kính, chuyển động; đo độ mượt (Concern 1).** Vẽ cảnh nền vào `#scene`, lớp `.glass` cho các cột, thẻ gate, hộp thoại; reduced-motion; fallback không làm mờ. Đo NFR05 trên giả lập Android (tab và app đã cài) và ghi số iOS. **Không đạt thì dừng**, đưa originator số đo các mức giảm (kính đục hơn; bỏ làm mờ nền trên máy cảm ứng; cảnh nền tĩnh trên máy cảm ứng), ghi mức được chọn vào `implement.md`. Sau bước này: biết chắc diện mạo nào chạy được trước khi đổ công vào từng màn.
4. **Từng màn theo bản mẫu.** Chỉ CSS và lớp (class) cần thiết trong `styles.css` (và vài `class` trong `ui/*.js` nếu thiếu móc): gate, cột điều hướng, danh sách, chi tiết, form sửa, mọi hộp thoại, toast, thanh bản mới, `#shield`, trạng thái trống. Không đổi chuỗi, không đổi DOM có nghĩa. Sau bước này: AC01 chụp được ở cả hai chế độ, desktop và 360px; mọi e2e cũ (AC02) xanh.
5. **Cài đặt: Chủ đề và Giao diện; `theme-color`.** `settings-dialog.js`, `theme.e2e.js`. Sau bước này: đổi được chế độ/chủ đề trong app, lưu theo thiết bị, khung đầu đúng; AC04–AC09, AC25 có test.
6. **Hiện/Che master password.** `reveal.js`, dùng ở `gate.js`, `account-dialogs.js`, `app.js` (che khi khoá); `reveal.test.js`, e2e. Sau bước này: AC12, AC13, AC32 có test.
7. **Bộ lọc Môi trường và tìm trong bộ lọc.** `vault-query.js` trước (test đơn vị), rồi `app.js`, `nav.js`, `list.js`, `shell.js`, `filters.e2e.js`, `perf.e2e.js`. Sau bước này: AC17–AC21, AC28 phần lọc có test; mọi test cũ khoá "chọn bộ lọc thì xoá chữ tìm" đã đổi có chủ đích.
8. **Dải đồng bộ.** `sync-status.js`, `shell.js`, `banner.sync.js`. Sau bước này: AC14–AC16, AC23 có test; `status.sync.js` vẫn xanh.
9. **Chủ đề thử (AC10).** Thêm `themes/trial.css` + một dòng `<link>`, chạy `theme-contrast` và `theme.e2e.js` với nó, ghi diff vào `implement.md`, rồi gỡ và kiểm AC09. Sau bước này: FR09 được chứng minh, repo không giữ chủ đề thử.
10. **Tài liệu và đo cuối.** Docs ở bảng Files, dòng ở KM-008/009/010/012, ghi chú KM-003; `npm run sw-version`; chạy đủ năm lệnh NFR10; đo NFR04, NFR06 (cỡ trước/sau, thời gian cài lần đầu), AC11, AC31, AC33 trên giả lập; điền `implement.md`.

**Batches** — consecutive steps one fresh session can finish, tests passing.

**Batch 1** — steps 1–2: cơ chế chủ đề, font, CSP mới, contrast theo NFR01; app mang màu Ngân hà trên bố cục cũ, `npm test` + `test:e2e` + `test:server` xanh.
**Batch 2** — step 3: cảnh nền và kính chạy, có số đo Android/iOS; nếu không đạt NFR05 thì batch kết thúc bằng câu hỏi cho originator, không đi tiếp.
**Batch 3** — step 4: mọi màn theo bản mẫu ở hai chế độ, có ảnh chụp; e2e cũ xanh.
**Batch 4** — steps 5–6: Cài đặt Chủ đề/Giao diện và Hiện/Che master password, có test đơn vị và e2e.
**Batch 5** — step 7: bộ lọc Môi trường và tìm trong bộ lọc, test đơn vị + e2e + perf.
**Batch 6** — step 8: dải đồng bộ, `test:sync` xanh.
**Batch 7** — steps 9–10: chủ đề thử, tài liệu, số đo cuối, năm lệnh xanh.

## 4. Risks

| Risk | Likelihood | What we do about it |
|---|---|---|
| Kính (`backdrop-filter`) và tinh vân `filter: blur(60px)` của bản mẫu giật trên giả lập Android (Concern 1) | Cao | Đo ở bước 3 trước khi làm từng màn. Cảnh nền vẽ một lần vào lớp `position: fixed` riêng, chỉ animate `transform`/`opacity` với `will-change`; tinh vân dùng `radial-gradient` thay `filter: blur` nếu đo thấy tốn. Không đạt thì originator chọn mức giảm |
| Test cũ khoá diện mạo và hành vi cũ (blast radius): `sweep.e2e.js` AC42 (`rgb(18, 20, 23)`), `ui-static.test.js` AC51, test `index.html` "đúng một script", test CSS cấm `url(`, test so chuỗi CSP (`serve.mjs`, `routing-headers.server.js`, 04), e2e nào giả định chọn bộ lọc thì xoá chữ tìm hoặc bộ lọc mất đánh dấu khi tìm (`nav.js` `on = !query && …`) | Chắc chắn | Đổi có chủ đích, giữ ngưỡng và ý nghĩa; mỗi test đổi ghi vào `implement.md` kèm lý do (NFR10, AC34). Không sinh lại cho xanh |
| `setFilter` giữ chữ tìm làm đổi hành vi đã có trên mobile (đi từ trang chủ vào bộ lọc với chữ tìm cũ còn trong ô) | Trung bình | Ô tìm ở trang chủ mobile tìm trên cả vault và chuyển bộ lọc về Tất cả (FR16); `mobile.e2e.js` phủ đường trang chủ → bộ lọc → tìm → quay lại |
| Chrome lưu master password đang hiện (ô `type=text`) vào lịch sử tự điền khi gửi form | Trung bình | Che lại ở pha capture của `submit`, trước mọi xử lý; giữ `autocomplete` của ô; AC32 dò `localStorage`, IndexedDB và thư mục profile (đã có trong `sweep.e2e.js`) với chuỗi đánh dấu |
| Script cổ điển và `localStorage` là hai thứ mới với quy ước repo | Trung bình | Ghi ngoại lệ vào `docs/02`, `CLAUDE.md`, 04; `localStorage` chỉ giữ hai chuỗi trong danh sách cho phép, `cleanAppearance` bỏ mọi thứ khác. Khó đảo ngược thấp: đổi nơi lưu sau này chỉ mất lựa chọn của thiết bị |
| Font: tải về từ nguồn ngoài lúc implement; tệp variable có thể > 400 KB hoặc thiếu glyph tiếng Việt | Thấp | Lấy từ bản phát hành chính thức, ghi checksum và giấy phép; đo cỡ; kiểm glyph bằng `document.fonts.check('600 16px Inter', 'Đã khoá ệ ữ')` ở AC11. Quá ngưỡng thì dùng ba tệp con có `unicode-range` |
| Contrast "xấu nhất trên từng màu cảnh nền" quá khắt khe với bảng màu bản mẫu (chữ phụ `--muted` trên kính trong ở chế độ sáng) | Trung bình | Điều chỉnh token (độ đục bề mặt, sắc độ `--muted`) đến khi đạt, so mắt với bản mẫu; ngưỡng không hạ |
| Cập nhật app: SW cũ cache `index.html` cũ, bản mới thêm script/CSS/font | Thấp | `_headers` và mọi tệp mới nằm trong hash của `sw-version`; `pwa.e2e.js` có sẵn luồng cập nhật, thêm kiểm lựa chọn Sáng còn sau cập nhật (AC06) |
| Điều ít chắc nhất: `prefers-reduced-motion` có tắt được animation trong top layer của `<dialog>` và pseudo-element không; `getAnimations()` có thấy hết không | Trung bình | Quy tắc reduced-motion dùng `*, *::before, *::after` và `::backdrop`; AC22 đếm `document.getAnimations({subtree})` và quét `getComputedStyle` cho `animation-name`/`transition-duration` khác 0 |
| Hai tab cùng mở: đổi chế độ ở tab này, tab kia giữ cũ tới khi tải lại | Thấp | Spec không đòi; `appearance-boot.js` nghe sự kiện `storage` để tab kia đổi theo (vài dòng, không thêm phạm vi hành vi) |

## 5. Proofs

| Criterion | Proof | How it is run |
|---|---|---|
| `KM-015-AC01` | Ảnh chụp mọi màn/hộp thoại FR01, Tối và Sáng, 1280×800 + giả lập Android + iOS; originator ghi đạt/không theo màn | `npm run test:e2e` (`sweep.e2e.js` chụp `page.shot`), script giả lập ở `docs/epics/KM-015/evidence/`; kiểm tay trong `verify.md` |
| `KM-015-AC02` | Toàn bộ e2e cũ; AC43 (3 cột 900px), xếp chồng 899/360px, ≤ 3 chạm tới copy; quét DOM không có tab dưới / bộ chọn vault / thùng rác / số thiết bị | `npm run test:e2e` (`sweep.e2e.js`, `mobile.e2e.js`) |
| `KM-015-AC03` | Script một lần trích mọi chuỗi literal trong `src/public/js/ui/*.js` ở `master` và ở nhánh, so hai tập: chuỗi cũ còn nguyên, chuỗi mới chỉ thuộc phần mới; AC44 (từ cấm, gồm "thẻ") vẫn chạy | Script trong `docs/epics/KM-015/evidence/`, kết quả dán vào `implement.md`; `npm test` cho AC44 |
| `KM-015-AC04` | Mở Cài đặt: radio Ngân hà `checked`, có ảnh xem trước, chữ "Đang dùng"; với chủ đề thử: chọn rồi đo thời gian tới khi màu nền tính toán đổi ≤ 200 ms, `__noReload` còn | `theme.e2e.js`; phần chủ đề thử chạy ở bước 9 |
| `KM-015-AC05` | `colorScheme('light'/'dark')` khi ở Hệ thống → đổi theo; chọn Tối rồi emulate light → vẫn tối; chọn Sáng khi OS tối → sáng; không tải lại | `theme.e2e.js`, test AC42 đã sửa trong `sweep.e2e.js` |
| `KM-015-AC06` | Chọn Sáng → tải lại; khoá/mở khoá; đăng xuất; cập nhật SW (luồng `pwa.e2e.js`); `setOffline(true)` rồi mở lại → `data-mode="light"` trên màn mở khoá và đăng nhập | `theme.e2e.js`, `pwa.e2e.js` |
| `KM-015-AC07` | Hai hồ sơ Chrome: đổi chế độ ở A → B không đổi; A: 0 request `/api` mới, số thay đổi chờ không đổi, không có lần ghi vault (đếm qua CDP IndexedDB) | `npm run test:sync` (thêm ca vào `banner.sync.js` hoặc `privacy.sync.js`) |
| `KM-015-AC08` | `Page.startScreencast` / trace từ lúc reload với chế độ khác OS: khung đầu có nội dung có màu nền của chế độ đã chọn; thêm kiểm `data-mode` đã gán trước `DOMContentLoaded` qua `addInit` | `theme.e2e.js` |
| `KM-015-AC09` | Ghi `localStorage` `{"theme":"gone","mode":"light"}` → Ngân hà sáng, mở khoá được, 0 lỗi console; ghi chuỗi hỏng / xoá → Ngân hà + Hệ thống | `appearance.test.js`, `theme.e2e.js` |
| `KM-015-AC10` | Bước 9: diff chỉ gồm `themes/trial.css` + một dòng `<link>` (kiểm bằng `git diff --stat`); trial hiện trong Cài đặt, chọn được, `theme-contrast` xanh; gỡ → AC09 | Tay, diff và kết quả ghi `implement.md` |
| `KM-015-AC11` | Giả lập Android + iOS: cài, tắt mạng, mở lần đầu: `document.fonts.check` cho 400/500/600/700 với "Đã khoá Mở khoá ệ ữ" là true, font tính toán là Inter; log mạng không có host khác origin | Script giả lập trong `evidence/`; Chrome desktop trong `theme.e2e.js` |
| `KM-015-AC12` | Mỗi màn có ô master password: nút riêng, `aria-pressed="false"` ban đầu, tên cho trình đọc màn hình, Tab + Space bật được; gõ `Mật khẩu ệ 123` → Hiện → `type=text` và `value` đúng; Che → `password`; mức độ mạnh không đổi | `account.e2e.js`, `lock.e2e.js` |
| `KM-015-AC13` | Đồng hồ giả 14 s/15 s; submit sai/đúng; `setBackground(true)`; blur cửa sổ; đóng hộp thoại; khoá → che lại, value giữ | `reveal.test.js` (đơn vị), `lock.e2e.js`, `account.e2e.js` |
| `KM-015-AC14` | Tạo Lỗi đồng bộ, Cần đăng nhập lại, Offline (có/không thay đổi chờ) trên server thật: dải đúng ký hiệu, chữ, lời giải thích, nút; Đồng bộ ngay khi Lỗi → một lượt ≤ 1 s; khi Offline → báo không mạng; Đăng nhập lại → hộp thoại đăng nhập | `npm run test:sync` (`banner.sync.js`) |
| `KM-015-AC15` | Đang đồng bộ, N thay đổi chờ, Đã đồng bộ, Chỉ trên máy này, Đã đăng xuất → không có `.sync-banner`; Lỗi + Offline → một dải của Lỗi; hết lỗi → dải mất | `banner.sync.js` |
| `KM-015-AC16` | Offline ở 1280×800 với mỗi bộ lọc + item mở, và 360×640 trang chủ + danh sách: `getBoundingClientRect` của dải nằm trong viewport khi `scrollTop=0`; vùng `status` chứa chữ; `activeElement` không đổi; copy ≤ 3 chạm | `banner.sync.js` |
| `KM-015-AC17` | Vault đúng mô tả: `envNameGroups` = `prod`(1), `uat`, `dev` theo thứ tự; chọn `prod` → item hiện một lần; nhóm có ở cột điều hướng desktop và trang chủ 360px | `vault-query.test.js`, `filters.e2e.js` |
| `KM-015-AC18` | Copy field trong bộ lọc Môi trường `prod` → cảnh báo prod; vault không env → nhóm rỗng | `filters.e2e.js`, `vault-query.test.js` |
| `KM-015-AC19` | Mỗi bộ lọc + chữ khớp trong/ngoài: chỉ item trong bộ lọc, nút bộ lọc `aria-current`, tiêu đề có cả hai; Tất cả giữ chữ; xoá chữ về đủ; tìm ở trang chủ 360px trên cả vault | `vault-query.test.js`, `filters.e2e.js` |
| `KM-015-AC20` | "Mật khẩu VPN", text "đà nẵng", secret "zebra": `mat khau`, `da nang` thấy; `zebra` không | `vault-query.test.js` |
| `KM-015-AC21` | Bộ lọc Project A + chữ chỉ khớp ở B: thông điệp nêu chữ và "A"; bấm "Tìm trên cả vault" → Tất cả, chữ giữ, thấy item B | `filters.e2e.js` |
| `KM-015-AC22` | Bình thường: mọi animation đang chạy thuộc `#scene` (chu kỳ ≥ 6 s) hoặc icon Đang đồng bộ; `reducedMotion(true)`: đi qua mọi màn + trạng thái Đang đồng bộ, `getAnimations().length === 0` và không phần tử nào có transition khác 0 | `theme.e2e.js`, `banner.sync.js` (Đang đồng bộ) |
| `KM-015-AC23` | Mỗi trạng thái KM-006 FR31 + item xung đột, desktop + 360px, hai chế độ: chữ, ký hiệu, thứ tự đúng; lớp `tone-*` đúng tông; badge có ⚠; `status.sync.js`, KM-006 AC41, AC45 xanh | `npm run test:sync` |
| `KM-015-AC24` | Vault có env màu `red` mở trên bản mới → lớp `env-red`, màu tính toán là token đỏ của chủ đề ở hai chế độ; bộ chọn màu có sáu màu cũ | `projects.e2e.js`; `theme-contrast.test.js` kiểm mỗi chủ đề có đủ sáu `--env-*` cho hai chế độ |
| `KM-015-AC25` | OS tối, app Sáng → `meta[name=theme-color]` là nền sáng; đổi Tối → đổi theo | `theme.e2e.js` |
| `KM-015-AC26` | Contrast ghép lớp như NFR01 cho mọi chủ đề đăng ký; thêm ca âm: sửa tạm một token trong bộ nhớ test → test báo đúng cặp | `npm test` (`theme-contrast.test.js`) |
| `KM-015-AC27` | Chỉ bàn phím: luồng 3.1 KM-003, đổi chủ đề/chế độ, Hiện/Che, bộ lọc Môi trường, nút dải; focus luôn có outline nhìn thấy (`:focus-visible` tính toán ≠ none); 899/360px: `scrollWidth ≤ clientWidth`, vùng chạm ≥ 44×44, ô nhập ≥ 16px | `sweep.e2e.js` (phần trợ năng có sẵn, mở rộng), `banner.sync.js` cho nút dải |
| `KM-015-AC28` | Trung vị 5 lần: mở khoá 200 KB ≤ 1,5 s, lưu 1 MB ≤ 500 ms, lọc/tìm/chọn Môi trường 500 item ≤ 100 ms, đổi chế độ ≤ 200 ms | `perf.e2e.js` |
| `KM-015-AC29` | Giả lập Android (tab + app đã cài): cuộn 200 item, chuyển màn 5 lần, khung trung vị ≤ 17 ms, p95 ≤ 33 ms qua `Tracing`/`PerformanceObserver`; iOS ghi số | Script trong `evidence/`, số đo vào `implement.md` (bước 3 và 10) |
| `KM-015-AC30` | Cộng cỡ tệp SHELL trước (`git show master`) và sau; tách font / phần còn lại; thời gian cài lần đầu trên giả lập | Script đo trong `evidence/`, ghi `implement.md` |
| `KM-015-AC31` | Đi mọi luồng hai chế độ dưới `serve.mjs` (đọc `_headers`): 0 vi phạm CSP, 0 request ngoài origin; test chuỗi CSP chỉ khác `font-src 'self'`; `dependencies` rỗng | `sweep.e2e.js`, `ui-static.test.js`, `routing-headers.server.js` |
| `KM-015-AC32` | Chuỗi đánh dấu làm master password: Hiện, mở khoá sai rồi đúng, khoá → dò console, lỗi, URL, IndexedDB, `localStorage`, Cache Storage, thư mục profile | `sweep.e2e.js` (mở rộng AC46 đã có) |
| `KM-015-AC33` | Luồng chính hai chế độ trên Chrome desktop, giả lập Android, giả lập iOS, tab và app đã cài; Safari desktop chạy tay, lỗi ghi artifact; tắt `backdrop-filter` (CDP override `@supports` không làm được, nên test bằng lớp `no-blur` mà CSS fallback dùng chung) → AC26 vẫn đúng vì test contrast tính cả bề mặt đục | Script giả lập; `theme-contrast.test.js`; kiểm tay trong `verify.md` |
| `KM-015-AC34` | `npm test`, `npm run test:browser`, `npm run test:e2e`, `npm run test:server`, `npm run test:sync` xanh; bảng FR → test trong `implement.md`; danh sách test cũ đã đổi, ít nhất AC42, AC51, các test CSP | Chạy năm lệnh, dán output vào `implement.md` |
| `KM-015-AC35` | Mỗi mục FR22 có thay đổi tương ứng trong diff của `docs/` | Đọc diff ở bước 10; verifier đọc lại |

## 6. Feedback loop

- **Đơn vị:** `npm test` sau mỗi thay đổi ở `vault-query.js`, `appearance.js`, `reveal.js`, theme CSS (contrast chạy trong `npm test`, nên đổi một token là biết ngay có tụt ngưỡng không).
- **Màn hình:** `npm start` (`testkit/serve.mjs`, phục vụ với `_headers` thật) mở trong Chrome, cạnh bản mẫu `docs/epics/KM-015/design/*.dc.html`; `page.shot` trong e2e chụp cả hai chế độ ở 1280 và 360px để so mắt.
- **Thiết bị:** giả lập Android trên máy Mac qua Chrome remote debugging (cách KM-006 đã làm ở `docs/epics/KM-006/evidence/ac51-verify/scripts/`), giả lập iOS Safari cho số đo và ảnh; dùng ngay ở bước 3, trước khi làm từng màn.
- **Đồng bộ:** `npm run test:sync` trên `wrangler pages dev` thật cho dải đồng bộ.

## 7. Deliberately not doing

- Mọi thứ ở spec §7: đổi bố cục theo bản mẫu, phần tử bản mẫu mà app không có, chủ đề thứ hai, đồng bộ lựa chọn, bộ lọc Yêu thích, lọc chồng nhiều bộ lọc, dải cho xung đột/dung lượng, đổi chủ đề khi đang khoá, tự che secret item (KM-012).
- Không đụng `core/`, `session.js`, `sync.js`, `store.js`, server, migration: không có thay đổi dữ liệu hay giao thức. Lựa chọn giao diện không vào `meta.settings` để "Xoá dữ liệu" và vault không liên quan; plan **giữ** lựa chọn giao diện khi xoá dữ liệu thiết bị (nó không chứa danh tính, KM-006 NFR04 vẫn đạt). Nếu originator muốn xoá cả nó thì là một dòng trong luồng xoá dữ liệu, cần quyết khi duyệt plan.
- Không áp `passwordField` cho ô token đăng ký và ô secret của item: không phải master password; secret item đã có cơ chế che riêng (KM-003 FR41, KM-012).
- Không thêm bộ subset font hay công cụ build: font kèm nguyên tệp chính thức (hoặc ba tệp con chính thức nếu quá cỡ).
- Không thay `meta.settings`, `cleanSettings` hay bộ đếm thời gian khoá.
