export function nextReminder(time, now = new Date()) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Choose a valid reminder time.');
  const [hours, minutes] = time.split(':').map(Number);
  const next = new Date(now);
  next.setHours(hours, minutes, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next.getTime();
}
export async function scheduleReminder() {
  await chrome.alarms.clear('organizeme-daily');
  const { reminder } = await chrome.storage.local.get('reminder');
  if (reminder?.enabled && await chrome.permissions.contains({ permissions: ['notifications'] })) {
    await chrome.alarms.create('organizeme-daily', { when: nextReminder(reminder.time) });
  }
}
