import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Button } from './ui/button';
import { changePassword, deleteAccount, recoverAccount, useAccount, deviceOnlyAccount } from '@/lib/account';
export function AccountSecurityDialog({mode,onClose}:{mode:'password'|'delete'|'recover';onClose:()=>void}) {
 const account=useAccount();
 const [password,setPassword]=useState(''),[newPassword,setNewPassword]=useState(''),[email,setEmail]=useState(''),[code,setCode]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 const title=mode==='delete'?'Delete account':mode==='recover'?'Recover account':'Change password';
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>
 {mode==='delete'?'This permanently deletes your account and its folders, links, notes and profile. Export a backup first if you want to keep them. Existing backup copies are not erased by this action.':mode==='recover'?'Ask the account owner for a recovery code after verifying your identity. Codes expire after 30 minutes and can be used once.':'Changing your password signs you out. Server accounts are signed out on every device.'}
 </DialogDescription></DialogHeader>
 {done?<><p role="status">{mode==='delete'?'Account deleted.':'Password updated. Sign in with your new password.'}</p><Button onClick={onClose}>Done</Button></>:<form className="space-y-3" onSubmit={async event=>{event.preventDefault();setBusy(true);setError('');try{if(mode==='delete')await deleteAccount(password,email);else if(mode==='recover')await recoverAccount(email,code,newPassword);else await changePassword(password,newPassword);setPassword('');setNewPassword('');setCode('');setDone(true);}catch(e){setError(e instanceof Error?e.message:'Unable to complete request.');}finally{setBusy(false);}}}>
 {mode!=='password'&&<><Label htmlFor="security-email">{mode==='delete'?`Type ${account.user?.email} to confirm`:'Account email'}</Label><Input id="security-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></>}
 {mode==='recover'?<><Label htmlFor="recovery-code">Recovery code</Label><Input id="recovery-code" autoComplete="off" required maxLength={200} value={code} onChange={e=>setCode(e.target.value)}/></>:<><Label htmlFor="current-password">Current password</Label><Input id="current-password" type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={e=>setPassword(e.target.value)}/></>}
 {mode!=='delete'&&<><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={256} value={newPassword} onChange={e=>setNewPassword(e.target.value)}/><p className="text-xs text-muted-foreground">At least 12 characters.</p></>}
 {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
 <Button className="w-full" variant={mode==='delete'?'destructive':'default'} disabled={busy||(mode==='delete'&&email!==account.user?.email)||(mode==='recover'&&deviceOnlyAccount)}>{busy?'Please wait…':title}</Button>
 </form>}
 </DialogContent></Dialog>;
}
