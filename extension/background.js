import { extractPage, webUrl } from './capture.js';
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'save-link', title: 'Save link to OrganizeMe', contexts: ['link'], targetUrlPatterns: ['http://*/*', 'https://*/*'] });
    chrome.contextMenus.create({ id: 'save-page', title: 'Save page to OrganizeMe', contexts: ['page'], documentUrlPatterns: ['http://*/*', 'https://*/*'] });
  });
});
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!['save-link', 'save-page'].includes(info.menuItemId)) return;
  const url = webUrl(info.linkUrl || info.pageUrl);
  if (!url) return;
  let capture = { url, name: info.linkUrl ? '' : tab?.title || '', description: '' };
  try {
    const results = await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: [info.frameId ?? 0] }, func: extractPage, args: [info.linkUrl || null] });
    if (results[0]?.result) capture = { ...capture, ...results[0].result };
  } catch { /* Restricted pages still allow manually reviewing a supplied URL. */ }
  const params = new URLSearchParams(capture);
  await chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html#${params}`) });
});

import { nextReminder, scheduleReminder } from './reminders.js';
chrome.runtime.onStartup.addListener(() => scheduleReminder());
chrome.runtime.onInstalled.addListener(() => scheduleReminder());
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'set-reminder') return;
  (async () => {
    nextReminder(message.time);
    const enabled = message.enabled === true;
    if (enabled && !(await chrome.permissions.contains({ permissions: ['notifications'] }))) throw new Error('Allow Chrome notifications to enable reminders.');
    await chrome.storage.local.set({ reminder: { enabled, time: message.time } });
    await scheduleReminder();
    return { ok: true };
  })().then(respond, error => respond({ error: error.message }));
  return true;
});
chrome.alarms.onAlarm.addListener(async alarm => {
  if (alarm.name !== 'organizeme-daily') return;
  const { reminder } = await chrome.storage.local.get('reminder');
  if (reminder?.enabled && await chrome.permissions.contains({ permissions: ['notifications'] })) {
    await chrome.notifications.create('organizeme-review', {
      type: 'basic', iconUrl: 'icons/icon128.png', title: 'A moment to focus',
      message: 'Review your saved links in OrganizeMe. Start with what matters most.'
    });
  }
  await scheduleReminder();
});
chrome.notifications.onClicked.addListener(async id => {
  if (id !== 'organizeme-review') return;
  await chrome.notifications.clear(id);
  await chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});

import { deadlineJobs, scheduleDeadlines, fireDeadlines } from './deadlines.js';
let deadlineQueue = Promise.resolve();
function queueDeadline(task) { deadlineQueue = deadlineQueue.catch(() => {}).then(task); return deadlineQueue; }
chrome.runtime.onStartup.addListener(() => queueDeadline(scheduleDeadlines));
chrome.runtime.onInstalled.addListener(() => queueDeadline(scheduleDeadlines));
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id || message?.type !== 'sync-deadlines') return;
  queueDeadline(async () => {
    const lead = [5, 15, 30, 60, 1440].includes(message.lead) ? message.lead : 30;
    const jobs = deadlineJobs(message.folders, lead);
    const { deadlineSent = {} } = await chrome.storage.local.get('deadlineSent');
    const retained = Object.fromEntries(jobs.filter(job => deadlineSent[job.id]).map(job => [job.id, true]));
    await chrome.storage.local.set({ deadlines: { enabled: message.enabled === true, jobs }, deadlineSent: retained });
    await scheduleDeadlines();
    return { ok: true };
  }).then(respond, error => respond({ error: error.message }));
  return true;
});
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'organizeme-deadline') queueDeadline(fireDeadlines);
});
chrome.notifications.onClicked.addListener(async id => {
  if (!id.startsWith('deadline:')) return;
  await chrome.notifications.clear(id);
  await chrome.tabs.create({ url: chrome.runtime.getURL('index.html') });
});
