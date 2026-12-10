import { isMobileApp } from './mobile';
import { requestMobileNotifications, updateMobileDaily, syncMobileDeadlines } from './mobile-reminders';
type ExtensionAPI = {
  permissions: { request: (options: { permissions: string[] }) => Promise<boolean> };
  runtime: { sendMessage: (message: unknown) => Promise<{ ok?: boolean; error?: string }> };
};
export const supportsReminders = import.meta.env.MODE === 'extension' || isMobileApp;
export async function updateReminder(enabled: boolean, time: string) {
  if (isMobileApp) return updateMobileDaily(enabled, time);
  if (!supportsReminders) throw new Error('Daily reminders are available in the Chrome extension.');
  const api = (globalThis as unknown as { chrome: ExtensionAPI }).chrome;
  if (enabled && !await api.permissions.request({ permissions: ['notifications'] })) {
    throw new Error('Notifications were not allowed. Your reminder remains off.');
  }
  const response = await api.runtime.sendMessage({ type: 'set-reminder', enabled, time });
  if (!response?.ok) throw new Error(response?.error || 'Could not update your reminder.');
}

export async function requestDeadlineNotifications() {
  if (isMobileApp) return requestMobileNotifications();
  if (!supportsReminders) throw new Error('Deadline notifications are available in the Chrome extension.');
  const api = (globalThis as unknown as { chrome: ExtensionAPI }).chrome;
  if (!await api.permissions.request({ permissions: ['notifications'] })) throw new Error('Allow notifications to enable deadline reminders.');
}
export async function syncDeadlines(data: import('./storage').AppData, scope = 'guest') {
  if (isMobileApp) return syncMobileDeadlines(data, scope);
  if (!supportsReminders) return;
  const api = (globalThis as unknown as { chrome: ExtensionAPI }).chrome;
  const response = await api.runtime.sendMessage({ type: 'sync-deadlines', folders: data.folders, enabled: !!data.settings.deadlineReminders, lead: data.settings.deadlineLeadMinutes || 30 });
  if (!response?.ok) throw new Error(response?.error || 'Could not schedule deadline reminders.');
}
