import { useState } from 'react';
import { Plus, ArrowLeft, Trash2, StickyNote, Search, LayoutGrid, List } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import type { NoteItem } from '@/lib/storage';
import { useToast } from '@/hooks/use-toast';

const colors = {yellow:'bg-amber-100 text-amber-950',green:'bg-emerald-100 text-emerald-950',blue:'bg-sky-100 text-sky-950',pink:'bg-rose-100 text-rose-950',purple:'bg-violet-100 text-violet-950'};
export function NotesDialog({open,onClose,notes,onChange}:{open:boolean;onClose:()=>void;notes:NoteItem[];onChange:(notes:NoteItem[])=>void}) {
 const [draft,setDraft] = useState<NoteItem|null>(null);
 const [query,setQuery] = useState('');
 const [searchOpen,setSearchOpen] = useState(false);
 const [view,setView] = useState<'grid'|'list'>('list');
 const {toast} = useToast();
 const leave = () => {
  if(draft && !window.confirm('Discard the open note draft?')) return;
  setDraft(null); onClose();
 };
 const save = () => {
  if(!draft || (!draft.title.trim() && !draft.text.trim())) {toast({title:'Write a title or a note first'});return;}
  const next = {...draft,title:draft.title.trim() || 'Untitled note',updatedAt:new Date().toISOString()};
  onChange([next,...notes.filter(note=>note.id!==next.id)]);
  setDraft(null);toast({title:'Note saved'});
 };
 return <Dialog open={open} onOpenChange={value=>{if(!value)leave();}}><DialogContent className="sm:max-w-2xl">
  <DialogHeader><DialogTitle className="flex items-center gap-2"><StickyNote className="h-5 w-5"/>My Note</DialogTitle></DialogHeader>
  {draft ? <div className="space-y-4">
   <Button variant="ghost" onClick={()=>{if(window.confirm('Discard the open note draft?'))setDraft(null);}}><ArrowLeft className="mr-2 h-4 w-4"/>All notes</Button>
   <div className="flex flex-wrap gap-2" role="group" aria-label="Note color">{Object.entries(colors).map(([color,style])=><button key={color} type="button" aria-label={`${color} note`} aria-pressed={draft.color===color} onClick={()=>setDraft({...draft,color:color as NoteItem['color']})} className={`h-10 w-10 rounded-full border-2 ${style} ${draft.color===color?'border-foreground ring-2 ring-offset-2 ring-primary':'border-transparent'}`}/>)}</div>
   <div className={`rounded-xl p-4 space-y-3 ${colors[draft.color]}`}>
    <Label htmlFor="note-title">Title</Label><Input id="note-title" className="bg-white/70 text-slate-950" maxLength={200} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/>
    <Label htmlFor="note-text">Note</Label><Textarea id="note-text" className="min-h-48 bg-white/70 text-slate-950" maxLength={100000} value={draft.text} onChange={e=>setDraft({...draft,text:e.target.value})} placeholder="Write your ideas, reminders, or plans…"/>
   </div>
   <div className="flex justify-between gap-2">
    {notes.some(note=>note.id===draft.id) ? <Button variant="outline" onClick={()=>{if(window.confirm('Delete this note?')){onChange(notes.filter(note=>note.id!==draft.id));setDraft(null);toast({title:'Note deleted'});}}}><Trash2 className="mr-2 h-4 w-4"/>Delete</Button> : <span/>}
    <Button onClick={save}>Save note</Button>
   </div>
  </div> : <div className="space-y-4">
   <div className="flex items-center gap-2"><Button onClick={()=>setDraft({id:crypto.randomUUID(),title:'',text:'',color:'yellow',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()})}><Plus className="h-4 w-4 mr-1"/>New note</Button><div className="ml-auto flex items-center gap-1"><Button variant={view==='grid'?'secondary':'ghost'} size="icon" aria-label="Grid view" aria-pressed={view==='grid'} title="Grid view" onClick={()=>setView('grid')}><LayoutGrid className="h-5 w-5"/></Button><Button variant={view==='list'?'secondary':'ghost'} size="icon" aria-label="List view" aria-pressed={view==='list'} title="List view" onClick={()=>setView('list')}><List className="h-5 w-5"/></Button><Button variant="ghost" size="icon" aria-label="Search notes" aria-expanded={searchOpen} aria-controls="notes-search" title="Search notes" onClick={()=>{setSearchOpen(!searchOpen);if(searchOpen)setQuery('');}}><Search className="h-5 w-5"/></Button></div></div>
   {searchOpen && <Input id="notes-search" autoFocus aria-label="Search notes" placeholder="Search notes…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setQuery('');setSearchOpen(false);}}}/>}
   {notes.length===0 && <p className="py-8 text-center text-muted-foreground">Your ideas belong here. Create your first colorful note.</p>}
   <div className={view==='grid'?'grid grid-cols-2 gap-3':'flex flex-col gap-2'}>{notes.filter(note=>`${note.title} ${note.text}`.toLowerCase().includes(query.toLowerCase())).map(note=><button key={note.id} onClick={()=>setDraft({...note})} className={`min-w-0 rounded-xl p-4 text-left shadow-sm border ${colors[note.color]}`}><span className="block font-semibold truncate">{note.title}</span></button>)}</div>
   {notes.length>0 && !notes.some(note=>`${note.title} ${note.text}`.toLowerCase().includes(query.toLowerCase())) && <p className="text-muted-foreground text-center py-6">No notes found.</p>}
  </div>}
 </DialogContent></Dialog>;
}
