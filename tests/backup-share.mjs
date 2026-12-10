import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve('vite'))('esbuild');
import { pathToFileURL } from 'node:url';
import { strict as assert } from 'node:assert';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = await mkdtemp(join(tmpdir(), 'organizeme-tests-'));
try {
  for (const name of ['backup', 'native-tools', 'demo-data']) {
    await build({entryPoints: [`src/lib/${name}.ts`], bundle: true, platform: 'node', format: 'esm', outfile: join(dir, `${name}.mjs`)});
  }
  const { parseBackup } = await import(pathToFileURL(join(dir, 'backup.mjs')));
  const { sharedLink } = await import(pathToFileURL(join(dir, 'native-tools.mjs')));
  const { createDemoData } = await import(pathToFileURL(join(dir, 'demo-data.mjs')));
  const demo = parseBackup(JSON.stringify(createDemoData()));
  assert.equal(demo.folders.length, 6);
  assert.ok(demo.folders.every(folder => folder.links.length === 5));
  assert.equal(new Set(demo.folders.flatMap(folder => folder.links.map(link => link.url))).size,30);
  const now = new Date().toISOString();
  const data = {folders: [{id:'inbox', name:'Inbox', parentId:null, createdAt:now, updatedAt:now, subfolders:[], links:[{id:'link',name:'Example',url:'https://example.com',createdAt:now,updatedAt:now,dueDate:now,reminderMinutes:15}]}],settings:{darkMode:false,email:null,syncEnabled:false,showNameInsteadOfEmail:false},relations:[]};
  assert.deepEqual(parseBackup(JSON.stringify(data)),data);
  const withProfile={...data,settings:{...data.settings,profileName:'Demo User',profilePhoto:'data:image/jpeg;base64,YQ=='}};
  assert.deepEqual(parseBackup(JSON.stringify(withProfile)),withProfile);
  assert.throws(()=>parseBackup(JSON.stringify({...data,settings:{...data.settings,profilePhoto:'https://example.com/photo.jpg'}})));
  const withNotes={...data,notes:[{id:'note-one',title:'Plan',text:'Apply for scholarship',color:'green',createdAt:now,updatedAt:now}]};
  assert.deepEqual(parseBackup(JSON.stringify(withNotes)),withNotes);
  assert.throws(()=>parseBackup(JSON.stringify({...withNotes,notes:[{...withNotes.notes[0],color:'invalid'}]})));
  assert.throws(() => parseBackup('{}'));
  assert.throws(() => parseBackup(JSON.stringify({...data, folders:[{name:'Broken'}]})));
  const invalid = structuredClone(data); invalid.folders[0].links[0].url = 'javascript:alert(1)';
  assert.throws(() => parseBackup(JSON.stringify(invalid)));
  assert.deepEqual(sharedLink('Check this: https://example.com/article', 'My article'), {url:'https://example.com/article',name:'My article'});
  assert.equal(sharedLink('No URL here'), null);
  assert.equal(sharedLink('javascript:alert(1)'), null);
  assert.equal(sharedLink('https://example.com').name, 'example.com');
  console.log('Backup round-trip, invalid backups, and shared-link parsing passed.');
} finally { await rm(dir, {recursive:true, force:true}); }
