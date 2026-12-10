import { AccountSecurityDialog } from './AccountSecurityDialog';
import { EditProfileDialog, Profile } from './EditProfileDialog';
import { SupportMenuItems } from './SupportMenuItems';
import { isMobileApp } from '@/lib/mobile';
import { useState } from 'react';
import { User, Settings, LogIn, LogOut, UserRoundPen } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuItem } from './ui/dropdown-menu';
import { useAccount, signIn, signOut, requestAccount, deviceOnlyAccount } from '@/lib/account';
export function LocalAccountMenu({ onSettingsClick, profile, onProfileChange }: { onSettingsClick: () => void; profile: Profile; onProfileChange: (profile: Profile) => void }) {
 const account = useAccount();
 const [security,setSecurity]=useState<'password'|'delete'|'recover'|null>(null);
 const [editingProfile,setEditingProfile] = useState(false);
 const [open,setOpen] = useState(false), [register,setRegister] = useState(false), [busy,setBusy] = useState(false);
 const [email,setEmail] = useState(''), [password,setPassword] = useState(''), [message,setMessage] = useState('');
 return <><DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" aria-label="Open profile menu" className="gap-2 rounded-full">{account.user && profile.profilePhoto ? <img src={profile.profilePhoto} alt="" className="h-6 w-6 rounded-full object-cover"/> : <User className="h-5 w-5"/>}<span className="hidden sm:inline">Profile</span></Button></DropdownMenuTrigger>
 <DropdownMenuContent align="end" className="w-64"><DropdownMenuLabel><p className="truncate">{account.user ? profile.profileName || account.user.email : 'Guest profile'}</p><p className="text-xs font-normal text-muted-foreground">{account.user ? (deviceOnlyAccount ? 'Device-only account' : 'Synced account') : (isMobileApp ? 'Saved on this phone' : 'Saved in this browser')}</p></DropdownMenuLabel><DropdownMenuSeparator/>
 {account.user ? <DropdownMenuItem disabled={busy} onSelect={async()=>{setBusy(true);try{await signOut();}catch(error){setMessage((error as Error).message);setOpen(true);}finally{setBusy(false);}}}><LogOut className="h-4 w-4 mr-2"/>Sign out</DropdownMenuItem> : <DropdownMenuItem onSelect={()=>{setMessage('');setOpen(true);}}><LogIn className="h-4 w-4 mr-2"/>Sign in</DropdownMenuItem>}<DropdownMenuItem disabled={!account.user} onSelect={()=>setEditingProfile(true)}><UserRoundPen className="h-4 w-4 mr-2"/>Edit Profile</DropdownMenuItem>{account.user&&<><DropdownMenuItem onSelect={()=>setSecurity('password')}>Change password</DropdownMenuItem><DropdownMenuItem className="text-destructive" onSelect={()=>setSecurity('delete')}>Delete account</DropdownMenuItem></>}<DropdownMenuSeparator/><SupportMenuItems/><DropdownMenuSeparator/><DropdownMenuItem onSelect={onSettingsClick}><Settings className="h-4 w-4 mr-2"/>Settings</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
 {security&&<AccountSecurityDialog key={security} mode={security} onClose={()=>setSecurity(null)}/>}
 <EditProfileDialog open={editingProfile} onClose={()=>setEditingProfile(false)} profile={profile} onSave={onProfileChange}/>
 <Dialog open={open} onOpenChange={setOpen}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>{register?(deviceOnlyAccount ? 'Sign up' : 'Request an account'):'Sign in to OrganizeMe'}</DialogTitle><DialogDescription>{deviceOnlyAccount ? 'Local sign-up and sign-in on this phone. Each account has its own saved links. Email ownership is not verified. Links stay on this phone, and you sign in again after restarting the app.' : 'Account data is stored on the OrganizeMe server. New accounts require the owner’s manual approval.'}</DialogDescription></DialogHeader>
 <form className="space-y-4" onSubmit={async e=>{e.preventDefault();setBusy(true);setMessage('');try{if(register){const result=await requestAccount(email,password);setMessage(result.message);setPassword('');if(deviceOnlyAccount)setRegister(false);}else{await signIn(email,password);setOpen(false);setPassword('');}}catch(error){setMessage((error as Error).message);}finally{setBusy(false);}}}>
 <Label htmlFor="account-email">Email</Label><Input id="account-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
 <Label htmlFor="account-password">Password</Label><Input id="account-password" type="password" autoComplete={register?'new-password':'current-password'} minLength={12} maxLength={256} required value={password} onChange={e=>setPassword(e.target.value)}/><p className="text-xs text-muted-foreground">At least 12 characters. New server accounts are approved manually.</p>
 {message&&<p role="status" className="text-sm">{message}</p>}<Button className="w-full" disabled={busy}>{busy?'Please wait…':register?(deviceOnlyAccount ? 'Sign up' : 'Request account'):'Sign in'}</Button>
 <Button type="button" variant="link" className="h-auto whitespace-normal" disabled={busy} onClick={()=>{setRegister(!register);setMessage('');}}>{register?(deviceOnlyAccount ? 'Already registered? Sign in' : 'Already approved? Sign in'):(deviceOnlyAccount ? 'New here? Sign up' : 'New here? Request an account')}</Button>{!deviceOnlyAccount&&!register&&<Button type="button" variant="link" onClick={()=>{setOpen(false);setSecurity('recover');}}>Forgot password?</Button>}</form></DialogContent></Dialog></>;
}
