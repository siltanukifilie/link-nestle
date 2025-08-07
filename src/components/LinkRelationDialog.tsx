import React, { useState } from 'react';
import { Link2, Folder, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FolderItem, LinkItem } from '@/lib/storage';

export interface LinkRelation {
  id: string;
  sourceType: 'link' | 'folder';
  sourceId: string;
  sourceName: string;
  targetType: 'link' | 'folder';
  targetId: string;
  targetName: string;
  relationType: 'reference' | 'related' | 'parent-child';
}

interface LinkRelationDialogProps {
  open: boolean;
  onClose: () => void;
  onSave: (relation: Omit<LinkRelation, 'id'>) => void;
  folders: FolderItem[];
  sourceItem?: { type: 'link' | 'folder'; id: string; name: string };
  existingRelations: LinkRelation[];
}

export const LinkRelationDialog: React.FC<LinkRelationDialogProps> = ({
  open,
  onClose,
  onSave,
  folders,
  sourceItem,
  existingRelations
}) => {
  const [targetType, setTargetType] = useState<'link' | 'folder'>('link');
  const [targetId, setTargetId] = useState('');
  const [relationType, setRelationType] = useState<'reference' | 'related' | 'parent-child'>('related');

  // Flatten all links and folders for selection
  const getAllItems = () => {
    const items: Array<{ type: 'link' | 'folder'; id: string; name: string; folderPath?: string }> = [];
    
    const processFolder = (folder: FolderItem, path: string = '') => {
      const currentPath = path ? `${path} / ${folder.name}` : folder.name;
      items.push({ type: 'folder', id: folder.id, name: folder.name, folderPath: currentPath });
      
      folder.links.forEach(link => {
        items.push({ type: 'link', id: link.id, name: link.name, folderPath: currentPath });
      });
      
      folder.subfolders.forEach(subfolder => {
        processFolder(subfolder, currentPath);
      });
    };
    
    folders.forEach(folder => processFolder(folder));
    return items;
  };

  const allItems = getAllItems();
  const filteredItems = allItems.filter(item => 
    item.type === targetType && 
    !(sourceItem && item.id === sourceItem.id && item.type === sourceItem.type)
  );

  const selectedTarget = allItems.find(item => item.id === targetId);

  const handleSave = () => {
    if (!sourceItem || !selectedTarget) return;

    const relation: Omit<LinkRelation, 'id'> = {
      sourceType: sourceItem.type,
      sourceId: sourceItem.id,
      sourceName: sourceItem.name,
      targetType: selectedTarget.type,
      targetId: selectedTarget.id,
      targetName: selectedTarget.name,
      relationType
    };

    onSave(relation);
    handleClose();
  };

  const handleClose = () => {
    setTargetType('link');
    setTargetId('');
    setRelationType('related');
    onClose();
  };

  const getExistingRelationsForSource = () => {
    if (!sourceItem) return [];
    return existingRelations.filter(rel => 
      (rel.sourceId === sourceItem.id && rel.sourceType === sourceItem.type) ||
      (rel.targetId === sourceItem.id && rel.targetType === sourceItem.type)
    );
  };

  const sourceRelations = getExistingRelationsForSource();

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create Relationship</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          {sourceItem && (
            <div className="p-3 bg-surface-variant rounded-lg">
              <p className="text-sm text-muted-foreground mb-2">From:</p>
              <div className="flex items-center gap-2">
                {sourceItem.type === 'folder' ? (
                  <Folder className="h-4 w-4 text-accent" />
                ) : (
                  <Link2 className="h-4 w-4 text-accent" />
                )}
                <span className="font-medium">{sourceItem.name}</span>
                <Badge variant="outline" className="text-xs">
                  {sourceItem.type}
                </Badge>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-medium">Target Type</label>
            <Select value={targetType} onValueChange={(value: 'link' | 'folder') => {
              setTargetType(value);
              setTargetId('');
            }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="link">Link</SelectItem>
                <SelectItem value="folder">Folder</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Target {targetType === 'link' ? 'Link' : 'Folder'}</label>
            <Select value={targetId} onValueChange={setTargetId}>
              <SelectTrigger>
                <SelectValue placeholder={`Select a ${targetType}`} />
              </SelectTrigger>
              <SelectContent>
                <ScrollArea className="h-48">
                  {filteredItems.map(item => (
                    <SelectItem key={`${item.type}-${item.id}`} value={item.id}>
                      <div className="flex items-center gap-2 w-full">
                        {item.type === 'folder' ? (
                          <Folder className="h-4 w-4 text-accent flex-shrink-0" />
                        ) : (
                          <Link2 className="h-4 w-4 text-accent flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="truncate">{item.name}</div>
                          {item.folderPath && (
                            <div className="text-xs text-muted-foreground truncate">
                              in {item.folderPath}
                            </div>
                          )}
                        </div>
                      </div>
                    </SelectItem>
                  ))}
                </ScrollArea>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">Relationship Type</label>
            <Select value={relationType} onValueChange={(value: 'reference' | 'related' | 'parent-child') => setRelationType(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="reference">Reference</SelectItem>
                <SelectItem value="related">Related</SelectItem>
                <SelectItem value="parent-child">Parent-Child</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {sourceRelations.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Existing Relationships</label>
              <ScrollArea className="h-24 p-2 bg-surface-variant rounded-lg">
                <div className="space-y-1">
                  {sourceRelations.map(relation => {
                    const isSource = relation.sourceId === sourceItem?.id && relation.sourceType === sourceItem?.type;
                    const otherItem = isSource 
                      ? { name: relation.targetName, type: relation.targetType }
                      : { name: relation.sourceName, type: relation.sourceType };
                    
                    return (
                      <div key={relation.id} className="flex items-center gap-2 text-xs">
                        {otherItem.type === 'folder' ? (
                          <Folder className="h-3 w-3 text-accent" />
                        ) : (
                          <Link2 className="h-3 w-3 text-accent" />
                        )}
                        <span className="truncate">{otherItem.name}</span>
                        <Badge variant="secondary" className="text-xs">
                          {relation.relationType}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!targetId || !sourceItem}
            className="bg-gradient-primary hover:bg-gradient-primary/90"
          >
            Create Relationship
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};