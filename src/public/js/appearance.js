// KM-015: the theme and mode of this device, for the UI. The work is done by js/appearance-boot.js, a
// classic script that has already run in <head> by the time any module loads; this module only names it.
const boot = () => globalThis.keymeshAppearance;

export const MODE_CHOICES = Object.freeze([
  { id: 'system', label: 'Hệ thống' },
  { id: 'dark', label: 'Tối' },
  { id: 'light', label: 'Sáng' },
]);

export const cleanAppearance = (raw, known) => boot().clean(raw, known);
export const resolveMode = (mode, systemDark) => boot().resolveMode(mode, systemDark);
export const listThemes = (doc) => boot().themes(doc);
export const readAppearance = () => boot().read();

// Applies at once, without a reload, and keeps it for this device only: no vault write, nothing synced (FR04–FR06).
export const setAppearance = (pref) => boot().write({ ...boot().read(), ...pref });
