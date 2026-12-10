// Runs only in the page the user explicitly chooses to save.
export function extractPage(linkUrl) {
  if (linkUrl) {
    const link = Array.from(document.querySelectorAll('a[href]')).find(a => a.href === linkUrl);
    return { url: linkUrl, name: (link?.innerText || link?.getAttribute('aria-label') || link?.title || '').trim().slice(0, 300), description: '' };
  }
  return {
    url: location.href,
    name: (document.querySelector('meta[property="og:title"]')?.content || document.title || '').trim().slice(0, 300),
    description: (document.querySelector('meta[name="description"]')?.content || document.querySelector('meta[property="og:description"]')?.content || '').trim().slice(0, 1000)
  };
}
export function webUrl(value) {
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : null; } catch { return null; }
}
export function addCapture(data, capture, folderId, newFolderName) {
  if (folderId === "inbox-default") folderId = ensureInbox(data).id;
  const url = webUrl(capture.url);
  if (!url || !capture.name.trim()) throw new Error('Enter a title and a valid http or https link.');
  const find = folders => {
    for (const folder of folders) { if (folder.id === folderId) return folder; const child = find(folder.subfolders); if (child) return child; }
  };
  const now = new Date().toISOString();
  let folder;
  if (newFolderName?.trim()) {
    folder = data.folders.find(f => f.name.toLowerCase() === newFolderName.trim().toLowerCase());
    if (!folder) {
      folder = { id: crypto.randomUUID(), name: newFolderName.trim(), parentId: null, links: [], subfolders: [], createdAt: now, updatedAt: now, isExpanded: true };
      data.folders.push(folder);
    }
  } else { folder = find(data.folders); }
  if (!folder) throw new Error('Choose a folder or create a new one.');
  if (folder.links.some(link => webUrl(link.url) === url)) throw new Error('This link is already saved in that folder.');
  folder.links.push({ reminderMinutes: capture.reminderMinutes, dueDate: capture.dueDate || null, id: crypto.randomUUID(), name: capture.name.trim(), url, description: capture.description.trim(), importance: ['low', 'normal', 'high'].includes(capture.importance) ? capture.importance : 'normal', createdAt: now, updatedAt: now });
  folder.updatedAt = now;
  return data;
}

export function ensureInbox(data) {
  let inbox = data.folders.find(folder => folder.name.trim().toLowerCase() === 'inbox');
  if (!inbox) {
    const now = new Date().toISOString();
    inbox = { id: crypto.randomUUID(), name: 'Inbox', parentId: null, links: [], subfolders: [], createdAt: now, updatedAt: now, isExpanded: true };
    data.folders.unshift(inbox);
  }
  return inbox;
}
