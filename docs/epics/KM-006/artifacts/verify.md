# Verification Report — Đồng bộ đa thiết bị

**Epic ID:** `KM-006`
**Verifier:** Verifier (independent)
**Status:** Draft
**Created:** `2026-11-08`
**Verified against:** `spec.md`, `plan.md`

---

## 1. Verdict

Verdict: fail

Mọi thứ máy chạy được đều xanh (52 trong 53 AC có bằng chứng chạy lại tại chỗ). Một AC còn `untested`: `KM-006-AC51`. Sau vòng đầu, verifier đã chạy thêm cặp **laptop + giả lập Android** (cả tab Chrome lẫn app đã cài) trên `dev:server` thật: toàn bộ bước 1–7, các mục kèm theo và mọi trạng thái của 07 đều có bằng chứng (§2.1, không phát hiện lỗi sản phẩm). Cặp **laptop + giả lập iOS** thì không làm được: Simulator không nhận chạm khi macOS chưa cấp quyền Accessibility, nên chỉ chụp được màn hình app tải được qua cổng. Theo FR41, mục không làm được quay lại originator và bằng chứng Android cũng cần originator xác nhận, nên AC51 vẫn `untested`. `untested` chặn như `fail`, nên kết luận chung là fail. Ngoài ra có một phát hiện về dữ liệu còn sót trên đĩa sau khi xoá (Finding 2) cần originator quyết.

## 2. Acceptance criteria

Cách làm: lập danh sách từ `spec.md` §6 và `plan.md` §5 trước, chạy lại các lệnh, đọc `implement.md` sau cùng. Tên test lấy từ output của lần chạy này. Các lệnh đầy đủ ở §4.

| Id | Criterion | Verdict | Evidence |
|---|---|---|---|
| `KM-006-AC01` | Thiết bị trống, offline: tạo tài khoản, item, khoá, mở; 0 request API | pass | sync `✔ AC01 … an empty device offline … no API request at all` |
| `KM-006-AC02` | Độ mạnh `abc`/12/14/14-hai-ký-tự = Yếu/Khá/Mạnh/Yếu, không chặn, form đăng ký cảnh báo | pass | sync `✔ AC02 …`; Node `password-strength.test.js` nằm trong `npm test` (pass) |
| `KM-006-AC03` | Đăng ký: server khớp từng byte, version 1, mở bằng mật khẩu cũ | pass | sync `✔ AC03 register: server copy byte for byte, version 1 …` |
| `KM-006-AC04` | Username sai quy tắc hoặc mật khẩu sai: lỗi, 0 request | pass | sync `✔ AC04 …`; Node `auth.test.js` |
| `KM-006-AC05` | Mất kết nối, token sai, trùng tên, trùng id vault, 500: mỗi lỗi một thông báo, máy không đổi | pass | sync `✔ AC05 offline, wrong token, taken name, taken vault id, 500 …` |
| `KM-006-AC06` | Đăng ký đã ghi nhưng cắt phản hồi: đăng nhập là cùng tài khoản, thay đổi lên server, không đánh dấu | pass | sync `✔ AC06 … registered but the answer was cut …` |
| `KM-006-AC07` | Thiết bị trống đăng nhập, offline mở được, `deviceId` khác | pass | sync `✔ AC07 …` |
| `KM-006-AC08` | Mất kết nối lúc tải/ghi: vẫn là máy trống, đăng nhập lại được | pass | sync `✔ AC08 …`; Node `auth.test.js` (store giả) |
| `KM-006-AC09` | Sai tên và sai mật khẩu cùng một câu; 429 có số phút khớp `Retry-After` | pass | sync `✔ AC09 …` |
| `KM-006-AC10` | `iter` 599 999 và 6 000 001 bị từ chối, không gửi khoá | pass | sync `✔ AC10 … no login request` |
| `KM-006-AC11` | Tài khoản khác, chọn Huỷ: A nguyên, phiên mới bị huỷ | pass | sync `✔ AC11 AC13 … cancel keeps A whole and ends the new session` |
| `KM-006-AC12` | Thay thế cần từ xác nhận; xong thì không còn dữ liệu A; A sạch thì một bước | pass | sync `✔ AC12 … replace needs the word …` |
| `KM-006-AC13` | Từ màn khoá đăng nhập B: có câu hỏi; B sai thì không hỏi | pass | cùng test với AC11 (`✔ AC11 AC13 … another account from the lock screen: a wrong try asks nothing`) |
| `KM-006-AC14` | Đăng xuất giữ dữ liệu: token bị từ chối, khoá, mở offline, 0 request, máy kia chạy tiếp | pass | sync `✔ AC14 …` |
| `KM-006-AC15` | Offline đăng xuất giữ dữ liệu, sửa, đăng nhập lại: mọi thay đổi tới máy kia | pass | sync `✔ AC15 …` |
| `KM-006-AC16` | Đăng xuất xoá offline: cảnh báo đúng N; Huỷ/giữ không mất gì; thiếu từ thì không xoá | pass | sync `✔ AC16 …` |
| `KM-006-AC17` | Online: đẩy trước, không cảnh báo; server từ chối thì cảnh báo | pass | sync `✔ AC17 …` |
| `KM-006-AC18` | Xoá dữ liệu: về màn trống, quét NFR04 sạch, nhắc passkey, máy kia chạy tiếp | pass | sync `✔ AC18 …`. Giới hạn: xem Finding 2 (tệp LevelDB), test in `AC18 profile files still holding a wiped value: 5` |
| `KM-006-AC19` | Bản ghi passkey không có trong request nào | pass | sync `✔ AC19 …` |
| `KM-006-AC20` | Tab khác ở màn khoá lúc xoá: xoá xong, tab kia về màn trống | pass | sync `✔ AC20 …` |
| `KM-006-AC21` | Tiêu chí 1: item hiện ở hai env trong ≤ 60 s | pass | sync `✔ AC21 … criterion 1 … ≤ 60 s, in both envs` |
| `KM-006-AC22` | B khoá/nền: 0 request; mở lại ≤ 10 s | pass | sync `✔ AC22 …` |
| `KM-006-AC23` | Tiêu chí 2: B offline đổi mật khẩu, tự đẩy, A nhận, lịch sử có bản cũ | pass | sync `✔ AC23 …` |
| `KM-006-AC24` | Tiêu chí 3: cùng field, cùng nội dung, badge và tô đúng field, lịch sử có bản thua | pass | sync `✔ AC24 FR35 FR36 FR38 …` (conflict) và `✔ AC24 NFR06 … ≤ 2 pushes` (flow) |
| `KM-006-AC25` | Hai field khác nhau: giữ cả hai, không badge | pass | sync `✔ AC25 …` |
| `KM-006-AC26` | Hai env khác nhau: đủ bốn env, không badge | pass | sync `✔ AC26 …` |
| `KM-006-AC27` | Lưu trong lúc đẩy: vẫn chờ, đẩy ở lượt sau | pass | sync `✔ AC27 …`; Node `sync-engine` `✔ AC27 …` |
| `KM-006-AC28` | Bản nháp: field không đụng giữ giá trị nhận, field đã đổi giữ giá trị người dùng, không đánh dấu | pass | sync `✔ AC28 AC29 …`; Node `vault-ops` |
| `KM-006-AC29` | Cùng field: giá trị người dùng thắng, giá trị nhận vào lịch sử | pass | cùng test AC28/AC29 |
| `KM-006-AC30` | Server đã ghi, mất phản hồi, tải lại: khớp, không đánh dấu, không `PUT` thừa | pass | sync `✔ AC30 …` |
| `KM-006-AC31` | Backoff 2/5/15/60/60 ±20%; hồi phục ≤ 65 s; `online` ≤ 5 s | pass | sync `✔ AC31 …`; Node `sync-engine` `✔ AC31 …` |
| `KM-006-AC32` | Phiên mất: vẫn sửa được, chấm đỏ, 0 request, đăng nhập bằng mật khẩu, thay đổi lên | pass | sync `✔ AC32 …` |
| `KM-006-AC33` | 403/400/404/413: đúng nguyên nhân, ≥ 60 s, dữ liệu giữ | pass | sync `✔ AC33 …`; Node `sync-engine` `✔ AC33 …` |
| `KM-006-AC34` | Blob hỏng: máy không đổi, 0 `PUT`, có lỗi, hết khi ghi lại bản hợp lệ | pass | sync `✔ AC34 …` |
| `KM-006-AC35` | Hai vault, một hỏng: vault kia vẫn chạy, vault hiện không đổi | pass | sync `✔ AC35 AC36 …` |
| `KM-006-AC36` | Vault id nhỏ hơn không đổi vault hiện; máy mới mở vault `createdAt` nhỏ nhất | pass | cùng test AC35/AC36 |
| `KM-006-AC37` | Vault không còn trên server: không xoá, lỗi riêng | pass | sync `✔ AC37 …` |
| `KM-006-AC38` | 3 lần hỏi: 304, 0 blob; máy khác ghi: đúng 1 lần tải | pass | sync `✔ AC38 …` |
| `KM-006-AC39` | 10 phút không đổi: 0 ghi, không ping-pong, ~1 request/50 s | pass | Node `✔ AC39 … ten quiet minutes on two devices`. Chạy thật: `KEYMESH_LONG=1 … cadence.sync.js` → `KM-006 AC39 10 min: PUT 0, lists per device 12 / 11, version 1 -> 1`, `✔ … (606775ms)` |
| `KM-006-AC40` | Tự khoá đúng giờ khi đồng bộ; khoá giữa `PUT` không hỏng dữ liệu | pass | sync `✔ AC40 …` |
| `KM-006-AC41` | Từng trạng thái FR31: màu, chữ, thứ tự, `role=status`, desktop và mobile | pass | sync `✔ AC41 … a status region; dot on a phone` |
| `KM-006-AC42` | "Offline – 2 thay đổi chờ"; về bản chung thì bớt đếm | pass | sync `✔ AC42 …`; Node `vault-diff` |
| `KM-006-AC43` | Chi tiết theo vault, không dữ liệu item, "Đồng bộ ngay" hai lần = một lượt ≤ 1 s, offline báo ngay | pass | sync `✔ AC43 …` |
| `KM-006-AC44` | ≥ 1 000 000 B có cảnh báo, vẫn đồng bộ; dưới ngưỡng không | pass | sync `✔ AC44 …` |
| `KM-006-AC45` | Bốn loại `conflict`: badge, đếm, chỉ phần đó được tô, ký hiệu ngoài màu, secret che, câu `deleted-elsewhere` | pass | sync `✔ AC45 …` |
| `KM-006-AC46` | "Đã xử lý": mất ở cả hai, nội dung và lịch sử không đổi; sửa không bấm thì còn | pass | sync `✔ AC46 …`; Node `model` |
| `KM-006-AC47` | Quét NFR01–03 sau luồng 3.1 kèm xung đột: 0 trùng | pass | sync `✔ AC47 NFR01 NFR02 NFR03 …` |
| `KM-006-AC48` | 100 lần lưu xen kẽ: không mất, hai máy giống nhau | pass | sync `✔ AC48 …` |
| `KM-006-AC49` | Vault 200 KB: lượt gộp ≤ 2 s, không long task > 300 ms, đăng nhập máy trống ≤ 10 s; số đo giả lập vào `implement.md` | pass (phần máy dev) | sync `✔ AC49 …` (có ngưỡng trong test). Số đo trên giả lập chưa có: thuộc AC51 |
| `KM-006-AC50` | Năm lệnh xanh; không đổi `functions/`, `migrations/`, `merge.js`, vector; `dependencies` rỗng; không request ra Cloudflare | pass | Xem §4. `git diff --stat master -- src/functions src/migrations src/public/js/core/merge.js testkit/vectors.js` rỗng; `dependencies` = `{}`; `package.json` diff chỉ thêm script `test:sync`; `testkit/sync-devices.mjs:43` ném lỗi `requests outside 127.0.0.1`, test xanh |
| `KM-006-AC51` | Originator kiểm tay trên laptop + Android và laptop + iOS: mục 3.1 bước 1–7 và các mục kèm theo | **untested** | Cặp Android: có bằng chứng chạy (§2.1), chờ originator xác nhận. Cặp iOS: không làm được (Simulator không nhận chạm khi chưa có Accessibility), chỉ có ảnh app tải được qua cổng: `evidence/ac51-verify/screens/ios-safari-via-gate.png`. Bảng ở `implement.md` §4 AC51 vẫn để trống ("Chờ originator"); theo FR41 mục không làm được quay lại originator |
| `KM-006-AC52` | `KM-006.md`, `KM-014.md`, `KM-008.md`, `KM-009.md`, 03–09, KM-003 khớp FR42–FR45 | pass | Đọc lại từng tệp: `KM-006.md` ghi "không deploy" và chuyển `KM-014`; `KM-014.md` có đủ mọi mục intent §6 (header, AC25, binding, 3 biến, gói Free, dòng D1, trùng khoá, ETag yếu, điện thoại, tốc độ gộp, KM-009) và "phải xong trước khi đưa secret thật"; `08-roadmap.md:15` ghi "đạt trên giả lập và server cục bộ"; `04-security.md` thêm `KM-014` và giới hạn đăng xuất offline; `05:62`, `06:97` nhịp 50 giây; `06:228` xử lý `401`; `09:105` `clearItemConflict`; `03` §3 dòng 289–299; `KM-003.md` ghi FR47/AC44 đổi. `rg "pages.dev\|deploy"` trong `KM-006.md` chỉ còn câu "không deploy" |
| `KM-006-AC53` | Không cờ test, không `innerHTML` với dữ liệu người dùng, không thêm phụ thuộc, phân lớp đúng | pass (phần máy) | `rg "innerHTML\|insertAdjacentHTML\|outerHTML\|eval\(\|new Function\|document.write\|console\." src/public/js src/public/sw.js` → rỗng; `rg "__test\|isTest\|KEYMESH_\|testMode\|window\.__"` → rỗng; `sync.js` chỉ import `session.js`; `core/` không import ra ngoài `core/`; `ui-static.test.js` xanh trong `npm test`. Phần "reviewer đọc mã" thuộc bước review |

### 2.1 AC51: bằng chứng verifier chạy trên giả lập Android

Đây là bằng chứng, không phải xác nhận của originator (FR41). Môi trường: `npm run dev:server` ở 8788; laptop là Chrome headless; Android là AVD `Xperia_1V_API_35` (Android 15), Chrome 124, tới server qua `adb reverse tcp:8788 tcp:8790` và `device-gate.mjs` (cắt riêng Android bằng cách dừng cổng). Chỉ dùng dữ liệu thử (NFR15). Script, log và ảnh ở `docs/epics/KM-006/evidence/ac51-verify/` (`scripts/`, `run1.log`…`run4.log`, `screens/`).

Giới hạn của cách kiểm: thao tác trên Android đi qua CDP (`adb forward`: sự kiện chuột và `insertText` trong Chrome thật trên giả lập), không phải ngón tay chạm; `adb` chỉ dùng để chạm vào hộp thoại của Chrome, phím HOME và cài app. Hồ sơ Chrome của Android không đọc được (không root), nên NFR02 trên Android và `console` của Android (NFR03) không được dò.

| Mục AC51 | Kết quả | Bằng chứng (log) |
|---|---|---|
| Bước 1: đăng ký tài khoản đang có, giữ dữ liệu | pass | `run1.log` S1: "Đã đồng bộ · vừa xong"; khoá rồi mở lại bằng mật khẩu cũ vẫn thấy `Existing One` |
| Bước 2: đăng nhập thiết bị trống, thấy đủ dữ liệu; offline thì khoá, mở khoá, xem, sửa | pass | S2, S2b: dữ liệu về đủ; tắt mạng, khoá, mở khoá bằng mật khẩu, sửa được, "Offline – 1 thay đổi chờ" → "Đã đồng bộ · vừa xong" |
| Bước 3, tiêu chí 1: Partner X ở uat + staging hiện ≤ 60 s | pass | S3: 47,8 s, cả hai env có trong chi tiết, không thao tác gì ở Android |
| Bước 4, tiêu chí 2: đổi mật khẩu khi offline, bật mạng | pass | S4: "Offline – 1 thay đổi chờ" → "Đã đồng bộ"; laptop thấy `pw-new-and`, lịch sử có `pw-base` |
| Bước 5, tiêu chí 3 và hai ý con | pass | S5a, S5b, S5c, T2. Cùng field Password: badge ⚠ ở cả hai máy, chỉ field `Password`, cùng một giá trị ở hai máy. Password + Ghi chú: giữ cả hai, không badge. Gán thêm env khác nhau: item ở cả bốn env. Lần đầu S5a báo hỏng vì script của tôi chỉ bật hiện một bản trong lịch sử; làm lại ở T2 (bật hiện mọi bản): lịch sử Android có cả `pw-from-A` và `pw-from-B` |
| Bước 6: "Đã xử lý" | pass | S6: bấm ở Android, đánh dấu mất ở cả laptop và Android |
| Bước 7: đăng xuất giữ dữ liệu, rồi xoá dữ liệu | pass | S7a: "Đã đăng xuất", 0 request `/api`, dữ liệu còn, mở khoá offline được, laptop vẫn đồng bộ. S7b: về màn trống; IndexedDB `keymesh/meta=0`, `keymesh/vaults=0`, `localStorage` và `sessionStorage` rỗng; tên tài khoản không còn trên màn hình; laptop vẫn sửa được. Phần tệp LevelDB trên đĩa không kiểm được trên Android (Finding 2 áp dụng cho Chrome laptop) |
| Giữ dữ liệu đang có | pass | S1, như bước 1 |
| Thiết bị mới offline | pass | S2b và T8 (`run2.log`): đăng nhập khi mất server báo "Không kết nối được tới server. Kiểm tra mạng rồi thử lại; dữ liệu trên máy không đổi."; bật lại thì đăng nhập được |
| Không mất âm thầm (a): đăng nhập trên máy có tài khoản cục bộ khác | pass | T1 (`run3.log`): hộp thoại "Máy này đang có tài khoản khác", nêu dữ liệu chưa lên server; nút "Thay thế" bị khoá tới khi gõ XOÁ; "Huỷ" giữ nguyên `Local only B` |
| Không mất âm thầm (b): đăng xuất xoá khi còn thay đổi chưa đẩy lên | pass | T7: cảnh báo "2 thay đổi chưa lên server sẽ mất vĩnh viễn", nút xoá bị khoá, "Huỷ" giữ nguyên 2 item, bật mạng thì đồng bộ hết |
| Tắt server rồi bật lại | pass | T6: server tắt (`fetch` không tới được), Android vẫn tạo và mở item, "Offline – 1 thay đổi chờ"; server bật lại thì "Đã đồng bộ" và item tới laptop |
| Mọi trạng thái của 07 | pass | T5b, S7a, T1, T9: "Chỉ trên máy này", "Đã đồng bộ · vừa xong", "Đang đồng bộ…", "1 thay đổi chờ", "Offline", "Offline – 2 thay đổi chờ", "Lỗi đồng bộ" (chi tiết "Server đang gặp lỗi. Sẽ tự thử lại."), "Cần đăng nhập lại" (xoá `dt_session`; chi tiết + "Đăng nhập lại" chạy được), "Đã đăng xuất", "vault gần giới hạn dung lượng" (vault 1 107 074 byte). "Đồng bộ ngay" từ hộp chi tiết đưa "Lỗi đồng bộ" về "Đã đồng bộ" |
| Nền và foreground thật | pass | T3 (`run4.log`): phím HOME, trang chuyển `hidden` sau 5,9 s; 65 s ở nền không có request `/api`; app tự khoá sau 60 s; mở khoá rồi item mới hiện sau 2,3 s |
| Giới hạn 3 lần chạm tới copy (NFR12) | pass | T4: mở khoá → item ở Gần đây → Copy Password, có thông báo "Đã copy" |
| App đã cài (NFR12, Finding 3 cũ) | pass | P1–P4: cài qua "Install app" của Chrome, chạy trong `WebappActivity`, `display-mode: standalone`, Service Worker điều khiển; item từ laptop tới sau 49,3 s; offline "Offline – 1 thay đổi chờ" rồi đồng bộ; đăng xuất giữ dữ liệu và mở khoá offline được. Giả lập không có Google Play nên đây là lối tắt PWA của Chrome, không phải WebAPK |
| Server không đọc được gì (NFR01) sau chuỗi trên | pass | T10: 2 tệp SQLite + WAL, 14 chuỗi (master password, token đăng ký, plaintext, tên item) × raw, base64, hex = 0 lần trùng |
| NFR09 trên giả lập (chỉ đo) | đo | Đăng nhập máy trống tới lúc thấy dữ liệu: 29,2 s và 34,6 s (hai lần); mở khoá: 11,5 s. Không đo lượt gộp và tác vụ chặn giao diện trên giả lập. Đo để ghi vào `implement.md`, không chấm ngưỡng |
| Cặp laptop + iOS | **untested** | Safari trên iPhone 16 (iOS 18.6) tải được app qua `device-gate.mjs` 8789 (`screens/ios-safari-via-gate.png`: màn "Tạo tài khoản"). Không đi tiếp được vì Simulator không nhận chạm khi chưa cấp Accessibility và runner XCUITest của KM-004 đã mất |

## 3. Promised proofs

> Các proof ở `plan.md` §5 và §6, mỗi cái đã được chạy lại.

| Proof | Executed | Result |
|---|---|---|
| Node: `password-strength`, `auth`, `sync-engine`, `vault-ops`, `vault-diff`, `model` | có (`npm test`; `sync-engine.test.js` chạy riêng: 20/20) | pass |
| sync `account`, `logout`, `flow`, `failure`, `cadence`, `status`, `conflict`, `privacy`, `stress`, `perf` | có (`npm run test:sync`, 47 pass, 1 skip) | pass |
| sync `cadence` với `KEYMESH_LONG=1` (AC39, 10 phút thật) | có | pass (12/11 lần liệt kê, `PUT` 0, version 1 → 1) |
| `git diff --stat master -- src/functions …` rỗng; `dependencies` rỗng; chỉ `127.0.0.1` | có | pass |
| `grepDir` trên hồ sơ Chrome sau xoá (AC18, plan §4) | có, chạy trong `logout` | Đo ra **5 tệp** còn giá trị đã xoá (Finding 2) |
| `rg "pages.dev\|deploy"` trong phạm vi KM-006 (AC52) | có | pass |
| `npm run sw-version` "nếu có tệp mới" | không chạy riêng; `sw.test.js` trong `npm test` xanh | không có bằng chứng thiếu tệp trong danh sách cache |
| Bước 13: originator kiểm tay AC51, kể cả giả lập Android/iOS và số đo NFR09 | một phần: verifier chạy Android (§2.1), iOS không làm được | untested (chờ originator) |
| Giả lập (`dev:server`, `adb reverse`, `device-gate.mjs`) | có: `npm run dev:server`, `adb reverse tcp:8788 tcp:8790`, `device-gate.mjs` 8790 cho Android và 8789 cho iOS | Android pass; iOS chỉ mở được trang |

## 4. Regressions

```
$ npm test
ℹ tests 296   ℹ pass 286   ℹ fail 0   ℹ skipped 10   (12,8 s)
  10 skip đều là test IndexedDB "only in the browser runner" (KM-003, KM-004 và 5 test KM-006 ở store).

$ npm run test:browser
tests 284  pass 284  fail 0  (23372 ms)        # gồm các test store KM-006 bị skip ở Node

$ npm run test:e2e
ℹ tests 89  ℹ pass 89  ℹ fail 0  ℹ skipped 0   (132,9 s)

$ npm run test:server
ℹ tests 72  ℹ pass 72  ℹ fail 0  ℹ skipped 0   (41,3 s)

$ npm run test:sync
ℹ tests 48  ℹ pass 47  ℹ fail 0  ℹ skipped 1   (910,2 s)   # skip = AC39 thật, cần KEYMESH_LONG=1

$ KEYMESH_LONG=1 node --test test/sync/cadence.sync.js
KM-006 AC39 10 min: PUT 0, lists per device 12 / 11, version 1 -> 1
ℹ tests 3  ℹ pass 3  ℹ fail 0  ℹ skipped 0

$ npm run vectors
ok  vaultGzip gunzips to inputs.vault
ok  envelope.ct is AES-GCM over the committed vaultGzip
ok  every other key and the file header match node:crypto byte for byte
$ git status --short testkit src      # rỗng: vector không đổi sau khi chạy
```

Cả sáu lệnh ở NFR13 xanh; không có test cũ nào đỏ.

## 5. Out-of-scope check

Đối chiếu `spec.md` §7 với mã và tài liệu:

- Deploy, Cloudflare thật, điện thoại thật: không có. `wrangler` chạy với `WRANGLER_SEND_METRICS=false`, test ném lỗi nếu có request ngoài `127.0.0.1`.
- Đổi tên, màu, xoá vault, giao diện nhiều vault, gộp và nhận `meta`: không thấy trong `ui/` hay `sync.js`.
- Giao diện thùng rác, đổi mật khẩu, thu hồi phiên, danh sách thiết bị (KM-009), passkey ngoài việc xoá và không gửi: không có.
- Đồng bộ khi khoá hoặc ở nền: không, và có test chứng minh 0 request (AC22, AC40).
- `src/functions/`, `src/migrations/`, `merge.js`, vector: `git diff` rỗng. `core/model.js` có thêm `clearItemConflict`, được FR39 cho phép và ghi ở `09:105`.

Không có hành vi ngoài phạm vi nào được giao.

## 6. Findings

| # | Finding | Severity | Where |
|---|---|---|---|
| 1 | `KM-006-AC51` còn `untested`: cặp Android đã có bằng chứng verifier chạy (§2.1) nhưng chưa được originator xác nhận; cặp iOS không làm được (không có chạm vào Simulator); bảng ở `implement.md` §4 AC51 vẫn trống. Theo FR41 mục này không được tự coi là đạt hay tự bỏ | Blocker (untested) | `implement.md` §4 AC51 |
| 2 | Sau "xoá dữ liệu", 5 tệp trong hồ sơ Chrome vẫn chứa username, `userId`, token, `deviceId`, id vault đã xoá (test in `AC18 profile files still holding a wiped value: 5`; tôi chạy lại thì ra đúng con số). Spec §3.1 bước 7 nói "soi dữ liệu app để lại không đọc được gì của tài khoản" và intent §5 nói tương tự, nhưng FR13/NFR04 chỉ thử qua API trình duyệt nên test xanh. Spec và test lệch nhau ở điểm này. Token đã huỷ trên server khi có mạng; dữ liệu mã hoá thì vẫn còn trên đĩa. `docs/03-data-model.md` đã ghi giới hạn; chưa có quyết định của originator chấp nhận hay đổi cách xoá | Medium, cần originator quyết | `test/sync/logout.sync.js:154`; `docs/03-data-model.md:298`; `implement.md` §7 |
| 3 | App đã cài trên Android nay đã kiểm (P1–P4, §2.1): chạy trong `WebappActivity`, standalone, đồng bộ và mở khoá offline. Còn lại: app đã cài trên iOS (Safari "Thêm vào Màn hình chính") chưa kiểm, cổng Concern 1 trên iOS vẫn chỉ là trang thăm dò; `implement.md` §5 mục 3 nói thẳng là không dừng dù plan bảo dừng khi thiếu phần nào | Low | `implement.md` §5 mục 3 |
| 4 | `plan.md` §1 và §2 gọi module gọi HTTP là `api.js`; mã dùng `remote.js` (đúng `CLAUDE.md`: test KM-004 AC11 cấm tên chứa `api`). Plan không được sửa theo | Low (tài liệu) | `plan.md` §1; `src/public/js/remote.js` |
| 5 | Vòng phản hồi của plan (§6, "Giả lập … chỉ có trên Mac") làm AC51 chỉ kiểm được một phần bằng agent: Android chạy được qua CDP và `adb`, iOS thì không (cần Accessibility hoặc runner XCUITest, hiện không có). Mọi verify bằng agent sẽ trả `untested` cho cặp iOS cho tới khi originator làm hoặc có runner. Gợi ý cho plan: giữ một runner XCUITest trong `testkit/` thay vì trong scratchpad | Info | `plan.md` §1, §6 |
| 6 | Lần chạy thật AC39 của tôi ra 12 / 11 lần liệt kê mỗi thiết bị, `implement.md` ghi 12 / 12. Cả hai nằm trong ±5 s quanh 50 s × 10 phút và không có `PUT`, nên không phải lỗi | Info | `test/sync/cadence.sync.js` |
| 7 | `spec.md` của KM-005 (đã duyệt) vẫn ghi vài việc deploy là "ở KM-006"; `implement.md` §4 AC52 nói không sửa artifact đã duyệt, `KM-006.md` ghi việc chuyển. AC52 không đòi sửa, nên không tính là lỗi | Info | `docs/epics/KM-005/artifacts/spec.md` |
| 8 | Khi kiểm Android, Chrome tự hiện hộp "Save password?" và hộp thông báo che nút bấm; tôi phải gạt đi bằng `adb`. Không phải lỗi của app, nhưng người dùng thật sẽ gặp. Ngoài ra Chrome trên Android chỉ báo `hidden` khoảng 6 giây sau khi về màn hình chính, nên "ở nền không gửi request" chỉ đúng từ lúc `hidden` (đã đo ở T3) | Info | `run4.log` T3 |

## 7. Shortest path to pass

1. Originator xác nhận bằng chứng Android ở §2.1 (hoặc làm lại bằng tay) và điền bảng cặp Android ở `implement.md` §4 AC51, kèm số đo NFR09 trên giả lập (đăng nhập tới lúc thấy dữ liệu 29,2 s và 34,6 s, mở khoá 11,5 s).
2. Cặp iOS: originator kiểm tay trên Simulator theo danh sách ở spec AC51 (mục 3.1 bước 1–7, giữ dữ liệu đang có, thiết bị mới offline, hai trường hợp không mất âm thầm, tắt server rồi bật lại, mọi trạng thái của 07, app đã cài qua "Thêm vào Màn hình chính") rồi điền bảng. Hoặc cấp quyền Accessibility cho ứng dụng chạy Claude Code (hoặc cung cấp runner XCUITest) để verifier chạy tiếp. Mục nào không làm được thì originator quyết (FR41), không tự coi là đạt.
3. Originator quyết Finding 2 và ghi lại quyết định vào `implement.md` §7 hoặc spec: chấp nhận giới hạn LevelDB (sửa câu ở §3.1 bước 7 cho khớp FR13/NFR04), hoặc mở việc đổi cách xoá. Nếu chấp nhận thì AC18 giữ nguyên là pass; nếu không thì phải sửa mã rồi quay lại bước implement.
4. Chạy lại verify sau khi các việc trên xong. Không cần đổi mã nếu chọn chấp nhận Finding 2: các lệnh ở §4 và toàn bộ cặp Android đều xanh.
