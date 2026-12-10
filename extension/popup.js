import { accountRequest } from './account-api.js';
let accountUser = null;
import { extractPage, webUrl, addCapture, ensureInbox } from './capture.js';
const $ = id => document.getElementById(id);
const key = 'link-organizer-data';
const empty = () => ({ folders: [], settings: { darkMode: false, email: null, syncEnabled: false, showNameInsteadOfEmail: false } });
const read = () => JSON.parse(localStorage.getItem(key) || 'null') || empty();
function status(message, error = false) { $('status').textContent = message; $('status').className = error ? 'error' : ''; }
function folderChoice() { $('new-folder-wrap').hidden = $('folder').value !== 'new'; $('new-folder').required = $('folder').value === 'new'; }
async function init() {
  let data;
  if (localStorage.getItem('organizeme-account-token')) {
    const { user } = await accountRequest('/session');
    if (!user) throw new Error('Your session expired. Open the organizer and sign in again.');
    accountUser = user;
    data = (await accountRequest('/data')).data;
  } else { data = read(); }
  const inbox = ensureInbox(data);
  function options(folders, prefix = '') {
    for (const folder of folders) {
      $('folder').add(new Option(prefix + folder.name, folder === inbox ? 'inbox-default' : folder.id));
      options(folder.subfolders, prefix + folder.name + ' / ');
    }
  }
  options(data.folders);
  $('folder').add(new Option('+ New folder', 'new'));
  $('folder').value = 'inbox-default';
  folderChoice();
  let capture = {};
  if (location.hash.length > 1) {
    capture = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
    $('hint').textContent = 'Review the link details, choose a folder, and save. Linked pages may need a title or description added manually.';
  } else {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (webUrl(tab?.url)) {
      capture = { url: tab.url, name: tab.title || '', description: '' };
      try {
        const results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: extractPage, args: [null] });
        if (results[0]?.result) capture = results[0].result;
      } catch { /* Use tab title and URL if page access is restricted. */ }
      $('hint').textContent = 'Page details filled in. Review them and choose where to save.';
    } else { $('hint').textContent = 'Open a website to capture its details, or paste a link below.'; }
  }
  $('name').value = capture.name || '';
  $('url').value = capture.url || '';
  $('description').value = capture.description || '';
  $('save').disabled = false;
}
$('folder').addEventListener('change', folderChoice);
$('save-form').addEventListener('submit', async event => {
  event.preventDefault();
  $('save').disabled = true;
  try {
    await navigator.locks.request('organizeme-data', async () => {
      const current = accountUser ? await accountRequest('/data') : null;
      const data = addCapture(current ? current.data : read(), { name: $('name').value, url: $('url').value, description: $('description').value, importance: $('importance').value, reminderMinutes: $('notification').value === 'off' ? null : $('notification').value === 'default' ? undefined : Number($('notification').value), dueDate: $('deadline').value ? new Date($('deadline').value).toISOString() : null }, $('folder').value, $('folder').value === 'new' ? $('new-folder').value : null);
      if (accountUser) await accountRequest('/data', { method: 'PUT', body: JSON.stringify({ data, version: current.version }) });
      else localStorage.setItem(key, JSON.stringify(data));
    });
    const latest = accountUser ? (await accountRequest('/data')).data : read();
    try {
      const result = await chrome.runtime.sendMessage({ type: 'sync-deadlines', folders: latest.folders, enabled: !!latest.settings.deadlineReminders, lead: latest.settings.deadlineLeadMinutes || 30 });
      if (result?.error) throw new Error(result.error);
      status('Saved! Your link is ready in OrganizeMe.');
    } catch { status('Link saved, but the deadline reminder could not be scheduled. Open the organizer and check Settings.', true); }
    $('save').textContent = 'Saved ✓';
  } catch (error) { status(error.message || 'Could not save. Please try again.', true); $('save').disabled = false; }
});
$('open').addEventListener('click', async () => {
  const url = chrome.runtime.getURL('index.html');
  const tabs = await chrome.tabs.query({ url: `${url}*` });
  if (tabs.length) {
    await chrome.tabs.update(tabs[0].id, { active: true });
    await chrome.windows.update(tabs[0].windowId, { focused: true });
  } else { await chrome.tabs.create({ url }); }
});
init().catch(error => { status(error.message || 'Could not load saved folders. Open your organizer to check your data.', true); console.error(error); });
