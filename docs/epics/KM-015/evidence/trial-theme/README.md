# KM-015 AC10: thêm một chủ đề thử rồi gỡ

1. Chép `trial.css` vào `src/public/themes/`, thêm một dòng vào `src/public/index.html` ngay sau dòng của Ngân hà:
   `<link rel="stylesheet" href="themes/trial.css" data-theme-id="trial" data-theme-name="Biển (thử)">`
2. `npm run sw-version` (sw.js là tệp sinh ra), `node --test test/theme-contrast.test.js`, `node check-added.mjs`.
3. Gỡ tệp và dòng `<link>`, `npm run sw-version`, `node check-removed.mjs` (AC09: chủ đề đã lưu không còn thì về Ngân hà, giữ chế độ).

Kết quả lần chạy ghi trong `../../artifacts/implement.md`.
