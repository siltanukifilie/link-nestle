import { createMobileAccount, loginMobileAccount, saveMobileAccount, logoutMobileAccount, deleteMobileAccount, changeMobilePassword } from './mobile-account';
import { isMobileApp } from './mobile';
import { useSyncExternalStore } from 'react';
import { accountRequest, accountLogout, clearAccountToken, hostedAccounts, accountServerId } from '../../extension/account-api.js';
import type { AppData } from './storage';
import type { LinkRelation } from '@/components/LinkRelationDialog';
export const deviceOnlyAccount = isMobileApp && !hostedAccounts;
export type AccountData = AppData & { relations: LinkRelation[] };
type Snapshot = { ready: boolean; user: { id: string; email: string } | null; data: AccountData | null; error: string; saving: boolean };
let snapshot: Snapshot = { ready: false, user: null, data: null, error: '', saving: false };
let version = 0;
let persisted = '';
let generation = 0;
let refreshing = false;
const draftKey=(id:string)=>`organizeme-unsaved:${accountServerId}:${id}`;
function persistDraft(data:AccountData) {
 if(snapshot.user && !deviceOnlyAccount) localStorage.setItem(draftKey(snapshot.user.id),JSON.stringify({version,data}));
}
function clearDraft() {if(snapshot.user && !deviceOnlyAccount)localStorage.removeItem(draftKey(snapshot.user.id));}
let pending: AccountData | null = null;
let timer: ReturnType<typeof setTimeout>;
let chain = Promise.resolve();
const listeners = new Set<() => void>();
const emit = (value: Partial<Snapshot>) => { snapshot = { ...snapshot, ...value }; listeners.forEach(fn => fn()); };
export const useAccount = () => useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn); }, () => snapshot);
export function reviveData<T>(value: T): T {
  return JSON.parse(JSON.stringify(value), (key, item) => ['createdAt', 'updatedAt', 'dueDate'].includes(key) && typeof item === 'string' ? new Date(item) : item);
}
async function loadAccount(user: Snapshot['user']) {
  const result = await accountRequest('/data');
  version = result.version;
  persisted = JSON.stringify(result.data);
  const draft=user ? localStorage.getItem(draftKey(user.id)) : null;
  if(draft){
    const saved=JSON.parse(draft);
    if(!saved.data || !Array.isArray(saved.data.folders) || !Array.isArray(saved.data.relations) || !Number.isInteger(saved.version)) throw new Error('Unsaved account data could not be read. Preserve browser storage before recovering it.');
    if(JSON.stringify(saved.data)!==persisted){version=saved.version;pending=reviveData(saved.data);emit({user,data:pending,ready:true,error:'Recovered unsaved edits. Retry save, or export a backup before loading the server copy.',saving:false});return;}
    localStorage.removeItem(draftKey(user.id));
  }
  emit({ user, data: reviveData(result.data), ready: true, error: '' });
}
export async function initAccount() {
  if (deviceOnlyAccount) { emit({ ready: true }); return; }
  try { const { user } = await accountRequest('/session'); if (user) await loadAccount(user); else emit({ ready: true }); }
  catch (error) { emit({ ready: true, error: error instanceof Error ? error.message : 'Database unavailable.' }); }
}
export async function signIn(email: string, password: string) {
  if (deviceOnlyAccount) { const result = await loginMobileAccount(email, password); emit({user:result.user, data:reviveData(result.data), ready:true, error:''}); return; }
  const { user } = await accountRequest('/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  await loadAccount(user);
}
export async function requestAccount(email: string, password: string) {
  if (deviceOnlyAccount) return createMobileAccount(email, password);
  return accountRequest('/register', { method: 'POST', body: JSON.stringify({ email, password }) });
}
export function saveAccount(data: AccountData) {
  if (JSON.stringify(data) === persisted && !pending) return;
  generation++;
  pending = data;
  try {persistDraft(data);} catch {emit({error:'Could not preserve unsaved edits on this device. Keep the app open until saving completes.'});}
  emit({ saving: true });
  clearTimeout(timer);
  timer = setTimeout(() => { flushAccount().catch(() => {}); }, 400);
}
export function flushAccount() {
  clearTimeout(timer);
  chain = chain.catch(() => {}).then(async () => {
    while (pending && snapshot.user) {
      const data = pending; pending = null;
      try {
        if (deviceOnlyAccount) { await saveMobileAccount(data); persisted=JSON.stringify(data); emit({error:''}); continue; }
        const result = await accountRequest('/data', { method: 'PUT', body: JSON.stringify({ data, version }) });
        version = result.version; persisted=JSON.stringify(data);
        if(pending) persistDraft(pending); else clearDraft();
        emit({ error: '' });
      } catch (error) { pending = pending || data; emit({ saving: false, error: error instanceof Error ? error.message : 'Changes not saved.' }); throw error; }
    }
    emit({ saving: false });
  });
  return chain;
}
export async function signOut() {
  await flushAccount();
  if (deviceOnlyAccount) logoutMobileAccount(); else await accountLogout();
  pending = null;
  persisted = ''; generation++;
  emit({ ready: true, user: null, data: null, error: '', saving: false });
}
window.addEventListener('beforeunload', event => {
  if (snapshot.user && (pending || snapshot.saving)) { event.preventDefault(); event.returnValue = ''; }
});

export async function refreshAccount(discard = false) {
  if(deviceOnlyAccount || !snapshot.user || refreshing) return;
  if(!discard && (pending || snapshot.saving)) return;
  if(discard) {clearTimeout(timer);await chain.catch(()=>{});}
  const current=generation, user=snapshot.user;
  refreshing=true;
  try {
    const result=await accountRequest('/data');
    if(current!==generation || snapshot.user?.id!==user.id || (!discard && pending)) return;
    if(result.version!==version || discard) {
      if(discard) {clearDraft();pending=null;generation++;}
      version=result.version; persisted=JSON.stringify(result.data);
      emit({data:reviveData(result.data),error:'',saving:false});
    }
  } catch(error) {emit({error:error instanceof Error ? error.message : 'Unable to refresh account.'});}
  finally {refreshing=false;}
}
export async function changePassword(password:string,newPassword:string) {
 await flushAccount();
 if(deviceOnlyAccount) await changeMobilePassword(password,newPassword);
 else await accountRequest('/account/password',{method:'POST',body:JSON.stringify({password,newPassword})});
 clearDraft();clearAccountToken();logoutMobileAccount();pending=null;persisted='';generation++;
 emit({ready:true,user:null,data:null,error:'',saving:false});
}
export async function deleteAccount(password:string,confirmEmail:string) {
 await flushAccount();
 if(deviceOnlyAccount) await deleteMobileAccount(password,confirmEmail);
 else await accountRequest('/account/delete',{method:'POST',body:JSON.stringify({password,confirmEmail})});
 clearDraft();clearAccountToken();logoutMobileAccount();pending=null;persisted='';generation++;
 emit({ready:true,user:null,data:null,error:'',saving:false});
}
export async function recoverAccount(email:string,code:string,password:string) {
 if(deviceOnlyAccount) throw new Error('Device-only accounts cannot use server recovery. Restore an exported backup into a new account.');
 return accountRequest('/recover',{method:'POST',body:JSON.stringify({email,code,password})});
}
setInterval(()=>{if(document.visibilityState==='visible') void refreshAccount();},30000);
window.addEventListener('focus',()=>{void refreshAccount();});
window.addEventListener('online',()=>{if(pending) void flushAccount().catch(()=>{});else void refreshAccount();});
