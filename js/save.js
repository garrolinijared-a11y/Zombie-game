const KEY = 'hold-the-getty-save-v1', SET = 'hold-the-getty-settings-v1';
// If the browser blocks storage, progress still lasts until the page closes.
const mem = {};
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) ?? mem[k] ?? 'null'); } catch { try { return JSON.parse(mem[k] ?? 'null'); } catch { return null; } } };
const write = (k, v) => { mem[k] = JSON.stringify(v); try { localStorage.setItem(k, mem[k]); return true; } catch { return false; } };

export const settings = Object.assign({ sens: 1, assist: true, sound: true, quality: 'auto' }, read(SET) || {});
export const saveSettings = () => write(SET, settings);
export function loadGame() {
  const s = read(KEY);
  return s && s.v === 1 && Number.isFinite(s.wave) && s.wave >= 1 && Number.isFinite(s.money) ? s : null;
}
export const saveGame = (s) => write(KEY, s);
export const bestWave = () => read('hold-the-getty-best') || 0;
export const setBest = (n) => { if (n > bestWave()) write('hold-the-getty-best', n); };
