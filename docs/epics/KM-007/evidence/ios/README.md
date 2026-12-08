# KM-007 bước 11: kiểm tay trên giả lập iOS (FR26)

- **Ngày:** 2026-12-08
- **Thiết bị:** iPhone 16 giả lập, iOS 18.6 (22G86), Xcode 16.4
- **Trình duyệt:** WebKit của iOS 18.6 (Safari 18.6, `Version/18.6 Mobile/15E148`)
- **Chế độ:** app đã cài lên màn hình chính ("KeyMesh PK", cài mới từ Safari nên có kho riêng, `standalone`)
- **Origin:** `http://localhost:8787/` (`npm start` = `testkit/serve.mjs`), chạy trên chính commit của nhánh này
- **Điều khiển:** `testkit/ios-runner` (XCUITest qua `drive.mjs`, bundle `com.apple.webapp`), Face ID giả lập bằng
  `notifyutil -p com.apple.BiometricKit_Sim.pearl.match|nomatch`
- **"Mạng tắt":** dừng server của origin (`curl` trả `000`). Máy Mac vẫn có mạng, vì giả lập dùng chung mạng với máy
  chủ và tắt mạng máy chủ sẽ cắt luôn phiên điều khiển. Xem Known gaps trong `implement.md`.

Mật khẩu thử: `correct horse battery staple`. Dữ liệu thử: item Login "Ngan hang PK".

| AC | Các bước | Kết quả | Ảnh |
|---|---|---|---|
| AC01 | Tạo tài khoản, thêm item. Cài đặt → nhập master password → "Bật passkey" → Continue + Face ID (tạo) → Continue + Face ID (kiểm PRF) → "Passkey đang bật". Dừng server, giết tiến trình app, mở lại từ màn hình chính → "Mở bằng passkey" → Continue + Face ID | **Đạt.** App mở lại khi không có server, có nút passkey, vault mở và thấy "Ngan hang PK" | `ac01-1` … `ac01-6` |
| AC17 (huỷ) | Màn khoá → "Mở bằng passkey" → bấm X trên hộp passkey. Rồi nhập master password → Mở khoá → Cài đặt | **Đạt.** Câu "Không mở được bằng passkey…", không có "sai mật khẩu". Master password mở ngay, không cần tải lại. Passkey vẫn bật | `ac17-1` … `ac17-3` |
| AC24 | Bật passkey khi server đã dừng | **Bật được** (cả lần đầu ở AC01 lẫn lần bật lại ở AC26). Giống bước 2: create và get không cần origin | `ac26-*` |
| AC25 | Khoá nền "Ngay lập tức". Khoá → "Mở bằng passkey" → Continue + Face ID → chờ 5 s ở màn chính → về màn hình chính → mở lại app | **Đạt.** App ở lại màn chính, không tự khoá. Lần chuyển nền kế tiếp thì khoá. Trên iOS không có `visibilitychange` khi hộp passkey mở (đo ở bước 2), nên điều kiện "trang bị che" không xảy ra ở đây. Ca trang bị che chỉ có trong e2e | `ac25-1`, `ac25-2` |
| AC26 | Khoá nền "Ngay lập tức", server dừng. "Tắt passkey" (hiện câu passkey vẫn còn trong hệ điều hành) → nhập master password → "Bật passkey" → hai hộp, mỗi hộp Continue + Face ID | **Bật thành công.** App không khoá giữa hai hộp, không có trạng thái nửa vời | `ac26-1` … `ac26-3` |

## Một lần quan sát chưa dựng lại được

Ở lần chạy AC17 đầu tiên, hệ điều hành không hiện hộp passkey mà hiện thẳng hộp Face ID. Lúc đó bàn phím đang mở, và
có một lần chạm (365,529) rơi vào lúc hộp đang hiện. Face ID không khớp thì ra hộp "Face Not Recognized" với hai nút
"Try Face ID Again" và "Cancel". Bấm Cancel thì màn khoá trở lại, **không có câu báo**, passkey vẫn bật, và nút
passkey bấm lại được. Lời gọi đã kết thúc theo nhánh `aborted` của `unlockWithPasskey`. Nhánh này chỉ chạy khi
WebKit trả `AbortError`, vì app không tự huỷ lời gọi lúc đang khoá. Không đo được tên lỗi, vì app không ghi lỗi ra
ngoài (NFR). Chạy lại hai lần (kể cả Face ID không khớp hai lần) đều ra hộp passkey bình thường; bấm X thì có câu báo
đúng. Ảnh: `odd-1` … `odd-3`.

## Android

Không làm. Quyết định của originator ngày 2026-12-08: "Tạm bỏ Android, làm tiếp". AC02, cùng các ca Android của AC17,
AC24, AC25 và AC26, quay lại originator.
