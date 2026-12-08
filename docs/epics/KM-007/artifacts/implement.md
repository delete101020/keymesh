# Implementation Summary — KM-007 Mở khoá bằng passkey (WebAuthn PRF)

**Epic ID:** `KM-007`
**Author:** Engineer
**Status:** Draft
**Created:** `2026-12-08`
**Traces to:** `plan.md`

---

## 1. Branch and PR

| | |
|---|---|
| Branch | `feat/KM-007-passkey` |
| PR | Chưa mở: máy chạy bước này không có `gh`. Nhánh đã push; mở tại https://github.com/delete101020/keymesh/compare/master...feat/KM-007-passkey (nội dung đề xuất cho PR ở cuối phiên) |

## 2. Progress

Không chạy theo batch: cả 12 bước của plan làm trong một phiên.

| Batch | Plan steps | Commits | Tests run | State |
|---|---|---|---|---|
| 1 | 1–12 | `076932c`, `faadc88`, `a2e6a68`, `ec96825`, `019419d`, `a7f79b5`, `8339e0d`, `71c6eb8`, `7ddfb7a`, `a619c58` | `npm test`, `npm run test:browser`, `npm run test:e2e`, `npm run vectors`, `npm run test:server`, `npm run test:sync`, kiểm tay trên giả lập iOS | done |

## 3. What was built

| Plan step | Change | Files |
|---|---|---|
| 1 | Baseline trước khi sửa: `npm test` 296 test (286 pass, 10 skip), browser 284/284, e2e 89/89, vectors ok. Không có test đỏ | — |
| 2 | Trang đo passkey và runner XCUITest để điều khiển giả lập iOS (chạm theo nhãn hoặc toạ độ, đọc cây accessibility, Face ID giả lập qua `notifyutil`). Kết quả đo trên iOS 18.6 ở §4 (Concern 1, 10) | `testkit/passkey-probe/*`, `testkit/ios-runner/*`, `docs/epics/KM-007/evidence/probe/*`, `docs/epics/KM-007/pipeline.yaml` |
| 3 | `readPasskey`, `writePasskey`, `deletePasskey` trên khoá `passkey` của store `meta`. Bản trong bộ nhớ có cùng ba hàm, kèm điểm chặn lỗi ghi và xoá | `src/public/js/store.js`, `testkit/memory-store.mjs`, `test/store.test.js` |
| 4 | Adapter WebAuthn. `PasskeyError` dùng bốn mã cố định (`unsupported`, `cancelled`, `aborted`, `failed`) và bỏ thông điệp gốc của nền tảng. `createCredential` gồm: authenticator nền tảng, `residentKey` và `userVerification` bắt buộc, `user.id` ngẫu nhiên 32B, không truyền `rp.id`. `getPrf` chỉ cho đúng credential đã lưu. Đầu ra PRF khác 32B bị coi như không có | `src/public/js/passkey.js`, `testkit/fake-webauthn.js` |
| 5 | Ở `session.js`: `readPasskeyRecord` kiểm hình dạng bản ghi; thêm `passkeyRecord`, `enablePasskey`, `unlockWithPrf` và `disablePasskey`. Bật thì kiểm master password trước khi hiện hộp nào. Bọc bằng đầu ra lúc tạo, nếu nền tảng có trả, không thì bằng đầu ra của `get`. Sau đó luôn mở thử bằng `get`, xoá cả hai đầu ra rồi mới ghi. `accountKey` chỉ nằm trong biến cục bộ, không bao giờ vào `state` | `src/public/js/session.js`, `test/passkey.test.js` (16 test) |
| 6 | Ở `app.js`: `state.passkey` (`on`, `off` hoặc `unavailable`) và `state.lockNotice`. Mỗi lời gọi WebAuthn có `AbortController`, bị huỷ khi khoá hoặc khi mật khẩu thắng. `openOnce` cho mỗi lần chỉ một lượt mở. `unlockWithPasskey` không cho gọi chồng, đọc lại bản ghi và thử tab lock trước khi hỏi. `enablePasskey` ánh xạ lỗi sang câu báo. Driver e2e có `startApp({host})`, authenticator ảo, bộ đếm lời gọi WebAuthn, cùng các núm `hold`, `fail`, `tamper`, `errors` | `src/public/js/app.js`, `testkit/e2e/driver.mjs` |
| 7 | Mục Passkey trong Cài đặt có ba trạng thái: không dùng được; đang bật, kèm nút tắt và câu báo passkey còn trong hệ điều hành; đang tắt, kèm form master password và mọi câu báo khi bật ở `spec.md` §3.2 | `src/public/js/ui/passkey-settings.js`, `src/public/js/ui/settings-dialog.js` |
| 8 | Màn khoá: nút "Mở bằng passkey" chỉ chạy khi chạm. Thêm câu báo `passkey-failed`, `passkey-off`, và thông báo khi lần bật bị khoá ngang | `src/public/js/ui/gate.js` |
| 9 | Chỉ bỏ `passkey` khỏi hai danh sách cấm của `KM-003-FR47`, rồi sinh lại `sw.js` để có `js/passkey.js` và `js/ui/passkey-settings.js` | `test/ui-static.test.js`, `test/e2e/sweep.e2e.js`, `src/public/sw.js` |
| 10 | 25 test e2e trên authenticator ảo có PRF. Thêm 3 test có passkey thật trên server wrangler cục bộ: đồng bộ không gửi bản ghi passkey; xoá dữ liệu gỡ bản ghi; thay tài khoản thì tắt passkey. Thêm origin `localhost` vào `ALLOWED_ORIGINS` của server test | `test/e2e/passkey.e2e.js`, `test/sync/passkey.sync.js`, `testkit/wrangler-server.mjs` |
| 11 | Kiểm tay app thật đã cài lên màn hình chính của giả lập iOS 18.6: AC01, ca huỷ của AC17, AC24, AC25, AC26. Ghi lại theo FR26, kèm 17 ảnh | `docs/epics/KM-007/evidence/ios/*` |
| 12 | Khép tài liệu theo FR24 và FR25 | `docs/04-security.md`, `docs/02-architecture.md`, `docs/03-data-model.md`, `docs/07-features.md`, `docs/08-roadmap.md`, `docs/epics/KM-007/KM-007.md`, `docs/epics/KM-006/KM-006.md` |

Không đổi (đúng plan): `core/*`, `docs/09-core-api.md`, `idle.js`, `tab-lock.js`, `_headers`, `testkit/vectors.js`, `docs/epics/KM-009/KM-009.md`.

## 4. Proofs executed

Các lệnh chạy trên máy Mac của bước `implement`, Node 24.22.1, Chrome headless 158. Số liệu cuối cùng lấy từ lần chạy sau commit `a619c58`.

### Bốn lệnh chính (`KM-007-AC39`)

```
$ npm test
ℹ tests 313
ℹ pass 302
ℹ fail 0
ℹ skipped 11
$ npm run test:browser
Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36
tests 301  pass 301  fail 0  (29519 ms)
$ npm run vectors
ok       vaultGzip gunzips to inputs.vault
ok       envelope.ct is AES-GCM over the committed vaultGzip
ok       every other key and the file header match node:crypto byte for byte
$ git diff master --stat -- testkit/vectors.js src/public/_headers
(trống)
$ npm run test:e2e
ℹ tests 114
ℹ pass 114
ℹ fail 0
ℹ skipped 0
```

`npm test` có 11 test bỏ qua, nhiều hơn baseline 1 test. Test thêm là `KM-007 FR08 FR10 the passkey record is read, written and deleted on its own…` trong `test/store.test.js`: nó cần IndexedDB nên chỉ chạy ở runner trình duyệt, và đã chạy xanh trong 301 test của `npm run test:browser`. Mười test bỏ qua còn lại có từ baseline, cùng lý do.

### Server và đồng bộ (chuyển giao KM-006 Concern 6, kiểm hồi quy khi đổi `ALLOWED_ORIGINS`)

```
$ npm run test:server
ℹ tests 72
ℹ pass 72
ℹ fail 0
server exit 0
$ npm run test:sync
✔ KM-007 FR17 KM-006 FR14 a registered account with a passkey: it unlocks, syncs, and the record never leaves in a request
✔ KM-007 Concern 13 KM-006 FR13 wiping the device takes the passkey record with it and says the OS keeps the passkey
✔ KM-007 Concern 13 KM-006 FR09 replacing the account on this device turns the passkey off
ℹ tests 51
ℹ pass 50
ℹ fail 0
ℹ skipped 1          # test 10 phút, chỉ chạy khi KEYMESH_LONG=1
sync exit 0
```

### Trên nền tảng thật: bước 2, trang đo (Concern 1 và 10)

Môi trường: iPhone 16 giả lập, iOS 18.6 (22G86), Xcode 16.4, origin `http://localhost:8790`, ngày 2026-12-08. Nhật ký ở `docs/epics/KM-007/evidence/probe/`.

| Mục đo | Tab Safari | App trên màn hình chính |
|---|---|---|
| Có `PublicKeyCredential` | có | có |
| `isUserVerifyingPlatformAuthenticatorAvailable` | `false`, trong khi `getClientCapabilities` báo `userVerifyingPlatformAuthenticator: true` | như tab |
| `create` có `prf.enabled` | có, và trả luôn đầu ra 32B lúc tạo | có |
| `get` hai lần cùng đầu ra; đầu ra `get` = đầu ra lúc tạo | có, ổn định | có |
| Huỷ bằng X; Face ID sai rồi X | `NotAllowedError` | `NotAllowedError` |
| Dừng server của origin rồi `create` và `get` | đều chạy được | `get` chạy được |
| `get` thứ hai khi lần đầu còn treo | chỉ lần thứ hai kết thúc | — |
| `visibilitychange` khi hộp xác thực đang mở | không có | — |

Android không đo: originator quyết ngày 2026-12-08 "Tạm bỏ Android, làm tiếp". AVD `Xperia_1V_API_35` chạy Chrome 124 và không có Play Store.

### `KM-007-AC01` (tay, iOS)

Thiết bị: iPhone 16 giả lập, iOS 18.6, WebKit 18.6. Chế độ: app đã cài lên màn hình chính ("KeyMesh PK", cài mới nên có kho riêng). Origin `http://localhost:8787/`, phục vụ bằng `npm start` của nhánh này. Điều khiển bằng `testkit/ios-runner`.

```
# bật: Cài đặt → master password → "Bật passkey" → Continue + match (tạo) → Continue + match (kiểm)
StaticText label: 'Passkey đang bật trên thiết bị này.'
# dừng server, giết tiến trình app, mở lại từ màn hình chính
$ curl -s -o /dev/null -w "server: %{http_code}\n" --max-time 2 http://localhost:8787/
server: 000
Button label: 'Mở bằng passkey'
# chạm "Mở bằng passkey" → Continue → notifyutil -p com.apple.BiometricKit_Sim.pearl.match
Button label: 'Ngan hang PK'
```

Kết quả: **đạt**. Ảnh `evidence/ios/ac01-1` … `ac01-6`. "Mạng tắt" ở đây là dừng server của origin, xem §7.

### `KM-007-AC02` (tay, Android)

Không làm. Theo quyết định của originator ngày 2026-12-08, mục này quay lại originator (FR26).

### `KM-007-AC03` … `AC16`, `AC18` … `AC21`, `AC23`, `AC27` … `AC34` (e2e)

`npm run test:e2e` chạy `test/e2e/passkey.e2e.js` trên Chrome headless, origin `localhost`, authenticator ảo có PRF. Kết quả lần chạy cuối:

```
✔ KM-007 AC32 NFR07 an account from before this epic: password opens as before, Settings says off
✔ KM-007 AC04 FR02 a wrong password: says so, no credential is created, still off
✔ KM-007 AC10 FR09 an authenticator without PRF: not supported, a leftover passkey is mentioned, nothing stored
✔ KM-007 AC11 FR03 the check gives no PRF output, or a different one: off, not supported
✔ KM-007 AC12 FR10 cancelled at the first prompt, at the second, or the write fails: not on, nothing stored, can try again
✔ KM-007 AC03 AC05 AC08 FR03 FR08 enabled: Settings says on, the record has the shape of docs/03 §3, a passkey button opens it
✔ KM-007 AC15 FR11 no prompt on its own: after a reload or an auto-lock, the password field is ready
✔ KM-007 AC16 FR12 the same item, screen and copied value as with the password; auto-lock still applies
✔ KM-007 AC06 AC20 FR05 FR06 FR16 off then on: new id, salt and user handle; off leaves nothing to open
✔ KM-007 AC07 FR06 FR17 a second enabling on the same authenticator leaves the first one working
✔ KM-007 AC21 FR16 the delete fails: a save error, still on
✔ KM-007 AC17 FR14 dismissed: says passkey did not open, never "wrong password", still on, the password opens at once
✔ KM-007 AC19 FR14 a tampered wrap, or a wrap of another account key: passkey fails, nothing written, password opens
✔ KM-007 AC18 FR15 the credential is gone: the message says to turn it off and on; doing so works again
✔ KM-007 AC13 FR21 locked while a prompt is open: the late answer writes nothing, the lock screen says why
✔ KM-007 AC14 FR10 reloaded with the prompt still open: off, and the password opens
✔ KM-007 AC28 FR22 password and passkey together: the vault opens once, no error, no change lost
✔ KM-007 AC27 FR22 another tab has it open: the other-tab message, no prompt
✔ KM-007 AC29 FR22 turned off in another tab: the old button says so and goes
✔ KM-007 AC23 NFR04 enabling, unlocking and disabling send no request
✔ KM-007 AC34 NFR09 from the PRF output to the main screen: no slower than the password road
✔ KM-007 AC30 NFR01 NFR03 no PRF output, password or plaintext on disk, in the DOM, the console, errors or URLs
✔ KM-007 AC25 FR21 on a phone: time hidden behind the prompt does not lock the app it opens; the next background does
✔ KM-007 AC33 NFR08 NFR10 at 360×640 with touch: passkey, recent item, copy is three taps; new buttons ≥ 44 px
✔ KM-007 AC09 FR09 no WebAuthn in this browser: Settings says it cannot be used, no button on the lock screen
ℹ passkey: median 2.4 ms, runs 4, 2, 2, 2, 2
ℹ password: median 75.4 ms, runs 65, 76, 71, 75, 76
```

Riêng `KM-007-AC31`: hook `after` của file kiểm `assert.deepEqual(csp, [], 'AC31 no CSP violation in this file')`. `_headers` không đổi so với `master` (xem trên).

Riêng `KM-007-AC34`: thời gian từ lúc có đầu ra PRF đến màn chính, trung vị **2,4 ms** ở lần chạy cuối (các lần 4, 2, 2, 2, 2 ms). Đường mật khẩu có trung vị **75,4 ms** (các lần 65, 76, 71, 75, 76 ms). Hai lần chạy trước cho 2,5 ms và 74,3 ms, rồi 2,7 ms và 73,9 ms.

### `KM-007-AC17` (e2e, tay trên iOS cho ca huỷ)

Phần e2e nằm ở khối trên. Phần tay trên iOS, cùng môi trường với AC01:

```
# màn khoá → "Mở bằng passkey" → X trên hộp passkey
StaticText label: 'Không mở được bằng passkey. Hãy nhập master password. Nếu passkey đã bị xoá khỏi thiết bị, mở bằng master password rồi vào Cài đặt, tắt passkey và bật lại.'
# nhập master password → Mở khoá → Cài đặt
Button label: 'Tất cả, 1 item'
StaticText label: 'Passkey đang bật trên thiết bị này.'
```

Kết quả trên iOS: **đạt**. Ảnh `ac17-1` … `ac17-3`. Một lần quan sát lạ chưa dựng lại được ghi ở §7. Android chờ originator.

### `KM-007-AC22` (test mức khoá)

```
$ node --test test/passkey.test.js
✔ KM-007 AC22 FR18 the account key rewrapped under a new password: passkey opens the same data, new password opens, old fails
```

### `KM-007-AC24` (tay, iOS)

Bật passkey khi server đã dừng: **bật được**, cả lần đầu (AC01) lẫn lần bật lại (AC26). Ảnh `ac26-*`. Android chờ originator.

### `KM-007-AC25` (e2e, tay trên iOS)

Phần e2e (với `visibilityState` giả) nằm trong khối e2e ở trên. Phần tay trên iOS: đặt khoá nền "Ngay lập tức", khoá, mở bằng passkey (Continue + match), chờ 5 s, về màn hình chính, rồi mở lại app.

```
StaticText label: 'Tìm item, field, ghi chú…'      # ở màn chính sau khi mở, không tự khoá
StaticText label: 'Đã khoá'                         # sau lần chuyển nền kế tiếp
```

Kết quả: **đạt**. Ảnh `ac25-1`, `ac25-2`. Trên iOS không có `visibilitychange` khi hộp xác thực mở (đã đo ở bước 2), nên ở đây không có lúc "trang bị che".

### `KM-007-AC26` (tay, iOS)

Đặt khoá nền "Ngay lập tức" và dừng server. Tắt passkey, rồi bật lại: qua hai hộp, mỗi hộp Continue + match.

```
StaticText label: 'Passkey vẫn còn trong danh sách của hệ điều hành nhưng không mở được gì nữa; …'
StaticText label: 'Passkey đang bật trên thiết bị này.'
```

Kết quả: **bật thành công**, không có trạng thái nửa vời. Ảnh `ac26-1` … `ac26-3`. Ca khoá ngang lúc đang bật đã có trong e2e (`AC13`). Android chờ originator.

### `KM-007-AC30` (e2e và test đơn vị)

Phần e2e nằm trong khối trên. Phần test đơn vị:

```
✔ KM-007 AC30 NFR02 the PRF output is wiped once used; passkey.js errors never carry the platform text
```

Test thêm của plan nằm trong `test/passkey.test.js`: `session` không giữ `accountKey` sau khi bật hay mở.

### `KM-007-AC35`

```
$ node --test test/ui-static.test.js     (nằm trong npm test, xanh)
```

Danh sách cấm vẫn chặn mọi mục khác của FR47; chỉ bỏ `passkey`.

### `KM-007-AC36`, `AC37`, `AC38` (đọc tài liệu)

- **AC36.** Các tài liệu đã sửa:
  - `KM-007.md`: thêm "Kết quả (2026-12-08)", ghi rõ là đạt trên giả lập, Android chưa kiểm, và điều kiện điện thoại thật.
  - `docs/08-roadmap.md`: thêm "Trạng thái M4".
  - `docs/04-security.md`:
    - Đổi nhãn và câu "đòi sinh trắc học" thành "xác thực của thiết bị".
    - Thêm luồng bật và mở.
    - Thêm rủi ro còn lại của Concern 4 và 11.
    - Sửa dòng "Quên master password": passkey mở vault nhưng chưa đặt được mật khẩu mới. Giữ quy tắc huỷ passkey khi xoay khoá tài khoản và đoạn KM-011.
  - `docs/02-architecture.md`: `crypto.js` không còn WebAuthn, thêm dòng `passkey.js`, và dòng RP ID nói trình duyệt tự dùng host hiện tại.
- **AC37.**
  - `KM-006.md` ghi đủ ba việc chuyển giao của Concern 13. Việc "thay tài khoản thì tắt passkey" được thêm ở bước 12, kèm tên test đã thêm.
  - `KM-009.md` không đổi; chỉ có dòng "passkey vẫn mở khoá được" từ trước, không ghi là do KM-007 giao.
- **AC38.** Có `docs/epics/KM-007/evidence/ios/README.md`. Mỗi mục ghi hệ điều hành, trình duyệt, chế độ chạy và kết quả. Mục Android ghi quyết định của originator.

## 5. Deviations from the plan

1. **AC17 trong e2e không dùng `setUserVerified(false)`.** Trên Chrome 158, sau lệnh này authenticator ảo từ chối mọi lời gọi về sau, kể cả khi đặt lại `true` hay tải lại trang. Vì vậy test giả lập huỷ bằng núm `fail: 'get'` của driver: lời gọi `get` trả `NotAllowedError`, giống hệt cách nền tảng báo khi bị huỷ.
2. **Authenticator ảo chỉ giữ tối đa 3 credential lưu trên thiết bị (resident).** Credential thứ tư bị từ chối với `NotAllowedError`. Test e2e dọn credential không dùng nữa bằng `prune()` và một tập `keep` (`WebAuthn.removeCredential`). Plan không lường trước giới hạn này.
3. **Test xoá dữ liệu và thay tài khoản với passkey thật nằm ở `test/sync/passkey.sync.js`, không ở file e2e.** Hai luồng này cần server thật, vì đi qua đăng ký và đăng nhập. Server test phải cho phép origin `localhost`, vì WebAuthn không chạy trên `127.0.0.1`, nên `testkit/wrangler-server.mjs` thêm origin này vào `ALLOWED_ORIGINS`. Bộ này không nằm trong `npm test`, đúng quy ước của `test:sync`.
4. **`ui-static` đỏ giữa commit bước 7 và bước 9.** Thứ tự của plan đặt việc thu hẹp FR47 sau giao diện, nên hai commit `ec96825` và `019419d` có `test/ui-static.test.js` đỏ. Từ `a7f79b5` trở đi thì xanh.
5. **Bước 2 cho thấy iOS trả đầu ra PRF ngay lúc tạo.** Plan đã chừa cả hai khả năng. Mã dùng đầu ra lúc tạo nếu có, rồi vẫn `get` một lần để kiểm, nên trên iOS lần bật có hai hộp xác thực. Điều này đúng với thiết kế "kiểm trước khi lưu". Ảnh `ac26-1` và `ac26-2` cho thấy hai hộp.
6. **Android (bước 2 và bước 11) không làm.** Originator quyết ngày 2026-12-08: "Tạm bỏ Android, làm tiếp". Plan yêu cầu dừng và hỏi khi gặp mục không làm được; đã hỏi, và theo quyết định đó làm tiếp phần iOS.
7. **Cách cài app cho bước 11.** App "KeyMesh" cài từ KM-004 có kho với mật khẩu không biết, nên bước 11 cài một bản mới tên "KeyMesh PK" từ Safari. Bản này có kho riêng, bắt đầu từ màn tạo tài khoản.

## 6. Discovered work

| Item | Where it went |
|---|---|
| Kiểm Android: AC02, cùng các ca Android của AC17, AC24, AC25 và AC26. Cần AVD có Play Store, tài khoản Google, khoá màn hình và Chrome mới | Originator quyết định (FR26). Ghi ở `KM-007.md` và `docs/08-roadmap.md` |
| Kiểm "mạng tắt" thật, tức tắt mạng của chính máy, khác với dừng server của origin | Originator, hoặc `KM-014` khi kiểm trên điện thoại thật. Ghi ở `evidence/ios/README.md` |
| Xoá credential khỏi hệ điều hành từ trong app | Ngoài phạm vi (Concern 11); ghi rủi ro ở `docs/04-security.md` |
| Đặt lại mật khẩu bằng passkey; huỷ passkey khi xoay khoá tài khoản | Đã có chỗ: F-AUTH-10 và F-AUTH-09 (KM-011 xếp hạng). Không ghi sang `KM-009.md` (Concern 14) |

## 7. Known gaps

- **Một lần huỷ trên iOS không có câu báo.** Ở lần chạy AC17 đầu tiên, iOS không hiện hộp passkey mà hiện thẳng hộp Face ID. Face ID sai thì ra hộp "Face Not Recognized"; bấm "Cancel" ở đó thì màn khoá trở lại **không có câu báo**. Passkey vẫn bật, nút bấm lại được, và master password vẫn mở được. App chỉ im lặng ở nhánh `aborted`, nên nhiều khả năng WebKit đã trả `AbortError` thay vì `NotAllowedError`. Chưa xác nhận được tên lỗi, vì app không ghi lỗi ra ngoài. Hai lần chạy lại đều ra hộp passkey bình thường; bấm X thì có câu báo đúng. Nếu cần chắc, có thể coi `AbortError` khi app không tự huỷ là `cancelled`. Ảnh `odd-1` … `odd-3`.
- **"Mạng tắt" trên iOS là dừng server của origin.** Máy Mac vẫn có mạng, vì giả lập dùng chung mạng với máy chủ. Nếu hệ điều hành cần mạng để tạo passkey, ví dụ để đồng bộ iCloud Keychain, thì ca này chưa thấy.
- **Android chưa kiểm gì.** Mọi kết luận về nền tảng thật hiện chỉ đúng cho iOS 18.6 giả lập.
- **Authenticator ảo không chứng minh hành vi của nền tảng thật.** Ví dụ ca credential bị xoá (AC18) chỉ kiểm bằng `removeCredential` của Chrome.
- **Người xem lại nên đọc kỹ** `session.enablePasskey` (thứ tự kiểm `alive()`, xoá đầu ra, rồi ghi), cùng `app.unlockWithPasskey` và `openOnce` (mật khẩu và passkey chạy song song, AC28).

---

Status: done
