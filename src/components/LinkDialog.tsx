import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FolderItem, LinkItem } from '@/lib/storage';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { Calendar as CalendarIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Link2, ExternalLink } from 'lucide-react';

interface LinkDialogProps {
  open: boolean;
  onClose: () => void | Promise<void>;
  onSave: (name: string, url: string, folderId: string, dueDate?: Date | null, importance?: LinkItem['importance'], description?: string, reminderMinutes?: number | null) => void;
  link?: LinkItem | null;
  draft?: {name: string; url: string};
  folderId?: string;
  folders: FolderItem[];
}

const flattenFolders = (folders: FolderItem[]): Array<{ id: string; name: string; path: string }> => {
  const result: Array<{ id: string; name: string; path: string }> = [];
  
  const traverse = (items: FolderItem[], path: string = '') => {
    items.forEach(item => {
      const currentPath = path ? `${path} / ${item.name}` : item.name;
      result.push({ id: item.id, name: item.name, path: currentPath });
      traverse(item.subfolders, currentPath);
    });
  };
  
  traverse(folders);
  return result;
};

const isValidUrl = (url: string): boolean => {
  try {
    const parsedUrl = new URL(url.startsWith('http') ? url : `https://${url}`);
    return ['http:', 'https:'].includes(parsedUrl.protocol);
  } catch {
    return false;
  }
};

const normalizeUrl = (url: string): string => {
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    return `https://${url}`;
  }
  return url;
};


export const LinkDialog: React.FC<LinkDialogProps> = ({
  open,
  onClose,
  onSave,
  link,
  draft,
  folderId,
  folders,
}) => {
  const [importance, setImportance] = useState<LinkItem['importance']>('normal');
  const [description, setDescription] = useState('');
  const [reminder, setReminder] = useState('default');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState('');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; url?: string; folder?: string }>({});
  const { toast } = useToast();

  const isEditing = !!link;
  const flatFolders = flattenFolders(folders);

  useEffect(() => {
    if (open) {
      setImportance(link?.importance || 'normal');
      setDescription(link?.description || '');
      setReminder(link?.reminderMinutes === null ? 'off' : link?.reminderMinutes === undefined ? 'default' : String(link.reminderMinutes));
      setName(link?.name || draft?.name || '');
      setUrl(link?.url || draft?.url || '');
      setSelectedFolderId(folderId || '');
      setDueDate(link?.dueDate ? new Date(link.dueDate) : null);
      setErrors({});setSaveError('');
    }
  }, [open, link, folderId, draft]);

  const validateForm = (): boolean => {
    const newErrors: { name?: string; url?: string; folder?: string } = {};

    if (!name.trim()) {
      newErrors.name = 'Link name is required';
    }

    if (!url.trim()) {
      newErrors.url = 'URL is required';
    } else if (!isValidUrl(url)) {
      newErrors.url = 'Please enter a valid URL';
    }

    if (!selectedFolderId) {
      newErrors.folder = 'Please select a folder';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const [saving,setSaving] = useState(false);
  const [saveError,setSaveError] = useState('');
  const handleSave = async () => {
    if(saving)return;
    if (!validateForm()) return;

    const normalizedUrl = normalizeUrl(url.trim());
    setSaving(true); setSaveError('');
    try { await onSave(name.trim(), normalizedUrl, selectedFolderId, dueDate, importance, description, reminder === 'off' ? null : reminder === 'default' ? undefined : Number(reminder));
    onClose();
    } catch(error) { setSaveError((error as Error).message); } finally {setSaving(false);}
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    }
  };

  const handleTestUrl = () => {
    if (url) {
      const testUrl = normalizeUrl(url);
      window.open(testUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleDueDateChange = (date: Date | undefined) => {
    setDueDate(date ?? null);
    setCalendarOpen(false);
    if (date) {
      toast({
        title: 'Due date set',
        description: `Due date: ${date.toLocaleDateString()}`,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5 text-primary" />
            {isEditing ? 'Edit Link' : 'Add New Link'}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="link-name">Link Name</Label>
            <Input
              id="link-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrors(prev => ({ ...prev, name: undefined }));
              }}
              onKeyPress={handleKeyPress}
              placeholder="Enter a descriptive name"
              className={errors.name ? 'border-destructive' : ''}
              autoFocus
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="link-url" className="flex items-center justify-between">
              URL
              {url && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleTestUrl}
                  className="h-6 px-2 text-xs"
                >
                  <ExternalLink className="h-3 w-3 mr-1" />
                  Test
                </Button>
              )}
            </Label>
            <Input
              id="link-url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setErrors(prev => ({ ...prev, url: undefined }));
              }}
              onKeyPress={handleKeyPress}
              placeholder="https://example.com"
              className={errors.url ? 'border-destructive' : ''}
            />
            {errors.url && (
              <p className="text-sm text-destructive">{errors.url}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="link-folder">Folder</Label>
            <Select 
              value={selectedFolderId} 
              onValueChange={(value) => {
                setSelectedFolderId(value);
                setErrors(prev => ({ ...prev, folder: undefined }));
              }}
            >
              <SelectTrigger id="link-folder" className={errors.folder ? 'border-destructive' : ''}>
                <SelectValue placeholder="Select a folder" />
              </SelectTrigger>
              <SelectContent>
                {flatFolders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.id}>
                    📁 {folder.path}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.folder && (
              <p className="text-sm text-destructive">{errors.folder}</p>
            )}
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="link-importance">Importance</Label>
          <select id="link-importance" className="w-full rounded-md border bg-background p-2" value={importance} onChange={e => setImportance(e.target.value as LinkItem['importance'])}>
            <option value="low">Low</option><option value="normal">Medium</option><option value="high">High</option>
          </select>
          <Label htmlFor="link-description">Description (optional)</Label>
          <Input id="link-description" value={description} onChange={e => setDescription(e.target.value)} />
          <Label htmlFor="link-due-date">Deadline (optional, local time)</Label>
          <Input id="link-due-date" type="datetime-local" value={dueDate && !isNaN(dueDate.getTime()) ? new Date(dueDate.getTime() - dueDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''} onChange={e => setDueDate(e.target.value ? new Date(e.target.value) : null)} />
          <Label htmlFor="link-notification">Notification for this link</Label>
          <select id="link-notification" className="w-full rounded-md border bg-background p-2" value={reminder} onChange={e => setReminder(e.target.value)}>
            <option value="default">Use reminder time from Settings</option><option value="off">Off for this link</option>
            <option value="5">5 minutes before</option><option value="15">15 minutes before</option><option value="30">30 minutes before</option><option value="60">1 hour before</option><option value="1440">1 day before</option>
          </select>
          <p className="text-xs text-muted-foreground">Requires a deadline and enabled deadline notifications in Settings. Notifications are delivered by the mobile app or Chrome extension.</p>
        </div>

        {saveError&&<p role="alert" className="text-sm text-destructive">{saveError}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            disabled={saving}
            onClick={handleSave}
            className="bg-gradient-primary hover:bg-gradient-primary/90"
          >
            {isEditing ? 'Save Changes' : 'Add Link'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};