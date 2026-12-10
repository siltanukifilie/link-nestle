import { loadEnv } from 'vite';
import { existsSync } from 'node:fs';
const target=process.argv[2] || 'web';
if(!['web','android','extension'].includes(target)) throw new Error('Choose web, android or extension.');
const env={...loadEnv(target==='android'?'mobile':target==='extension'?'extension':'production',process.cwd(),''),...process.env};
const gaps=[];
const httpsOrigin=value=>{try {const url=new URL(value);return url.protocol==='https:'&&url.origin===value&&!url.hostname.endsWith('.example')&&!url.hostname.endsWith('.example.com')&&url.hostname!=='example.com';}catch{return false;}};
if(env.VITE_ENABLE_DEMO==='true'||env.ORGANIZEME_ENABLE_DEMO==='true')gaps.push('Disable demo accounts.');
if(target==='web'&&(!env.APP_DOMAIN||env.APP_DOMAIN.includes('example.com')))gaps.push('Set APP_DOMAIN to the chosen production hostname.');
if(target!=='web'&&!httpsOrigin(env.VITE_ACCOUNT_SERVER))gaps.push('Set VITE_ACCOUNT_SERVER to the deployed HTTPS account server.');
if(target==='android') {
 for(const name of ['ANDROID_KEYSTORE_PATH','ANDROID_KEYSTORE_PASSWORD','ANDROID_KEY_ALIAS','ANDROID_KEY_PASSWORD'])if(!env[name])gaps.push(`Set ${name} securely.`);
 if(env.ANDROID_KEYSTORE_PATH&&!existsSync(env.ANDROID_KEYSTORE_PATH))gaps.push('The Android upload keystore file does not exist.');
}
if(target==='extension'&&!/^chrome-extension:\/\/[a-p]{32}$/.test(env.ORGANIZEME_EXTENSION_ORIGIN||''))gaps.push('Set ORGANIZEME_EXTENSION_ORIGIN and allow it in the API configuration.');
if(gaps.length){console.error('Release configuration still needs:\n'+gaps.map(s=>'- '+s).join('\n'));process.exitCode=1;}
else console.log(`Configuration checks passed for ${target}. Live HTTPS, device testing and operator/store review are still required.`);
