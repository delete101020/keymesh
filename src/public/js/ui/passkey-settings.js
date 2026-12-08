// The Passkey part of Settings (KM-007 FR01, FR02, FR09, FR16): what this device has, turn on, turn off.
import { h, form, field } from './dom.js';

// What the OS keeps cannot be removed from a web page (FR16, Concern 11).
const LEFT_IN_OS = 'Passkey vẫn còn trong danh sách của hệ điều hành nhưng không mở được gì nữa; có thể xoá nó trong phần cài đặt mật khẩu của thiết bị.';

const ENABLE_MESSAGES = {
  'wrong-password': 'Sai master password. Chưa có hộp xác thực nào được mở.',
  unsupported: 'Thiết bị này không hỗ trợ passkey để mở khoá KeyMesh, nên passkey vẫn tắt. Có thể vừa có một passkey thừa trong danh sách của hệ điều hành; nó không mở được gì và có thể xoá trong phần cài đặt mật khẩu của thiết bị.',
  'not-enabled': 'Chưa bật được passkey. Không có gì được lưu; bạn có thể thử lại.',
  storage: 'Lưu thất bại. Passkey chưa được bật, hãy thử lại.',
};

export function enableMessage(r) {
  const text = ENABLE_MESSAGES[r.error] ?? ENABLE_MESSAGES['not-enabled'];
  return r.offline ? `${text} Thiết bị đang không có mạng: nếu hệ điều hành cần mạng để tạo passkey, hãy thử lại khi có mạng.` : text;
}

export function passkeySection(app) {
  const box = h('div', { class: 'stack' });
  const draw = () => box.replaceChildren(...view());

  const view = () => {
    const status = app.state.passkey;
    if (status === 'unavailable') return [h('p', { class: 'hint' }, 'Trình duyệt hoặc thiết bị này không dùng được passkey. Mở khoá bằng master password.')];
    if (status === 'on') {
      const off = h('button', { on: { click: async () => {
        off.disabled = true;
        const r = await app.disablePasskey();
        if (r.ok) {
          draw();
          box.append(h('p', { class: 'hint', role: 'status' }, LEFT_IN_OS));
        } else off.disabled = false;
      } } }, 'Tắt passkey');
      return [
        h('div', { class: 'row-flex' }, h('span', { class: 'grow' }, 'Passkey đang bật trên thiết bị này.'), off),
        h('p', { class: 'hint' }, 'Màn khoá có thêm nút mở bằng passkey. Master password vẫn luôn mở được.'),
      ];
    }
    const pw = h('input', { type: 'password', autocomplete: 'current-password', fk: 'passkey-pw' });
    const error = h('div', { class: 'err', role: 'alert' });
    const submit = h('button', { type: 'submit', class: 'primary' }, 'Bật passkey');
    const go = async () => {
      error.textContent = '';
      if (!pw.value) return void (error.textContent = 'Hãy nhập master password.');
      submit.disabled = true;
      const r = await app.enablePasskey(pw.value);
      pw.value = '';
      if (r.ok) return draw();
      submit.disabled = false;
      // Locked meanwhile: the dialog is gone and the lock screen says it (AC26).
      if (r.error !== 'locked') error.textContent = enableMessage(r);
    };
    return [
      h('p', { class: 'hint' }, 'Passkey đang tắt trên thiết bị này. Bật để mở khoá bằng xác thực của thiết bị (Face ID, Touch ID hoặc mã máy), không cần mạng. Chỉ áp dụng cho thiết bị này.'),
      form({ class: 'stack' }, go, field('Master password để bật passkey', pw), error, submit),
    ];
  };

  draw();
  return box;
}
