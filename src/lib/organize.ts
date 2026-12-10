import type { FolderItem, LinkItem } from './storage';
import { webUrl } from '../../extension/capture.js';
export type SortOrder = 'original'|'title'|'newest'|'deadline'|'importance';
export function allFolders(folders:FolderItem[],path=''): {folder:FolderItem;path:string}[] {return folders.flatMap(folder=>{const name=path?`${path} / ${folder.name}`:folder.name;return [{folder,path:name},...allFolders(folder.subfolders,name)];});}
export function sortFolders(folders:FolderItem[],order:SortOrder):FolderItem[] {
 const date=(value:unknown,fallback:number)=>{if(!value)return fallback;const n=new Date(value as string).getTime();return Number.isFinite(n)?n:fallback;};
 const compare=(a:LinkItem,b:LinkItem)=>order==='title'?a.name.localeCompare(b.name):order==='newest'?date(b.createdAt,0)-date(a.createdAt,0):order==='deadline'?date(a.dueDate,Infinity)-date(b.dueDate,Infinity):order==='importance'?({high:0,normal:1,low:2}[a.importance||'normal']-({high:0,normal:1,low:2}[b.importance||'normal'])):0;
 const result=folders.map(f=>({...f,links:[...f.links].sort(compare),subfolders:sortFolders(f.subfolders,order)}));
 if(order==='title')result.sort((a,b)=>a.name.localeCompare(b.name));
 if(order==='newest')result.sort((a,b)=>date(b.createdAt,0)-date(a.createdAt,0));
 return result;
}
export function editLink(folders:FolderItem[],link:LinkItem,destination:string):FolderItem[] {
 const target=allFolders(folders).find(f=>f.folder.id===destination)?.folder;
 if(!target)throw new Error('Choose an existing folder.');
 if(target.links.some(l=>l.id!==link.id&&webUrl(l.url)===webUrl(link.url)))throw new Error('This link is already saved in that folder.');
 const map=(items:FolderItem[]):FolderItem[]=>items.map(f=>({...f,links:f.id===destination?(f.links.some(l=>l.id===link.id)?f.links.map(l=>l.id===link.id?link:l):[...f.links,link]):f.links.filter(l=>l.id!==link.id),subfolders:map(f.subfolders)}));
 return map(folders);
}
export function bulkLinks(folders:FolderItem[],ids:Set<string>,action:'delete'|'move'|'importance',value:string):FolderItem[] {
 const selected=allFolders(folders).flatMap(f=>f.folder.links).filter(l=>ids.has(l.id));
 if(action==='move') {
  const target=allFolders(folders).find(f=>f.folder.id===value)?.folder;
  if(!target)throw new Error('Choose a destination folder.');
  const urls=new Set(target.links.filter(l=>!ids.has(l.id)).map(l=>webUrl(l.url)));
  for(const link of selected){const url=webUrl(link.url);if(urls.has(url))throw new Error('Move cancelled: duplicate links would be created in this folder.');urls.add(url);}
 }
 const map=(items:FolderItem[]):FolderItem[]=>items.map(f=>({...f,links:action==='importance'?f.links.map(l=>ids.has(l.id)?{...l,importance:value as LinkItem['importance'],updatedAt:new Date()}:l):[...f.links.filter(l=>!ids.has(l.id)),...(action==='move'&&f.id===value?selected.map(l=>({...l,updatedAt:new Date()})):[])],subfolders:map(f.subfolders)}));
 return map(folders);
}
