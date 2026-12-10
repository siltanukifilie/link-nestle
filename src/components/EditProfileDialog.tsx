import { useEffect, useRef, useState } from 'react';
import { User } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from './ui/dropdown-menu';
export type Profile = {profileName?: string; profilePhoto?: string};
export function EditProfileDialog({open,onClose,profile,onSave}:{open:boolean;onClose:()=>void;profile:Profile;onSave:(profile:Profile)=>void}) {
 const pictureInput=useRef<HTMLInputElement>(null);
 const [name,setName]=useState(''),[photo,setPhoto]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(false);
 useEffect(()=>{if(open){setName(profile.profileName || '');setPhoto(profile.profilePhoto || '');setError('');}},[open,profile.profileName,profile.profilePhoto]);
 async function choose(file?:File) {
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){setError('Choose a JPG, PNG, or WebP picture smaller than 10 MB.');return;}
  setLoading(true);setError('');
  const url=URL.createObjectURL(file);
  try {
   const img=new Image();img.src=url;await img.decode();
   const canvas=document.createElement('canvas');canvas.width=192;canvas.height=192;
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error();
   const size=Math.min(img.naturalWidth,img.naturalHeight);
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,192,192);
   ctx.drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,192,192);
   setPhoto(canvas.toDataURL('image/jpeg',0.85));
  }catch{setError('This picture could not be opened. Please choose another.');}
  finally{URL.revokeObjectURL(url);setLoading(false);}
 }
 return <Dialog open={open} onOpenChange={value=>{if(!value&&!loading)onClose();}}><DialogContent className="sm:max-w-md" aria-describedby={undefined}>
  <DialogHeader><DialogTitle>Edit Profile</DialogTitle></DialogHeader>
  <form className="space-y-4" onSubmit={e=>{e.preventDefault();onSave({profileName:name.trim(),profilePhoto:photo});onClose();}}>
   <div className="flex justify-center"><DropdownMenu><DropdownMenuTrigger asChild><button type="button" disabled={loading} aria-label="Change profile picture" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50">{photo?<img src={photo} alt="Profile" className="h-20 w-20 rounded-full object-cover"/>:<User className="h-20 w-20 rounded-full bg-muted p-4"/>}</button></DropdownMenuTrigger><DropdownMenuContent align="center"><DropdownMenuItem onSelect={()=>pictureInput.current?.click()}>Replace image</DropdownMenuItem><DropdownMenuItem disabled={!photo} onSelect={()=>{setPhoto('');setError('');}}>Remove image</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div>
   <input ref={pictureInput} hidden type="file" accept="image/jpeg,image/png,image/webp" disabled={loading} onChange={e=>{void choose(e.target.files?.[0]);e.target.value='';}}/>
   <div className="space-y-2"><Label htmlFor="profile-name">Name</Label><Input id="profile-name" autoComplete="name" maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></div>
   {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
   <div className="flex justify-end gap-2"><Button disabled={loading}>{loading?'Preparing picture…':'Save'}</Button></div>
  </form>
 </DialogContent></Dialog>;
}
