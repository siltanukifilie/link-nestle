import { loadEnv } from 'vite';
import { cp, copyFile, readFile, writeFile } from 'node:fs/promises';
const server=loadEnv('extension',process.cwd(),'VITE_').VITE_ACCOUNT_SERVER || '';
if(server && (new URL(server).protocol!=='https:' || new URL(server).origin!==server)) throw new Error('VITE_ACCOUNT_SERVER must be an HTTPS origin without a trailing slash.');
const manifest=JSON.parse(await readFile('extension/manifest.json','utf8'));
if(server) manifest.host_permissions=[`${server}/*`];
await writeFile('dist-extension/manifest.json',JSON.stringify(manifest,null,2));
await writeFile('dist-extension/account-config.js',`export const packagedAccountServer = ${JSON.stringify(server)};\n`);
await copyFile('extension/background.js', 'dist-extension/background.js');
await cp('extension/icons', 'dist-extension/icons', { recursive: true });
console.log('Chrome extension ready in dist-extension');

for (const file of ['account-api.js', 'capture.js', 'reminders.js', 'deadlines.js', 'popup.html', 'popup.js', 'popup.css']) await copyFile(`extension/${file}`, `dist-extension/${file}`);
