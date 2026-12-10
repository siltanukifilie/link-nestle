export function serverConfig(env = process.env) {
 const production = env.NODE_ENV === 'production';
 const origins = (env.ORGANIZEME_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean);
 if (production && (!origins.length || origins.some(value => {try {const u=new URL(value);return u.protocol!=='https:' || u.origin!==value;}catch{return true;}}))) {
  throw new Error('Production requires ORGANIZEME_ORIGINS with exact HTTPS origins (no trailing slash).');
 }
 if (production && env.ORGANIZEME_ENABLE_DEMO === 'true') throw new Error('Demo accounts are prohibited in production.');
 const nativeOrigins=(env.ORGANIZEME_NATIVE_ORIGINS || '').split(',').map(s=>s.trim()).filter(Boolean);
 if(nativeOrigins.some(value=>value!=='https://localhost' && !/^chrome-extension:\/\/[a-p]{32}$/.test(value))) throw new Error('Native origins must be https://localhost or exact Chrome extension origins.');
 return {production, origins, nativeOrigins, trustProxy:env.ORGANIZEME_TRUST_PROXY==='true', demo: !production && env.ORGANIZEME_ENABLE_DEMO === 'true'};
}
