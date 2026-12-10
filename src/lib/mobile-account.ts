import { DEMO_EMAIL, createDemoData } from './demo-data';
import demoCredential from '../data/demo-credential.json';
import { Preferences } from '@capacitor/preferences';
import type { AccountData } from './account';

const LEGACY_KEY = 'organizeme-test-account-v1';
const accountKey = (email: string) => `organizeme-account-v2:${encodeURIComponent(emailKey(email))}`;
const ITERATIONS = 600000;
const demoEnabled = import.meta.env.VITE_ENABLE_DEMO === 'true';
type RecordData = { id: string; email: string; salt: number[]; verifier: number[]; data: AccountData; demoSeeded?: boolean };
let active: RecordData | null = null;
let failures = 0;
let retryAt = 0;
const emailKey = (email: string) => email.trim().toLowerCase();
async function derive(password: string, salt: number[]) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return Array.from(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt:new Uint8Array(salt), iterations:ITERATIONS}, key, 256)));
}
async function read(email: string): Promise<RecordData | null> {
  const { value } = await Preferences.get({key:accountKey(email)});
  if (value) return JSON.parse(value);
  const legacy = await Preferences.get({key:LEGACY_KEY});
  if (!legacy.value) return null;
  const record: RecordData = JSON.parse(legacy.value);
  return record.email === emailKey(email) ? record : null;
}
const blankData = (): AccountData => ({folders:[],relations:[],settings:{darkMode:false,email:null,syncEnabled:false,showNameInsteadOfEmail:false}});
function demoRecord(): RecordData {
  return {id:crypto.randomUUID(), email:DEMO_EMAIL, ...demoCredential, data:blankData()};
}
function seedDemo(record: RecordData) {
  if (!demoEnabled || record.email !== DEMO_EMAIL || record.demoSeeded) return;
  const sample = createDemoData();
  const ids = new Set(record.data.folders.map(folder => folder.id));
  record.data = {...record.data, folders:[...record.data.folders,...sample.folders.filter(folder => !ids.has(folder.id))]};
  record.demoSeeded = true;
}
async function store(record: RecordData) {
  await Preferences.set({key:accountKey(record.email),value:JSON.stringify(record)});
}
export async function createMobileAccount(email: string, password: string) {
  email = emailKey(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  if (password.length < 12 || password.length > 256) throw new Error('Use a password between 12 and 256 characters.');
  if (await read(email)) throw new Error('This email is already registered on this phone. Sign in instead.');
  if (demoEnabled && email === DEMO_EMAIL) {
    const actual = await derive(password, demoCredential.salt);
    if (actual.some((value, i) => value !== demoCredential.verifier[i])) throw new Error('Use the supplied demo password for this demo account.');
    const demo = demoRecord(); seedDemo(demo); await store(demo);
    return {message:'Demo account is ready. Sign in to see your folders.'};
  }
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)));
  const record: RecordData = {id:crypto.randomUUID(), email, salt, verifier:await derive(password,salt), data:{folders:[],relations:[],settings:{darkMode:false,email:null,syncEnabled:false,showNameInsteadOfEmail:false}}};
  await store(record);
  return {message:'Test account created on this phone. Sign in with your email and password.'};
}
export async function loginMobileAccount(email: string, password: string) {
  if (Date.now() < retryAt) throw new Error('Too many attempts. Please wait 30 seconds.');
  email = emailKey(email);
  if (password.length > 256) throw new Error('Email or password is incorrect.');
  const record = await read(email) || (demoEnabled && email === DEMO_EMAIL ? demoRecord() : null);
  const actual = await derive(password, record?.salt || new Array(16).fill(0));
  let difference = 0;
  for (let i=0;i<32;i++) difference |= actual[i] ^ (record?.verifier[i] ?? 0);
  if (!record || record.email !== emailKey(email) || difference !== 0) {
    if (++failures >= 5) {retryAt = Date.now()+30000; failures=0;}
    throw new Error('Email or password is incorrect.');
  }
  failures = 0;
  seedDemo(record);
  await store(record);
  active = record;
  return {user:{id:record.id,email:record.email},data:record.data};
}
export async function saveMobileAccount(data: AccountData) {
  if (!active) throw new Error('Please sign in again.');
  const updated = {...active,data};
  await store(updated);
  active = updated;
}
export function logoutMobileAccount() { active = null; }

async function verifyActive(password:string) {
 if(!active) throw new Error('Please sign in again.');
 const current=active;
 await loginMobileAccount(current.email,password);
 return current;
}
export async function changeMobilePassword(password:string,newPassword:string) {
 if(newPassword.length<12 || newPassword.length>256) throw new Error('Use a password of 12–256 characters.');
 const record=await verifyActive(password);
 const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)));
 await store({...record,salt,verifier:await derive(newPassword,salt)});
 const legacy=await Preferences.get({key:LEGACY_KEY});
 if(legacy.value && JSON.parse(legacy.value).email===record.email) await Preferences.remove({key:LEGACY_KEY});
 active=null;
}
export async function deleteMobileAccount(password:string,confirmEmail:string) {
 if(!active || confirmEmail!==active.email) throw new Error('Type your account email to confirm.');
 const record=await verifyActive(password);
 await Preferences.remove({key:accountKey(record.email)});
 const legacy=await Preferences.get({key:LEGACY_KEY});
 if(legacy.value && JSON.parse(legacy.value).email===record.email) await Preferences.remove({key:LEGACY_KEY});
 active=null;
}
