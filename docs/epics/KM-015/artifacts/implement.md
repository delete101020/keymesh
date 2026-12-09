# Implementation Summary — Giao diện kính lỏng Ngân hà và đổi chủ đề trong app

**Epic ID:** `KM-015`
**Author:** Engineer
**Status:** Draft
**Created:** `2026-12-09`
**Traces to:** `plan.md`

---

## 1. Branch and PR

| | |
|---|---|
| Branch | `feat/KM-015-galaxy-ui` |
| PR | Chưa mở: máy không có `gh`. Mở từ trang compare của GitHub cho nhánh `feat/KM-015-galaxy-ui` (mô tả PR soạn sẵn trong lần giao việc này) |

## 2. Progress

> *One row per batch. A session in a batched run reads this first; rows marked
> done are not redone.*

| Batch | Plan steps | Commits | Tests run | State |
|---|---|---|---|---|
| 1 | 1–2 | `1e482b9`, `4fbbf16` (bước 2 và 3 chung một commit) | `npm test` 296/296, `test:browser` 290/290, `test:e2e` 89/89, `test:server` 72/72 | done |
| 2 | 3 | `4fbbf16` | như trên; `android-perf.mjs` trên giả lập Android | done |
| 3 | 4–10 | `a0b1249`, `2b4e6ab`, `d347525`, `6785f0d`, `7319540`, `3ba4e3b`, commit bước 10 | Năm lệnh NFR10 ở §4 `KM-015-AC34`; `android-perf.mjs` đo lại | done |

## 3. What was built

| Plan step | Change | Files |
|---|---|---|
| 1 | Driver e2e: `reducedMotion(on)`, `runningAnimations()`, `offOrigin()`; `frame()` chờ một khung hình sau `click`/`key` | `testkit/e2e/driver.mjs` |
| 2 | Cơ chế chủ đề (script cổ điển `appearance-boot.js` đặt `data-theme`/`data-mode` trước khung hình đầu), token Ngân hà hai chế độ, font Inter tự host, CSP `font-src 'self'`, test tương phản theo NFR01 | `src/public/js/appearance-boot.js`, `src/public/js/appearance.js`, `src/public/themes/galaxy.css`, `src/public/styles.css`, `src/public/index.html`, `src/public/_headers`, `src/public/fonts/*`, `testkit/serve.mjs`, `test/theme-contrast.test.js`, `test/appearance.test.js`, `test/ui-static.test.js`, `test/e2e/sweep.e2e.js`, `docs/04-security.md` |
| 3 | Cảnh nền vẽ vào `#scene` (16 ô), kính cho cột, header, thẻ gate, hộp thoại, thanh bản mới; fallback đục (`@supports not` và `html.no-blur`); giảm chuyển động tắt mọi animation và transition; đo NFR05 | `src/public/themes/galaxy.css`, `src/public/styles.css`, `src/public/index.html`, `docs/epics/KM-015/evidence/android-perf.mjs`, `docs/epics/KM-015/evidence/shots.mjs` |
| 4 | Từng màn theo bản mẫu, chỉ CSS: nút và bộ lọc viên thuốc, hàng danh sách bo tròn, nhóm field, hộp thoại, toast viên thuốc, thanh đồng bộ thành kính; không đổi chuỗi hay DOM | `src/public/styles.css`, `src/public/themes/galaxy.css` (`--gloss`) |
| 5 | Cài đặt › **Chủ đề** (radio có ảnh xem trước, "✓ Đang dùng") và **Giao diện** Hệ thống/Tối/Sáng; ký hiệu ↻ xoay khi đang đồng bộ; `manifest.webmanifest` theo nền Ngân hà (sửa ở bước 10) | `src/public/js/ui/settings-dialog.js`, `src/public/styles.css`, `src/public/themes/galaxy.css`, `src/public/manifest.webmanifest`, `test/e2e/theme.e2e.js`, `test/e2e/pwa.e2e.js` |
| 6 | Nút Hiện/Che cho mọi ô master password; tự che sau 15 s, khi gửi form (capture), trang ẩn, cửa sổ mất focus, ô rời trang, hộp thoại đóng; `autocomplete=off` khi đang hiện | `src/public/js/ui/reveal.js` (mới), `src/public/js/ui/gate.js`, `src/public/js/ui/account-dialogs.js`, `src/public/styles.css`, `test/reveal.test.js`, `test/e2e/reveal.e2e.js`, `test/e2e/sweep.e2e.js` |
| 7 | Bộ lọc **Môi trường** (gộp env cùng tên); tìm kiếm thu hẹp trong bộ lọc, đổi bộ lọc giữ chữ tìm, trạng thái trống có "Tìm trên cả vault"; ô tìm trang chủ mobile tìm cả vault | `src/public/js/vault-query.js`, `src/public/js/app.js`, `src/public/js/ui/nav.js`, `src/public/js/ui/list.js`, `src/public/js/ui/shell.js`, `src/public/styles.css`, `test/vault-query.test.js`, `test/e2e/filters.e2e.js`, `test/e2e/perf.e2e.js`, `test/e2e/projects.e2e.js` |
| 8 | Dải đồng bộ cho Lỗi đồng bộ / Cần đăng nhập lại / Offline, trong vùng `role=status` luôn có trong trang | `src/public/js/ui/sync-status.js`, `src/public/js/ui/shell.js`, `src/public/styles.css`, `test/sync/banner.sync.js` |
| 9 | Chủ đề thử "Biển" thêm rồi gỡ (AC10); giữ tệp và script kiểm để chạy lại | `docs/epics/KM-015/evidence/trial-theme/*` |
| 10 | Tài liệu (FR22), dòng nhắc ở KM-008/009/010/012, script đo AC03/AC30, ảnh chụp AC01, đo lại AC29 | `docs/07-features.md`, `docs/04-security.md`, `docs/02-architecture.md`, `.claude/CLAUDE.md`, `docs/epics/KM-003/artifacts/spec.md`, `docs/epics/KM-008/KM-008.md`, `docs/epics/KM-009/KM-009.md`, `docs/epics/KM-010/KM-010.md`, `docs/epics/KM-012/KM-012.md`, `docs/epics/KM-015/evidence/{strings-diff,shell-size,install-time}.mjs`, `docs/epics/KM-015/evidence/shots/*` |

### FR → test

| FR | Test hoặc kiểm tay |
|---|---|
| FR01 | Ảnh `evidence/shots/` (20 ảnh, 1280 và 360, Tối và Sáng); kiểm tay trong `verify.md` |
| FR02 | Toàn bộ e2e cũ (`sweep.e2e.js` AC43/AC44, `mobile.e2e.js` ≤ 3 chạm) |
| FR03 | `strings-diff.mjs` (AC03); `ui-static.test.js` AC44 |
| FR04 | `theme.e2e.js` AC04; AC10 ở bước 9 |
| FR05 | `theme.e2e.js` AC05; `sweep.e2e.js` AC42 |
| FR06 | `theme.e2e.js` AC06; `pwa.e2e.js` (sau cập nhật); `banner.sync.js` AC07 |
| FR07 | `theme.e2e.js` AC08 (screencast từng khung hình sau tải lại) |
| FR08 | `theme.e2e.js` AC09; `appearance.test.js`; `check-removed.mjs` |
| FR09 | `theme-contrast.test.js` đọc mọi `<link data-theme-id>`; AC10 bước 9 |
| FR10 | `theme.e2e.js` AC11 |
| FR11, FR12 | `reveal.test.js`, `reveal.e2e.js` |
| FR13, FR14 | `banner.sync.js` |
| FR15 | `vault-query.test.js`, `filters.e2e.js` AC17/AC18 |
| FR16, FR17 | `vault-query.test.js`, `filters.e2e.js` AC19–AC21 |
| FR18 | `theme.e2e.js` AC22, `banner.sync.js` (Đang đồng bộ) |
| FR19 | `banner.sync.js` (tông màu hai chế độ), `status.sync.js` |
| FR20 | `theme-contrast.test.js` AC24, `projects.e2e.js` AC15 |
| FR21 | `theme.e2e.js` AC25 |
| FR22 | Diff `docs/` ở bước 10 (AC35) |

## 4. Proofs executed

### `KM-015-AC01` `KM-015-AC02`

Ảnh ở `docs/epics/KM-015/evidence/shots/` (màn tạo tài khoản, mở khoá, chính, sửa, chọn loại item, project, Cài đặt ở 1280×800; trang chủ, danh sách, chi tiết ở 360; mỗi màn Tối và Sáng). Originator ghi đạt/không theo màn ở `verify.md`. AC02: e2e cũ xanh ở `KM-015-AC34`.

```
$ node docs/epics/KM-015/evidence/shots.mjs docs/epics/KM-015/evidence/shots
shots in /Users/kingfisher/Projects/Me/keymesh/docs/epics/KM-015/evidence/shots
```

### `KM-015-AC03`

```
$ node docs/epics/KM-015/evidence/strings-diff.mjs
base master: 376 strings, HEAD: 394
gone (0):
new (18):
  + Kết quả cho “…” trong …
  + Không có item nào khớp “…” trong ….
  + Tìm trên cả vault
  + Môi trường
  + nav-envname-…
  + Môi trường …
  + Hiện ……
  + icon reveal
  + Chủ đề
  + theme-choice on
  + input[value="…"]
  + ✓ Đang dùng
  + seg mode-choices
  + Giao diện
  + Chủ đề và giao diện chỉ áp dụng trên thiết bị này.
  + Phiên đăng nhập đã hết. Dữ liệu và thay đổi vẫn giữ trên máy.
  + … Lần thành công gần nhất: ….
  + sync-banner tone-…
```

Không chuỗi cũ nào mất; chuỗi mới thuộc FR04, FR05, FR11, FR13, FR15–FR17 (phần còn lại là tên lớp và selector).

### `KM-015-AC04` `AC05` `AC06` `AC08` `AC09` `AC11` `AC22` `AC25` `AC27` `AC28` (`theme.e2e.js`)

```
$ node --test --test-concurrency=1 --test-timeout=180000 test/e2e/theme.e2e.js
✔ KM-015 AC04 FR04 Cài đặt › Chủ đề: Ngân hà with a preview, marked in use in words and for a screen reader
✔ KM-015 AC05 FR05 System by default and follows the OS; Dark and Light ignore it; no reload
✔ KM-015 AC25 FR21 the browser bar follows the mode in use, not the OS
✔ KM-015 AC06 FR06 Light survives a reload, lock and unlock, and opening offline; on the lock screen too
✔ KM-015 AC08 FR07 after a reload the first frame already has the chosen mode
✔ KM-015 AC09 FR08 a theme that is gone falls back to Ngân hà keeping the mode; damaged or cleared gives System
✔ KM-015 AC11 FR10 Inter, four weights, Vietnamese, from this origin
✔ KM-015 AC22 FR18 NFR03 only the scene moves, slowly; with reduced motion nothing does
# mode change ms: 26, 28, 29, 29, 28 median 28
✔ KM-015 AC28 NFR04 changing the mode shows within 200 ms (median of 5)
✔ KM-015 AC27 the mode can be changed with the keyboard alone, and focus stays visible
ℹ pass 10
ℹ fail 0
```

AC06 sau cập nhật app: `pwa.e2e.js` "KM-004 AC05 KM-015 AC06 … Light stays" xanh trong lần chạy e2e cuối.

### `KM-015-AC07` `AC14` `AC15` `AC16` `AC23` (`banner.sync.js`, `wrangler pages dev` thật)

```
$ node --test --test-concurrency=1 --test-timeout=300000 --test-reporter=tap test/sync/banner.sync.js
ok 1 - KM-015 AC15 AC22 FR13 no strip while local, synced, pending or syncing; the syncing symbol is the one thing that turns, and stops with reduced motion
# KM-015 AC23 tones: {"offline-dark":"tone-gray","offline-light":"tone-gray"}
ok 2 - KM-015 AC14 AC16 AC23 FR13 FR14 FR19 offline: the strip, in view everywhere, read out without taking focus; Đồng bộ ngay says no network
# KM-015 AC15 AC23: {"error-dark":"tone-red","error-light":"tone-red","errorAndOffline":"Lỗi đồng bộ","roundMs":29}
ok 3 - KM-015 AC14 AC15 AC23 FR13 FR14 error: cause and Đồng bộ ngay (one round within 1 s); error and offline together give one strip; it goes by itself
# KM-015 AC23 tones: {"needs-login-dark":"tone-red","needs-login-light":"tone-red"}
ok 4 - KM-015 AC14 AC15 AC23 FR13 needs login: the strip opens the log-in-again dialog; logged out has none
ok 5 - KM-015 AC07 FR06 NFR08 changing the mode on one device: the other does not change; no request, no change waiting, no vault write
# pass 5
# fail 0
```

AC23 còn có `status.sync.js` (KM-006 AC41) xanh trong lần chạy `test:sync` cuối.

### `KM-015-AC10` (bước 9, chủ đề thử)

Thêm `src/public/themes/trial.css` và một dòng `<link>`, rồi `npm run sw-version`:

```
$ git diff --stat; git status --short src/public
 src/public/index.html | 1 +
 src/public/sw.js      | 3 ++-
 2 files changed, 3 insertions(+), 1 deletion(-)
?? src/public/themes/trial.css
$ node --test test/theme-contrast.test.js
✔ KM-015 AC26 NFR01 FR09 every registered theme reaches 4.5:1 for text and 3:1 for focus and input borders, both modes
✔ KM-015 AC24 FR20 every theme has the six env colours of KM-003 FR18 in both modes
✔ KM-015 NFR01 the scene draws only with --scene-* tokens, so the list above is every colour behind a surface
✔ KM-015 AC26 the check fails, naming the pair, when one token drops under its threshold
$ node docs/epics/KM-015/evidence/trial-theme/check-added.mjs
choices: [ 'Ngân hà', 'Biển (thử)' ]
after: {"theme":"trial","mode":"dark","scene":"radial-gradient(50% 35% at 30% 60%, rgb(15, 95, 110) 0px, rg","inUse":"Biển (thử)","stored":"{\"theme\":\"trial\",\"mode\":\"system\"}","noReload":true} change 26 ms
AC10 trial: ok
```

`sw.js` là tệp sinh ra (`npm run sw-version`), không phải mã viết tay. Gỡ tệp và dòng `<link>`, sinh lại `sw.js` (về đúng hash đã commit):

```
$ node docs/epics/KM-015/evidence/trial-theme/check-removed.mjs
after removal, stored trial/light → {"theme":"galaxy","mode":"light","bg":"rgb(248, 246, 251)","errors":0}
AC09 after trial removed: ok
```

### `KM-015-AC12` `AC13` `AC32` (Hiện/Che)

```
$ node --test test/reveal.test.js
✔ KM-015 AC12 FR11 starts hidden; the button says its state; toggling keeps the value
✔ KM-015 AC13 FR12 still shown at 14 s, hidden at 15 s
✔ KM-015 AC13 FR12 sending the form hides it before any handler of the form runs
✔ KM-015 AC13 FR12 the page hidden, the window losing focus, the box leaving, the dialog closing, or mask() each hide it
✔ KM-015 FR12 a visible page or another form sent elsewhere does not hide it; once hidden nothing is left listening
ℹ pass 5
$ node --test --test-concurrency=1 --test-timeout=180000 test/e2e/reveal.e2e.js
✔ KM-015 AC12 FR11 setup: each box has its own button, starts hidden, shows exactly what was typed; the meter does not change
✔ KM-015 AC12 FR11 the login screen has the button too
✔ KM-015 AC13 FR12 still shown at 14 s, hidden at 15 s, typed text kept (15024ms)
✔ KM-015 AC13 FR12 the page hidden or the window losing focus hides it
✔ KM-015 AC13 FR12 sending the setup form hides it before the account is made
✔ KM-015 AC12 AC13 FR11 FR12 the register dialog: button there; closing the dialog hides it
✔ KM-015 AC13 FR12 unlock: a wrong password then the right one, each send hides it; locking hides it
✔ KM-015 AC32 NFR08 the marker shown and typed is nowhere in console, errors, URLs or stored data
ℹ pass 8
```

Lần chạy đầu AC32 **đỏ**: Chrome ghi giá trị ô đang hiện (`type=text`) vào tệp phiên trên đĩa:

```
AssertionError [ERR_ASSERTION]: the Chrome profile on disk
  actual: [ 'MARK-REVEAL-5521 in …/keymesh-e2e-O51FCw/Default/Sessions/Session_13441301286272301' ],
```

Sửa: ô đặt `autocomplete=off` khi đang hiện, trả lại giá trị cũ khi che (`reveal.js`); sau đó AC32 xanh như trên. Ghi ở `docs/04-security.md`.

### `KM-015-AC17` `AC18` `AC19` `AC20` `AC21` (bộ lọc Môi trường, tìm trong bộ lọc)

```
$ node --test test/vault-query.test.js
✔ KM-015 AC17 FR15 Môi trường: same name across projects is one entry, in project then env order; deleted ones do not count
✔ KM-015 AC18 FR15 a vault without envs has no Môi trường entry
✔ KM-015 AC19 AC20 FR16 search narrows within every filter; matching rules stay those of KM-003 FR44
ℹ pass 15
$ node --test --test-concurrency=1 --test-timeout=180000 test/e2e/filters.e2e.js
✔ KM-015 AC17 FR15 Môi trường: prod, uat, dev in that order; prod once; the item shows once
✔ KM-015 AC18 FR15 copy from the prod filter still warns about prod
✔ KM-015 AC19 FR16 search narrows within each filter; the filter stays marked; the heading names both
✔ KM-015 AC20 FR16 inside a filter, accents and case are folded; secrets are not searched
✔ KM-015 AC21 FR17 nothing found in Alpha: the message names the words and Alpha; one button searches the whole vault
✔ KM-015 AC17 AC19 FR15 FR16 phone: Môi trường on the home screen; env tabs stay while searching; home search covers the vault
ℹ pass 6
```

### `KM-015-AC24` `AC26` `AC31`

`theme-contrast.test.js` (AC24, AC26, kể cả bề mặt đục khi không làm mờ), `projects.e2e.js` "KM-003 AC15 KM-015 AC24" (`env-red` là `rgb(147, 29, 56)` ở Sáng, `rgb(255, 173, 190)` ở Tối), `ui-static.test.js` "KM-015 AC31" (CSP chỉ khác KM-004 ở `font-src 'self'`), và mỗi tệp e2e mới kiểm 0 vi phạm CSP, 0 request ngoài origin ở `after`. Tất cả xanh trong lần chạy năm lệnh ở `KM-015-AC34`. `dependencies` vẫn rỗng.

### `KM-015-AC28` (hiệu năng trên máy dev, Chrome headless)

```
$ node --test --test-concurrency=1 --test-reporter=tap test/e2e/perf.e2e.js
# unlock 269 KB: median 79.3 ms, runs 86, 97, 79, 78, 79
# save in a 1343 KB vault: median 67.5 ms, runs 72, 68, 67, 64, 68
# Môi trường filter 500 items: median 9.7 ms, runs 10, 9, 13, 10, 8
# filter 500 items: median 12.9 ms, runs 13, 9, 13, 15, 11
# search 500 items: median 11.8 ms, runs 12, 11, 18, 15, 11
```

Đổi chế độ: trung vị 28 ms (`theme.e2e.js` ở trên); đổi chủ đề sang chủ đề thử: 26 ms (AC10).

### `KM-015-AC29` (giả lập Android)

Cấu hình: AVD `Xperia_1V_API_35` (Android 15, Chrome 124.0.6367.219), 360×736 CSS px, DPR 3, `-gpu host` (Apple M2). Mỗi cấu hình 5 lượt: cuộn danh sách 200 item xuống/lên bằng `Input.synthesizeScrollGesture`, rồi trang chủ → danh sách → chi tiết → quay lại → quay lại; khoảng cách `requestAnimationFrame` (ms).

**Lần đo 1 (bước 3):**

```
$ node docs/epics/KM-015/evidence/android-perf.mjs --port=8789 --root=<worktree master>/src/public
ALL both {"frames":1808,"median":16.7,"p90":16.8,"p95":33.3,"max":50,"over17pct":6.8,"over34pct":0.1}
$ node docs/epics/KM-015/evidence/android-perf.mjs
ALL both {"frames":1777,"median":16.7,"p90":33.2,"p95":33.3,"max":66.6,"over17pct":10.4,"over34pct":0.7}
$ node docs/epics/KM-015/evidence/android-perf.mjs --variant=no-blur
ALL both {"frames":1874,"median":16.7,"p90":16.7,"p95":16.8,"max":66.7,"over17pct":5,"over34pct":0.3}
$ node docs/epics/KM-015/evidence/android-perf.mjs --still
ALL both {"frames":1885,"median":16.7,"p90":16.7,"p95":16.8,"max":83.3,"over17pct":2.5,"over34pct":0.2}
```

Với GPU phần mềm (cấu hình mặc định của AVD này, SwiftShader) chính giao diện cũ đã có p95 449,9 ms, nên số đó không dùng để quyết.

**Quyết định của originator (2026-12-09, theo Concern 1):** giữ bản đầy đủ. p95 33,3 ms bằng đúng 2 chu kỳ vsync và bằng giao diện cũ; chênh 0,3 ms so với ngưỡng 33 ms là do lượng tử đo.

**Lần đo 2 (bước 10, sau khi khởi động lại giả lập; trên máy có thêm một VM khác dùng ~1,6 nhân):** master và nhánh chạy xen kẽ, cùng điều kiện (mỗi dòng là `ALL both` của một lần chạy `android-perf.mjs`):

```
master 1                ALL both {"frames":1207,"median":16.7,"p90":50,"p95":83.3,"max":3333.3,"over17pct":27.9,"over34pct":13}
nhánh 1                 ALL both {"frames":643,"median":50,"p90":100.1,"p95":150,"max":633.4,"over17pct":85.4,"over34pct":54.6}
master 2                ALL both {"frames":1926,"median":16.7,"p90":16.7,"p95":16.8,"max":200,"over17pct":0.8,"over34pct":0.3}
nhánh 2                 ALL both {"frames":698,"median":49.9,"p90":83.4,"p95":133.3,"max":533.3,"over17pct":85.5,"over34pct":51.7}
bước 3 (4fbbf16)        ALL both {"frames":616,"median":49.9,"p90":133.4,"p95":183.3,"max":633.3,"over17pct":87,"over34pct":51.5}
bước 4 (a0b1249)        ALL both {"frames":733,"median":33.4,"p90":83.3,"p95":133.3,"max":933.3,"over17pct":85,"over34pct":49.5}
nhánh --variant=no-blur ALL both {"frames":1491,"median":16.7,"p90":33.4,"p95":50,"max":433.3,"over17pct":18.8,"over34pct":8}
nhánh --still           ALL both {"frames":1233,"median":16.7,"p90":50,"p95":66.7,"max":399.9,"over17pct":31.3,"over34pct":15.1}
app đã cài (--installed, standalone true, WebappActivity)
                        ALL both {"frames":522,"median":50,"p90":183.3,"p95":249.9,"max":716.7,"over17pct":88.9,"over34pct":58.6}
```

Commit của bước 3 cũng chậm như nhánh hiện tại, nên chênh không do bước 4–8 mà do môi trường đo đổi. Trong môi trường này bản đầy đủ **không đạt** AC29 (trung vị 33–50 ms, p95 117–250 ms), trong khi master đạt. **Originator quyết (2026-12-09, lần 2): giữ bản đầy đủ, ghi khoảng trống;** verify đo lại AC29 trên máy yên hoặc điện thoại thật trước khi phát hành (§7).

### `KM-015-AC30` (cỡ app shell, thời gian cài)

```
$ node docs/epics/KM-015/evidence/shell-size.mjs
master: 50 files, 364.8 KB
HEAD:   56 files, 741.9 KB
font: 348.3 KB (limit 400 KB)
rest of the growth: 28.8 KB (limit 100 KB)
new files: fonts/InterVariable.woff2 344.0 KB, fonts/OFL.txt 4.3 KB, js/appearance-boot.js 3.3 KB, js/appearance.js 0.9 KB, js/ui/reveal.js 3.3 KB, themes/galaxy.css 9.9 KB
$ node docs/epics/KM-015/evidence/install-time.mjs
this branch: install ms 896, 912, 937, median 912
$ node docs/epics/KM-015/evidence/install-time.mjs <worktree master>/src/public
…/master-wt/src/public: install ms 688, 710, 720, median 710
```

Thời gian cài lần đầu: từ lúc mở trang tới khi Service Worker giữ đủ shell, Chrome headless, profile mới, mạng giới hạn ~4G bằng CDP (giới hạn áp cho trang; request của Service Worker có thể không bị giới hạn). Thêm ~200 ms.

### `KM-015-AC33`

Chrome desktop: mọi e2e. Giả lập Android: tab và app đã cài chạy luồng chính (`android-perf.mjs` tạo tài khoản, mở danh sách 200 item, chi tiết, quay lại). Tắt làm mờ: biến thể `no-blur` trên giả lập; `theme-contrast.test.js` tính cả bề mặt đục. Giả lập iOS và Safari desktop: **chưa chạy** (§7).

### `KM-015-AC34` (năm lệnh NFR10, trên commit cuối)

```
$ npm test
ℹ tests 314
ℹ pass 304
ℹ fail 0
ℹ skipped 10
$ npm run test:browser
tests 298  pass 298  fail 0  (22863 ms)
$ npm run test:e2e
ℹ tests 113
ℹ pass 113
ℹ fail 0
$ npm run test:server
ℹ tests 72
ℹ pass 72
ℹ fail 0
$ npm run test:sync
ℹ tests 53
ℹ pass 52
ℹ fail 0
ℹ skipped 1
ℹ duration_ms 1004665.977708
```

Test bị bỏ qua là `KM-006 AC39` (mười phút thời gian thật), chỉ chạy khi `KEYMESH_LONG=1`, như trước epic này. `npm test` (304/304, bỏ qua 10) và `test:e2e` (113/113) chạy lại sau khi sửa `driver.mjs`, cùng kết quả.

```
```

Test cũ đã đổi, kèm lý do:

| Test | Đổi gì | Vì sao |
|---|---|---|
| `sweep.e2e.js` KM-003 AC42 | Kiểm `data-theme`, `data-mode` theo hệ điều hành và màu nền token Ngân hà (`rgb(3, 3, 8)` / `rgb(248, 246, 251)`) thay cho `rgb(18, 20, 23)` cố định | FR05 thay FR45; màu là token chủ đề |
| `ui-static.test.js` KM-003 AC51 (tương phản) | Bỏ; chuyển sang `theme-contrast.test.js` | NFR01: đo chữ trên kính đặt trên mọi điểm cảnh nền, không chỉ đọc hex trong khối `prefers-color-scheme` |
| `ui-static.test.js` test CSP | Chuỗi CSP chỉ khác KM-004 ở `font-src 'self'` (KM-015 AC31) | Font tự host |
| `ui-static.test.js` số script | Đúng hai: `js/appearance-boot.js` trong `<head>` và module `js/ui/shell.js` | FR07 cần chạy trước khung hình đầu |
| `ui-static.test.js` `url(` trong CSS | Cho phép `"fonts/*.woff2"` | Font tự host cùng origin |
| `items.e2e.js` AC17, AC18 | Chờ form đóng sau Lưu trước khi kiểm tiếp | Kính làm khung hình headless ~33 ms, lộ race có sẵn |
| `projects.e2e.js` AC15 | Màu `env-red` là token chủ đề hai chế độ; `navOrder` bỏ nhóm Môi trường | FR20; FR15 thêm nhóm dưới cây project |
| `sweep.e2e.js` AC51 | Từ ô master password đầu sang ô nhập lại bằng `tabTo` | FR11: nút Hiện nằm giữa trong thứ tự Tab |
| `pwa.e2e.js` KM-004 AC05 | Thêm kiểm chế độ Sáng còn sau cập nhật | FR06 |
| `perf.e2e.js` AC50 | Thêm đo bộ lọc Môi trường | NFR04 |
| `testkit/e2e/driver.mjs` `click`/`key` | Chờ một khung hình (`frame()`) | Khung hình headless chậm hơn dưới kính |
| `testkit/e2e/driver.mjs` `colorScheme`/`reducedMotion` | Gửi mọi media feature đã đặt trong một lần (`emulateMedia`) | CDP thay cả danh sách, nên gọi một hàm làm mất cái kia |
| `testkit/sync-devices.mjs` | Mỗi thiết bị của test đồng bộ mở với giảm chuyển động | Lần chạy `test:sync` đầu: `account.sync.js` đỏ 6/12, `Timed out waiting for: document.readyState === 'complete'` ở thiết bị thứ 6 trở đi; mỗi tệp mở hàng chục hồ sơ Chrome, mỗi trang vẽ cảnh nền chuyển động dưới kính bằng GPU phần mềm. Sau khi sửa: 12/12. `banner.sync.js` bật lại chuyển động ở chỗ kiểm animation |

Không test nào khoá quy tắc "chọn bộ lọc thì xoá chữ tìm" (`rg "setFilter|state.query" test/` rỗng), nên không có test cũ phải đổi cho FR16.

### `KM-015-AC35`

Diff `docs/` ở bước 10: `07-features.md` (F-VIEW-01, F-VIEW-02, F-SYNC-02, F-PWA-05, § "Thiết kế giao diện", bảng "Thông báo và trạng thái" thêm bảng dải và chuyển dòng "Có xung đột" vào bảng), `04-security.md` (CSP `font-src`, dòng "Hiện master password", dòng "Lựa chọn giao diện"), spec KM-003 (FR45, AC42 bị thay; AC51 đo theo NFR01). Verifier đọc lại.

## 5. Deviations from the plan

- Bước 2 và 3 nằm chung commit `4fbbf16`: các sửa CSS của hai bước chồng lên cùng dòng trong `styles.css`.
- `app.js` không cần mã "che khi khoá" (bước 6): `lock()` chạy các disposer đóng mọi hộp thoại và vẽ lại màn gate, nên ô đang hiện rời trang và `reveal.js` che nó (MutationObserver, sự kiện `close`). `reveal.e2e.js` kiểm khoá do hết giờ khi hộp thoại đăng ký đang mở.
- AC32 dùng tệp mới `test/e2e/reveal.e2e.js` thay vì mở rộng AC46 trong `sweep.e2e.js`; dò console, lỗi, URL, IndexedDB, `localStorage`, `sessionStorage` và cả thư mục profile Chrome (gồm Cache Storage trên đĩa).
- Thêm `autocomplete=off` khi đang hiện master password (không có trong plan): AC32 bắt được rò rỉ vào tệp phiên của Chrome.
- Mục Môi trường đọc tên `Môi trường <tên>, N item` để khác env cùng tên trong cây project (hai nút cùng tên là lỗi trợ năng); chữ hiện vẫn là tên env.
- Dải đồng bộ dùng `:has()` để chỉ thêm hàng lưới khi có dải.
- `manifest.webmanifest` sửa ở bước 10 thay vì bước 5 (sót ở bước 5).
- Test đồng bộ chạy với giảm chuyển động (`testkit/sync-devices.mjs`), không có trong plan: xem bảng test đã đổi ở §4 `KM-015-AC34`.
- `android-perf.mjs` thêm thử lại bước tạo tài khoản: trên giả lập chậm màn đầu có thể vẽ lại sau khi đã điền.

## 6. Discovered work

| Item | Where it went |
|---|---|
| Icon app (`testkit/gen-icons.mjs`, nền `#2563d4`) vẫn theo màu cũ | Ngoài plan (plan chỉ đổi màu manifest); ghi ở đây cho originator quyết |
| `status.sync.js` AC44 hết giờ một lần khi chạy cả tệp (110 s), chạy riêng 12,5 s, chạy lại cả tệp xanh; master cũng xanh | Không sửa; nghi do nhiều hồ sơ Chrome cùng mở trong tệp (`banner.sync.js` đã đóng thiết bị sau mỗi test) |
| Dải biến mất làm bố cục dịch lên; một cú bấm đúng lúc có thể rơi vào nút bên dưới (thấy khi viết `banner.sync.js`) | Ghi cho verify xem; không đổi hành vi đã duyệt |

## 7. Known gaps

- **AC29 / NFR05 không ổn định:** lần đo 1 đạt (bằng giao diện cũ), lần đo 2 trong môi trường bận thì bản đầy đủ chậm gấp 2–3 lần giao diện cũ, cả trong tab lẫn app đã cài. Originator giữ bản đầy đủ; cần đo lại trên máy yên hoặc điện thoại thật. Nếu không đạt, hai phương án đã đo: tắt làm mờ hoặc dừng cảnh nền trên máy cảm ứng.
- **iOS chưa đo:** máy này không có Xcode (`xcrun simctl` không có), nên giả lập iOS và Safari desktop chưa chạy (AC01, AC29 phần iOS, AC33).
- Khung hình Chrome headless (GPU phần mềm) chậm hơn dưới kính (~33 ms một khung); đã làm lộ vài race trong test cũ, đã sửa (§4 AC34).
- Master password đang hiện có thể nằm trong ảnh màn đa nhiệm tối đa 15 giây (`docs/04-security.md`, chuyển cho KM-012).
- Thời gian cài lần đầu đo trên Chrome headless với giới hạn mạng của CDP; chưa đo trên giả lập.

---

Status: done
