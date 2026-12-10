export function deadlineJobs(folders, leadMinutes, now = Date.now()) {
  const jobs = [];
  function visit(items) {
    for (const folder of items) {
      for (const link of folder.links || []) {
        if (link.reminderMinutes === null) continue;
        const lead = [5, 15, 30, 60, 1440].includes(link.reminderMinutes) ? link.reminderMinutes : leadMinutes;
        const due = Date.parse(link.dueDate);
        if (Number.isFinite(due) && due > now) jobs.push({ id: `${link.id}:${due}:${lead}`, name: link.name, due, when: due - lead * 60000 });
      }
      visit(folder.subfolders || []);
    }
  }
  visit(folders || []);
  return jobs;
}
export async function scheduleDeadlines() {
  await chrome.alarms.clear('organizeme-deadline');
  const { deadlines, deadlineSent = {} } = await chrome.storage.local.get(['deadlines', 'deadlineSent']);
  if (!deadlines?.enabled || !await chrome.permissions.contains({ permissions: ['notifications'] })) return;
  const now = Date.now();
  const pending = deadlines.jobs.filter(job => job.due > now && !deadlineSent[job.id]);
  if (pending.length) await chrome.alarms.create('organizeme-deadline', { when: Math.max(now + 1000, Math.min(...pending.map(job => job.when))) });
}
export async function fireDeadlines() {
  const { deadlines, deadlineSent = {} } = await chrome.storage.local.get(['deadlines', 'deadlineSent']);
  if (!deadlines?.enabled || !await chrome.permissions.contains({ permissions: ['notifications'] })) return;
  const now = Date.now();
  for (const job of deadlines.jobs) {
    if (job.when <= now && job.due > now && !deadlineSent[job.id]) {
      await chrome.notifications.create(`deadline:${job.id}`, { type: 'basic', iconUrl: 'icons/icon128.png', title: 'Deadline approaching', message: `${job.name}\nDue ${new Date(job.due).toLocaleString()}` });
      deadlineSent[job.id] = true;
    }
  }
  await chrome.storage.local.set({ deadlineSent });
  await scheduleDeadlines();
}
