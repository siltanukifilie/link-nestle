import { localMode } from '@/lib/local-mode';
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { FolderItem } from '@/lib/storage';
import { Folder } from 'lucide-react';

interface FolderDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (name: string, parentId: string | null, isShared?: boolean) => void;
  folder?: FolderItem | null;
  folders: FolderItem[];
  parentId?: string | null;
}

const flattenFolders = (folders: FolderItem[], excludeId?: string): Array<{ id: string; name: string; path: string }> => {
  const result: Array<{ id: string; name: string; path: string }> = [];
  
  const traverse = (items: FolderItem[], path: string = '') => {
    items.forEach(item => {
      if (item.id !== excludeId) {
        const currentPath = path ? `${path} / ${item.name}` : item.name;
        result.push({ id: item.id, name: item.name, path: currentPath });
        traverse(item.subfolders, currentPath);
      }
    });
  };
  
  traverse(folders);
  return result;
};

export const FolderDialog: React.FC<FolderDialogProps> = ({
  open,
  onClose,
  onSave,
  folder,
  folders,
  parentId,
}) => {
  const [name, setName] = useState('');
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [isShared, setIsShared] = useState(false);
  const [error, setError] = useState('');

  const isEditing = !!folder;
  const flatFolders = flattenFolders(folders, folder?.id);

  useEffect(() => {
    if (open) {
      setName(folder?.name || '');
      setSelectedParentId(parentId || folder?.parentId || null);
      setIsShared(false); // Will be managed separately for existing folders
      setError('');
    }
  }, [open, folder, parentId]);

  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Folder name is required');
      return;
    }

    // Check for duplicate names in the same parent
    const siblings = selectedParentId 
      ? flatFolders.find(f => f.id === selectedParentId)
        ? folders.find(f => f.id === selectedParentId)?.subfolders || []
        : []
      : folders;

    const isDuplicate = siblings.some(f => 
      f.name.toLowerCase() === trimmedName.toLowerCase() && 
      (!isEditing || f.id !== folder?.id)
    );

    if (isDuplicate) {
      setError('A folder with this name already exists in the selected location');
      return;
    }

    onSave(trimmedName, selectedParentId, isShared);
    onClose();
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Folder className="h-5 w-5 text-accent" />
            {isEditing ? 'Rename Folder' : 'Create New Folder'}
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="folder-name">Folder Name</Label>
            <Input
              id="folder-name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              onKeyPress={handleKeyPress}
              placeholder="Enter folder name"
              className={error ? 'border-destructive' : ''}
              autoFocus
            />
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </div>

          {/* Sharing toggle for new folders */}
          {!isEditing && !localMode && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="sharing-toggle">Allow others to access this folder</Label>
                  <p className="text-sm text-muted-foreground">
                    You can invite collaborators after creating the folder
                  </p>
                </div>
                <Switch
                  id="sharing-toggle"
                  checked={isShared}
                  onCheckedChange={setIsShared}
                />
              </div>
            </div>
          )}

          {!isEditing && (
            <div className="space-y-2">
              <Label htmlFor="parent-folder">Parent Folder (Optional)</Label>
              <Select value={selectedParentId || 'root'} onValueChange={(value) => setSelectedParentId(value === 'root' ? null : value)}>
                <SelectTrigger id="parent-folder">
                  <SelectValue placeholder="Select parent folder" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="root">📁 Root (No parent)</SelectItem>
                  {flatFolders.map((folder) => (
                    <SelectItem key={folder.id} value={folder.id}>
                      📁 {folder.path}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave}
            className="bg-gradient-primary hover:bg-gradient-primary/90"
          >
            {isEditing ? 'Save Changes' : 'Create Folder'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};