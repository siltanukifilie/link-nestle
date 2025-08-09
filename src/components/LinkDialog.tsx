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
  onClose: () => void;
  onSave: (name: string, url: string, folderId: string, dueDate?: Date | null) => void;
  link?: LinkItem | null;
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
  folderId,
  folders,
}) => {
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
      setName(link?.name || '');
      setUrl(link?.url || '');
      setSelectedFolderId(folderId || '');
      setDueDate(link?.dueDate ? new Date(link.dueDate) : null);
      setErrors({});
    }
  }, [open, link, folderId]);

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

  const handleSave = () => {
    if (!validateForm()) return;

    const normalizedUrl = normalizeUrl(url.trim());
    onSave(name.trim(), normalizedUrl, selectedFolderId, dueDate);
    onClose();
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
      <DialogContent className="sm:max-w-md animate-scale-in">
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
          <Label htmlFor="link-due-date">Due Date (optional)</Label>
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                variant={dueDate ? 'outline' : 'secondary'}
                className="w-full justify-start text-left font-normal"
                onClick={() => setCalendarOpen((v) => !v)}
                type="button"
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dueDate ? dueDate.toLocaleDateString() : <span>Pick a date</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="single"
                selected={dueDate ?? undefined}
                onSelect={handleDueDateChange}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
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