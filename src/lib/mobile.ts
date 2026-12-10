import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
export const isMobileApp = Capacitor.isNativePlatform();
const keys = ['link-organizer-data', 'linkRelations-local', 'organizeme-native-notified'];
let writes = Promise.resolve();
export async function restoreMobileStorage() {
  if (!isMobileApp) return;
  for (const key of keys) {
    const { value } = await Preferences.get({ key });
    if (value !== null) localStorage.setItem(key, value);
  }
  document.documentElement.classList.add('native-mobile');
}
export function persistMobileStorage() {
  if (!isMobileApp) return Promise.resolve();
  const values = keys.map(key => ({ key, value: localStorage.getItem(key) }));
  writes = writes.catch(() => {}).then(async () => {
    for (const { key, value } of values) {
      if (value === null) await Preferences.remove({ key });
      else await Preferences.set({ key, value });
    }
  });
  return writes;
}
export async function openExternalLink(url: string) {
  if (!/^https?:\/\//i.test(url)) return;
  if (isMobileApp) { const { Browser } = await import('@capacitor/browser'); await Browser.open({ url }); }
  else window.open(url, '_blank', 'noopener,noreferrer');
}
