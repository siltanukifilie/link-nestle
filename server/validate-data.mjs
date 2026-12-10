// Bound recursive work and reject unsafe URLs/duplicate IDs before persisting data.
export function validData(data) {
 if (!data || typeof data!=='object' || !Array.isArray(data.folders) || !data.settings || typeof data.settings!=='object' || Array.isArray(data.settings) || !Array.isArray(data.relations)) return false;
 const ids=new Set(); let count=0;
 const id=value=>typeof value==='string' && value.length>0 && value.length<=200 && !ids.has(value) && (ids.add(value),true);
 const text=(value,max)=>typeof value==='string' && value.length<=max;
 const web=value=>{try {return text(value,8192) && ['http:','https:'].includes(new URL(value).protocol);} catch {return false;}};
 const visit=(folders,depth=0)=>{
  if(depth>30 || folders.length>20000) return false;
  for(const f of folders){
   if(++count>20000 || !f || !id(f.id) || !text(f.name,1000) || !Array.isArray(f.links) || !Array.isArray(f.subfolders)) return false;
   for(const l of f.links) if(++count>20000 || !l || !id(l.id) || !text(l.name,2000) || !web(l.url) || (l.importance!==undefined && !['low','normal','high'].includes(l.importance))) return false;
   if(!visit(f.subfolders,depth+1)) return false;
  }
  return true;
 };
 if(!visit(data.folders)) return false;
 if(data.notes!==undefined && (!Array.isArray(data.notes) || data.notes.length>10000 || data.notes.some(n=>!n || !id(n.id) || !text(n.title,200) || !text(n.text,100000) || !['yellow','green','blue','pink','purple'].includes(n.color)))) return false;
 if(data.relations.length>20000) return false;
 const {profileName,profilePhoto}=data.settings;
 return (profileName===undefined || text(profileName,80)) && (profilePhoto===undefined || (text(profilePhoto,100000) && (profilePhoto==='' || /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(profilePhoto))));
}
