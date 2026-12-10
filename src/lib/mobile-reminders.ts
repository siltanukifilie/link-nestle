import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { deadlineJobs } from '../../extension/deadlines.js';
import type { AppData } from './storage';
import { persistMobileStorage } from './mobile';
let queue = Promise.resolve();
export async function requestMobileNotifications() {
  const permission = await LocalNotifications.requestPermissions();
  if (permission.display !== 'granted') throw new Error('Allow notifications in your phone settings to enable reminders.');
}
export async function updateMobileDaily(enabled: boolean, time: string) {
  if (enabled) await requestMobileNotifications();
  await LocalNotifications.cancel({ notifications: [{ id: 1 }] });
  if (enabled) {
    const [hour, minute] = time.split(':').map(Number);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) throw new Error('Choose a valid time.');
    await LocalNotifications.schedule({ notifications: [{ id: 1, isExactNotification: false, title: 'A moment to focus', body: 'Review your saved links in OrganizeMe.', schedule: { on: { hour, minute }, repeats: true } }] });
  }
}
export function syncMobileDeadlines(data: AppData, scope = 'guest') {
  queue = queue.catch(() => {}).then(async () => {
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
    const { notifications: pending } = await LocalNotifications.getPending();
    const daily=pending.find(item=>item.id===1);
    const [hour,minute]=(data.settings.reminderTime || '09:00').split(':').map(Number);
    if(!data.settings.reminderEnabled && daily) await LocalNotifications.cancel({notifications:[{id:1}]});
    if(data.settings.reminderEnabled && (!daily || daily.schedule?.on?.hour!==hour || daily.schedule?.on?.minute!==minute)) {
      if(Number.isInteger(hour)&&hour>=0&&hour<24&&Number.isInteger(minute)&&minute>=0&&minute<60) {
        await LocalNotifications.cancel({notifications:[{id:1}]});
        await LocalNotifications.schedule({notifications:[{id:1,isExactNotification:false,title:'A moment to focus',body:'Review your saved links in OrganizeMe.',schedule:{on:{hour,minute},repeats:true}}]});
      }
    }
    const old = pending.filter(item => item.id !== 1);
    const active = new Set(old.map(item => item.extra?.jobId));
    let ledgers: Record<string, Record<string, number>> = {};
    try { ledgers = JSON.parse(localStorage.getItem('organizeme-native-notified') || '{}'); } catch { /* Start a new reminder ledger. */ }
    const key=`account:${scope}`;
    let notified: Record<string, number> = ledgers[key] || {};
    const now = Date.now();
    const jobs = data.settings.deadlineReminders ? deadlineJobs(data.folders, data.settings.deadlineLeadMinutes || 30, now) : [];
    // iOS supports at most 64 pending local notifications; reserve one for the daily reminder.
    const selected = jobs.filter(job => !notified[job.id] || active.has(job.id)).sort((a,b) => a.when - b.when).slice(0, 63);
    const notifications: LocalNotificationSchema[] = selected.map((job, index) => ({ id: index + 100, isExactNotification: false, title: 'Deadline approaching', body: `${job.name}\nDue ${new Date(job.due).toLocaleString()}`, schedule: { at: new Date(Math.max(now + 5000, job.when)) }, extra: { jobId: job.id } }));
    if (old.length) await LocalNotifications.cancel({ notifications: old.map(item => ({ id: item.id })) });
    if (notifications.length) await LocalNotifications.schedule({ notifications });
    const keep = new Set(jobs.map(job => job.id));
    notified = Object.fromEntries(Object.entries(notified).filter(([id]) => keep.has(id)));
    for (const job of selected) notified[job.id] = job.due;
    localStorage.setItem('organizeme-native-notified', JSON.stringify({...ledgers,[key]:notified}));
    await persistMobileStorage();
  });
  return queue;
}
