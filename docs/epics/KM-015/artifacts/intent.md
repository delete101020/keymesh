# Intent — Giao diện kính lỏng Ngân hà và đổi chủ đề trong app

**Epic ID:** `KM-015`
**Originator:** delete101020@live.com
**Status:** Draft
**Created:** `2026-12-09`

---

## 1. Problem

> *What is broken today? Describe the moment it goes wrong, not the fix.*

App chạy đúng nhưng originator không thích nhìn nó. Diện mạo hiện tại phẳng, màu đặc, giống một công cụ nội bộ; originator muốn một app cá nhân "lung linh", có chiều sâu và chuyển động nhẹ, như các app kính lỏng đã xem (2026-12-09). Không có lỗi chức năng nào: cái hỏng là mỗi lần mở app, thứ hiện ra không phải thứ originator muốn dùng hằng ngày.

Originator cũng muốn tự chọn diện mạo ngay trong app, và sẽ tìm thêm kiểu mới để bổ sung dần. Hiện app không cho chọn gì: sáng hay tối do hệ điều hành quyết (KM-003 FR45 ghi rõ "không có nút chọn chủ đề thủ công").

Ba chỗ dùng chưa tiện lộ ra khi xem bản mẫu, originator chọn đưa vào cùng lúc:

- Gõ master password mà không xem lại được thứ vừa gõ.
- Khi offline, lỗi đồng bộ hoặc cần đăng nhập lại, lời giải thích và nút xử lý chỉ thấy sau khi mở phần Đồng bộ; trên màn chính chỉ có một dòng trạng thái.
- Muốn xem mọi item của một môi trường (ví dụ `prod`) trên cả kho thì phải vào từng project.

**Kế thừa, không đổi:** cấu trúc và luồng của app (KM-003, KM-004); nghĩa và thứ tự ưu tiên của trạng thái đồng bộ, đánh dấu xung đột (KM-006 FR31, FR36); ngưỡng tương phản 4,5:1, dùng được bằng bàn phím, vùng chạm 44×44 px (KM-003 NFR10, KM-006 NFR11); mọi quy tắc CSP và không phụ thuộc bên thứ ba (`docs/04-security.md`, `CLAUDE.md`).

**Đổi so với epic trước:** KM-003 FR45, AC42 (sáng/tối chỉ theo hệ thống, không có nút chọn); cách đo tương phản của KM-003 AC51 (ngưỡng giữ nguyên); quan hệ giữa tìm kiếm và bộ lọc mà app KM-003 đang có: hôm nay gõ tìm thì bộ lọc đang chọn bị bỏ qua (`src/public/js/ui/nav.js`, `list.js`), sau epic này tìm kiếm thu hẹp trong bộ lọc đang chọn, với mọi bộ lọc (originator chốt 2026-12-09). FR44 (tìm theo trường nào, không tìm trong secret) giữ nguyên.

## 2. Who hurts

> *The specific person or role, doing the specific task. Not "users".*

Originator, người dùng duy nhất, mỗi lần mở app trên laptop và điện thoại để tra và copy credential.

## 3. Cost

> *Time, money, errors, abandonment. Quantify where you can.*

| Dimension | Today | Notes |
|---|---|---|
| Mức hài lòng với diện mạo | "UI hiện tại tôi chưa vừa ý lắm" | Lời originator, 2026-12-09; không có thang đo |
| Thời gian, lỗi do diện mạo gây ra | No data yet | Chưa ghi nhận lần nào thao tác sai vì giao diện |
| Làm lại giao diện nếu làm muộn | Bốn epic (KM-007 đến KM-010) sẽ thêm màn mới theo diện mạo cũ | Suy ra từ spec của các epic đó, chưa đo khối lượng |
| Số lần cần xem item theo môi trường trên cả kho | No data yet | Chưa dùng dữ liệu thật |

## 4. Evidence

> *What makes us believe this is real — tickets, metrics, a recording, a quote.
> Write "no data yet" rather than inventing a number.*

- Lời originator (2026-12-09): "UI hiện tại tôi chưa vừa ý lắm"; "tôi vẫn muốn thiết kế lung linh kiểu trong video, vì đây là app cá nhân sử dụng".
- Originator đã xem 14 hướng thiết kế trên bản mẫu (4 hướng tiết chế, 10 chủ đề kính lỏng), loại hết trừ **Ngân hà**, rồi yêu cầu giữ chỗ đổi chủ đề trong app và dựng đủ các màn theo Ngân hà. Bản sao bản mẫu: `docs/epics/KM-015/design/` (12 tệp).
- Bản mẫu chưa từng chạy trong app, chưa xem trên giả lập Android hay iOS. Độ mượt của hiệu ứng kính trên điện thoại: no data yet.
- Ba chỗ dùng chưa tiện ở mục 1 đến từ lựa chọn của originator khi so bản mẫu với app, không từ một lần gặp sự cố.
- KM-007, KM-008, KM-009, KM-010 đều đã có `plan.md` viết cho diện mạo cũ; KM-007 đã có nhánh `feat/KM-007-passkey` (đã kiểm 2026-12-09). Đây là chỗ cái giá "làm muộn" ở mục 3 sẽ rơi vào.

## 5. Done looks like

> *The observable change that lets us close this. Someone must be able to check it.*

**Originator quyết (2026-12-09):**

- **Chỉ đổi diện mạo.** Cấu trúc và luồng của app giữ nguyên; bản mẫu khác app ở đâu thì theo app, trừ ba mục bên dưới.
- Chế độ sáng/tối có ba lựa chọn: **Hệ thống** (mặc định), **Tối**, **Sáng**.
- Đưa vào: xem lại được master password đang gõ; lời giải thích và nút xử lý của trạng thái đồng bộ cần chú ý thấy ngay trên màn chính; xem được item theo tên môi trường trên cả kho.
- Tìm kiếm kết hợp với **mọi** bộ lọc, không riêng lọc theo môi trường: đang ở bộ lọc nào thì gõ tìm chỉ ra item trong bộ lọc đó.
- Chủ đề và chế độ sáng/tối là lựa chọn **của từng thiết bị**, không đi theo tài khoản.
- Kiểu chữ giống bản mẫu và vẫn có khi offline; originator chấp nhận app nặng thêm vì thế (con số chấp nhận được: câu hỏi 3).
- Câu chữ dùng "item" như app hiện tại.
- Làm **trước KM-007**.

**Kiểm được khi**, trên desktop và trên giả lập Android, iOS:

- Mọi màn đang có trông như bản mẫu Ngân hà ở cả chế độ tối và sáng; originator xem và nhận.
- Trong app chọn được chủ đề (lúc đầu chỉ có Ngân hà) và chế độ Hệ thống / Tối / Sáng; lựa chọn còn sau khi tải lại và khi mở offline. Để ở Hệ thống thì đổi theo hệ điều hành ngay, không tải lại, như trước. Đổi trên máy này không làm máy kia đổi theo.
- Mở app lần đầu khi offline sau khi đã cài, chữ vẫn hiện đúng kiểu của Ngân hà.
- Đang ở một project, một môi trường hay mục yêu thích mà gõ tìm thì chỉ thấy item khớp trong đó; bỏ bộ lọc thì tìm trên cả vault như trước.
- Thêm một chủ đề thứ hai không phải sửa bố cục hay từng màn (kiểm bằng một chủ đề thử, không cần giữ lại).
- Chữ vẫn đạt tương phản ≥ 4,5:1 ở cả hai chế độ, kiểm được bằng test tự động; trạng thái vẫn không chỉ dựa vào màu; ai bật giảm chuyển động thì không thấy chuyển động.
- Cuộn danh sách và chuyển màn trên giả lập Android không giật, có số đo ghi lại.
- Mọi luồng và test đã có của KM-003, KM-004, KM-006 vẫn đạt; test nào đổi thì đổi có chủ đích và được ghi lại, không sinh lại cho xanh.
- Tài liệu (`docs/07-features.md`, `docs/04-security.md`, ghi chú ở KM-003) khớp hành vi mới.

## 6. Not this

> *Adjacent problems we are deliberately not solving here.*

- Đổi bố cục theo bản mẫu (danh sách phẳng, thanh tab dưới): originator chọn không làm.
- Các chủ đề khác ngoài Ngân hà: originator sẽ tìm thêm, mỗi lần thêm là việc riêng.
- Thùng rác và khôi phục item (bản mẫu có vẽ): KM-008.
- Tag, nhập field từ tệp, quét QR ở màn sửa: không thuộc epic này.
- Đo độ mạnh mật khẩu, luồng đăng nhập, luồng đồng bộ: giữ nguyên hành vi, chỉ đổi diện mạo.
- Kiểm trên điện thoại thật: KM-014. Epic này chỉ đạt trên giả lập.
- Màn của KM-007 đến KM-010: các epic đó tự dựng trên diện mạo mới.
- Đồng bộ lựa chọn chủ đề giữa các thiết bị: originator chọn lưu theo từng thiết bị.

## 7. Open questions

| # | Question | Who can answer |
|---|---|---|
| 1 | Hiệu ứng kính có đủ mượt trên giả lập Android không? Nếu không, originator chấp nhận kính đục hơn hoặc bỏ mờ nền trên điện thoại tới mức nào? | Đo ở đầu implement (máy Mac); originator quyết |
| 2 | Tương phản của chữ trên kính trong suốt đo thế nào để test tự động kiểm được, khi nền phía sau là cảnh có chuyển động? | Product owner, ở spec |
| 3 | Kèm kiểu chữ làm app nặng thêm và lần cài đầu chậm hơn. Nặng thêm bao nhiêu thì originator còn chấp nhận? | Product owner đưa số ở spec; originator quyết |
| 4 | Xem lại master password đang gõ có làm lộ thêm ở màn đa nhiệm trên điện thoại không (liên quan KM-012)? | Product owner, ở spec; originator quyết |
| 5 | Lọc theo môi trường trên cả kho đặt ở đâu trong cấu trúc hiện tại mà không đổi bố cục? | Product owner, ở spec; originator duyệt |
| 6 | Plan của KM-007 đến KM-010 viết cho diện mạo cũ; KM-007 đã bắt đầu implement. Phần giao diện của bốn plan đó phải xem lại sau KM-015; ai làm và lúc nào? | Engineer, khi quay lại từng epic |

---

*No solution language in this document. No components, endpoints, screens,
libraries or schemas — those belong in `spec.md` and `plan.md`.*
