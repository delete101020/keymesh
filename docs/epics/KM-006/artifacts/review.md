# Review Report — Đồng bộ đa thiết bị

**Epic ID:** `KM-006`
**Reviewer:** Reviewer (policy)
**Status:** Draft
**Created:** `2026-11-08`
**Reviewed against:** `CLAUDE.md` (toàn cục và dự án), `docs/04-security.md`, `docs/09-core-api.md`, `spec.md`

---

## 1. Verdict

Verdict: ship

Về chính sách và mã: không có blocker. Diff không vi phạm điều nào trong `CLAUDE.md`. Có hai should-fix (#1, #2) và vài note. Verdict này **không** thay thế cổng của `verify.md`: verify đang `fail` vì `KM-006-AC51` còn `untested` và Finding 2 của verify chờ originator quyết. Hai việc đó là quyết định của originator, nằm ngoài mã, nên không tính là blocker của review. Epic chỉ được coi là xong khi cả hai cổng cùng qua.

## 2. Scope reviewed

| | |
|---|---|
| Base | `master` (merge-base `c491738`) |
| Head | `feat/KM-006-sync` (`2d1efdd`) |
| Files changed | 77 (5 725 dòng thêm, 132 xoá) |
| Read in full | Mã sản phẩm đọc toàn bộ: `sync.js`, `auth.js`, `remote.js`, `session.js`, `store.js`, `app.js`, `vault-ops.js`, `vault-diff.js`, `password-strength.js`, `core/model.js`, `sw.js`, `wrangler.toml`, `package.json`. `ui/*` và `styles.css` quét bằng `rg` theo mẫu cấm, không đọc từng dòng. Test, `testkit/` và tài liệu: đọc phần chạm chính sách (`CLAUDE.md`, 04, 09), phần còn lại dựa vào `verify.md` |

## 3. Policy checklist

| Source | Rule | Honored |
|---|---|---|
| `CLAUDE.md` § Cấu trúc thư mục | Mã sản phẩm trong `src/`, không thêm thư mục gốc mới | yes |
| `CLAUDE.md` § Cấu trúc thư mục | Tệp gọi API tên `remote.js`, không phải `api.js` | yes (`remote.js`) |
| `CLAUDE.md` § Ngôn ngữ và phụ thuộc | JS thuần, ES module, không phụ thuộc thứ ba, import có đuôi `.js` | yes (`dependencies` rỗng, `package.json` chỉ thêm `test:sync`) |
| `CLAUDE.md` § Phân lớp | Chiều phụ thuộc đi xuống; `sync.js` không cầm khoá hay plaintext | yes (`sync.js` chỉ import `session.js`; khoá là phương thức của `session.js`) |
| `CLAUDE.md` § Phân lớp | `core/` thuần, chỉ import trong `core/`; đổi API thì cập nhật `09` cùng thay đổi | yes (`clearItemConflict` có ở `09:105`; `core/` không import ra ngoài) |
| `CLAUDE.md` § Phân lớp | Server không đổi; chỉ import `core/` | yes (`src/functions`, `migrations`, `merge.js`, vector: diff rỗng, theo `verify.md` AC50) |
| `CLAUDE.md` § Đặt tên | kebab-case, camelCase, UPPER_SNAKE, PascalCase | yes |
| `CLAUDE.md` § Test | Chỉ `node:test`, `node:assert/strict`; vector không sinh lại | yes |
| `CLAUDE.md` § Bảo mật phía client | Không `innerHTML` / `insertAdjacentHTML` với dữ liệu người dùng | yes (`rg` trên phần diff của `ui/`, `styles.css` rỗng) |
| `CLAUDE.md` § Bảo mật phía client | CSP `'self'`, không inline script/style/`on*=`, không `eval` | yes (`_headers` không đổi, `connect-src 'self'` đã đủ cho `/api`) |
| `CLAUDE.md` § Bảo mật phía client | Không ghi password, khoá, secret, plaintext ra `console`, lỗi, URL | yes (không có `console.*`; `VaultError` chỉ mang mã; `prelogin` đặt username vào query nhưng đó là tên tài khoản, không phải secret, đúng `docs/06`) |
| `CLAUDE.md` § Bảo mật phía client | Service Worker không cache `/api/*` | yes (`sw.js` chỉ thêm tệp vào `SHELL`; `remote.js` dùng `cache: 'no-store'`) |
| `CLAUDE.md` § Quy ước đổi tài liệu nguồn | Đổi quy ước thì sửa tài liệu nguồn | yes (`.claude/CLAUDE.md`, `02`, `09` cùng đổi) |

## 4. Findings

| # | Severity | Location | Finding | Policy |
|---|---|---|---|---|
| 1 | should-fix | `src/public/js/sync.js:955-957` (`refreshDirty`) | `store.readVaultRows().catch(() => [])` biến lỗi đọc đĩa thành "không có gì chờ đẩy", nên thanh trạng thái hiện **"Đã đồng bộ"** trong khi thay đổi chưa lên server. Đây là chỗ duy nhất quyết định badge "pending", và nó nuốt lỗi mà không để lại dấu vết. Cách sửa gọn: giữ giá trị `dirtyAny` cũ khi đọc lỗi, hoặc đưa lỗi vào `status().error` | Always-in-scope: silent failure. `opinion` (không có quy tắc viết sẵn) |
| 2 | should-fix | `test/sync/logout.sync.js:154`; `docs/03-data-model.md:298`; `src/public/js/store.js` (`wipe`) | Sau "xoá dữ liệu", 5 tệp LevelDB trong hồ sơ Chrome vẫn chứa username, `userId`, token, `deviceId`, id vault. Spec §3.1 bước 7 và intent §5 nói "không đọc được gì của tài khoản", còn FR13/NFR04 chỉ thử qua API trình duyệt, nên test xanh mà spec không đạt. Token đã bị huỷ trên server khi có mạng, nhưng khi offline thì token còn sống 30 ngày **và** còn nằm trên đĩa. Giới hạn đã được ghi ở `03` và nói với người dùng qua toast, nên không phải lỗi bất ngờ; việc còn thiếu là quyết định của originator. Đây là cùng việc với Finding 2 của `verify.md`, trích lại, không kiểm lại | Always-in-scope: data handling. `docs/04-security.md` § "Điều kiện trước khi đưa secret thật" (đã nêu phiên không huỷ được khi offline) |
| 3 | note | `src/public/js/store.js` (`SESSION_KEY`), `docs/04-security.md:18,82` | Token phiên nay nằm **không mã hoá** trong IndexedDB `meta`. Phù hợp với mô hình đe doạ ở `04` (XSS đọc được token; CSP chặt là lớp bảo vệ), và không có chỗ nào đưa token ra `console` hay URL. Chỉ ghi lại để originator biết khi xem lại điều kiện trước khi đưa secret thật | `opinion` |
| 4 | note | `src/public/js/app.js:128,205,297,…` (`sync.start().catch(() => {})`, `sync.saved().catch(() => {})`); `src/public/js/auth.js:156` (`commitPushed(...).catch(() => {})`); `src/public/js/sync.js:816` (`writeSession(...).catch(() => {})`) | Bốn chỗ nuốt lỗi. Mỗi chỗ có lý do dễ hiểu (vòng đồng bộ kế tiếp tự chữa; `needsLogin` ghi đĩa lỗi thì lần mở sau vẫn thử lại), và `sync.js` đã có trạng thái lỗi riêng nên không phải nuốt thầm. Không cần sửa, nhưng nếu #1 được sửa theo hướng đưa lỗi vào status thì nên dùng chung đường đó | `opinion` |
| 5 | note | `src/public/js/sync.js:933-938` | Một lỗi không phải HTTP (ví dụ `StoreError('missing')`) rơi vào nhánh `!r` và được gắn nhãn `'damaged'`. Người dùng thấy "vault hỏng" cho một lỗi lưu trữ tạm thời. Dữ liệu không bị đổi, chỉ là nhãn chưa chính xác | `opinion` |
| 6 | note | `src/public/js/app.js` (`login`, `cancelLogin`), `src/public/js/auth.js:132-137` | Phiên server có thể bị bỏ lại khi: (a) `download()` ném lỗi thay vì trả `{ ok: false }` (không có `api.logout`), (b) người dùng bỏ hộp thoại "Máy này đang có tài khoản khác" mà không bấm Huỷ hay Thay thế. Phiên tự hết sau 30 ngày không dùng và KM-009 sẽ có màn thu hồi, nên rủi ro thấp | `opinion` |

## 5. Always-in-scope checks

| Check | Result |
|---|---|
| Secrets in code / fixtures / logs | clean. Không có `console.*` trong `src/public/js` và `sw.js`; `rg` mẫu chuỗi dài gán cho `password`/`token`/`secret` trong `test/`, `testkit/` không ra gì; `verify.md` T10 quét SQLite của server: 0 trùng cho 14 chuỗi nhạy cảm |
| Data handling (PII, retention, boundaries) | finding #2 (dư lượng trên đĩa sau khi xoá), #3 (token không mã hoá ở IndexedDB, theo thiết kế). Ranh giới client → server giữ đúng: server chỉ nhận `authKey`, envelope, `wrappedAccountKey`; bản ghi passkey không đi vào request nào (`verify.md` AC19) |
| Silent failure (swallowed errors, ignored codes) | finding #1 (should-fix), #4, #5 (note) |
| Newly reachable surface (API, route, permission) | clean. Không đổi `functions/`, không route mới, CSP không đổi. Điểm mới ở client: `BroadcastChannel('keymesh')` (`account-gone`, `account-changed`) chỉ cùng origin và chỉ có tác dụng khi tab đang ở màn khoá; không mang dữ liệu. `login` từ chối `iter` ngoài `[KDF_MIN_ITER, KDF_MAX_ITER]` trước khi dẫn xuất (`auth.js:24`) nên server không làm treo client được |

## 6. Not re-checked

Các việc sau đã có trong `verify.md`, trích lại, không chạy lại:

- 52 trong 53 AC có bằng chứng chạy; năm lệnh `npm test`, `test:browser`, `test:e2e`, `test:server`, `test:sync` đều xanh, kèm AC39 chạy thật 10 phút (`verify.md` §2, §4).
- Diff rỗng cho `src/functions`, `src/migrations`, `merge.js`, `testkit/vectors.js`; `dependencies` rỗng; không request ra ngoài `127.0.0.1` (AC50).
- Quét NFR01–03 sau luồng đồng bộ có xung đột: 0 trùng (AC47).
- `KM-006-AC51` (originator kiểm tay) còn `untested`; Android có bằng chứng của verifier, iOS chưa làm được.

## 7. Shortest path to ship

Verdict là `ship` nên mục này không bắt buộc. Để epic thực sự xong, những việc dưới đây nằm ngoài review:

1. Originator xác nhận bằng chứng Android và kiểm cặp iOS cho `KM-006-AC51` (xem `verify.md` §7, mục 1–2).
2. Originator quyết #2: chấp nhận giới hạn LevelDB và sửa câu ở spec §3.1 bước 7 cho khớp FR13/NFR04, hoặc mở việc đổi cách xoá.
3. Nên sửa #1 trong cùng đợt, vì sửa nhỏ và không đổi hợp đồng nào.

## 8. Policy amendments

| Proposed rule | Where it belongs | Why |
|---|---|---|
| "Không nuốt lỗi bằng `.catch(() => …)` rỗng ở chỗ quyết định thứ người dùng nhìn thấy (badge, số đếm, trạng thái). Giữ giá trị cũ hoặc đưa lỗi vào trạng thái hiển thị; chỗ nào cố ý nuốt thì ghi một dòng lý do." | `.claude/CLAUDE.md` § Quy ước code, mục "Đặt tên" hoặc một mục "Lỗi" mới | Diff có bốn chỗ nuốt lỗi và một chỗ (#1) làm sai thông tin hiển thị. `CLAUDE.md` mới có quy tắc về lỗi ném ra của `core/` (`KeymeshError`), chưa có quy tắc cho tầng client |
| "Mọi tiêu chí xoá dữ liệu (NFR04 và tương đương) phải thử ở cả lớp hồ sơ trình duyệt trên đĩa, hoặc ghi rõ lớp không thử được." | `docs/04-security.md`, hoặc mẫu spec của epic | Test của FR13/NFR04 chỉ thử qua API trình duyệt nên xanh, trong khi spec §3.1 bước 7 hứa nhiều hơn. Lệch này chỉ lộ ra ở bước verify |
