import { packagedAccountServer } from './account-config.js';
const extension = location.protocol === 'chrome-extension:';
const configured = import.meta.env?.VITE_ACCOUNT_SERVER || packagedAccountServer;
if (configured && (new URL(configured).protocol !== 'https:' || new URL(configured).origin !== configured)) throw new Error('Account server must be an HTTPS origin without a path.');
export const hostedAccounts = Boolean(configured);
const base = configured || (extension ? 'http://127.0.0.1:8787' : '');
export const accountServerId=base || location.origin;
const remoteClient = extension || (configured && location.origin !== configured);
// Android sessions stay in memory. Restarting the app requires signing in again.
let memoryToken = null;
const tokenKey = `organizeme-account-token:${base}`;
export function clearAccountToken() {
 memoryToken = null;
 if (extension) { localStorage.removeItem(tokenKey); localStorage.removeItem('organizeme-account-token'); }
}
export async function accountRequest(path, options = {}) {
 const token = extension ? localStorage.getItem(tokenKey) : memoryToken;
 let response;
 try {
  response = await fetch(`${base}/api${path}`, { ...options, signal: options.signal || AbortSignal.timeout(30000), credentials: remoteClient ? 'omit' : 'include', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
 } catch { throw new Error('Cannot reach the account server. Check your connection and retry.'); }
 let body;
 try { body = await response.json(); } catch { throw new Error('The account server is unavailable.'); }
 if (!response.ok) { const error=new Error(body.error || 'Request failed.'); error.status=response.status; throw error; }
 if (body.token) { if(extension) localStorage.setItem(tokenKey, body.token); else memoryToken=body.token; }
 return body;
}
export async function accountLogout() {
 await accountRequest('/logout', { method: 'POST', body: '{}' });
 clearAccountToken();
}
