import { openExternalLink } from '@/lib/mobile';
import React, { useState, useRef, useEffect } from 'react';
import { ChevronRight, ChevronDown, Folder, FolderOpen, Link2, Plus, MoreVertical, Edit, Trash2, ExternalLink, Share2, GitBranch, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FolderItem, LinkItem } from '@/lib/storage';
import { LinkRelation } from '@/components/LinkRelationDialog';
import { cn } from '@/lib/utils';

interface FolderTreeProps {
  folders: FolderItem[];
  onToggleFolder: (folderId: string) => void;
  onCreateFolder: (parentId?: string) => void;
  onCreateLink: (folderId: string) => void;
  onEditFolder: (folder: FolderItem) => void;
  onEditLink: (link: LinkItem, folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onDeleteLink: (linkId: string, folderId: string) => void;
  onShareFolder?: (folderId: string) => void;
  onCreateRelation?: (sourceItem: { type: 'link' | 'folder'; id: string; name: string }) => void;
  linkRelations?: LinkRelation[];
  onDeleteRelation?: (relationId: string) => void;
  level?: number;
}

interface FolderNodeProps {
  folder: FolderItem;
  onToggleFolder: (folderId: string) => void;
  onCreateFolder: (parentId?: string) => void;
  onCreateLink: (folderId: string) => void;
  onEditFolder: (folder: FolderItem) => void;
  onEditLink: (link: LinkItem, folderId: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onDeleteLink: (linkId: string, folderId: string) => void;
  onShareFolder?: (folderId: string) => void;
  onCreateRelation?: (sourceItem: { type: 'link' | 'folder'; id: string; name: string }) => void;
  linkRelations?: LinkRelation[];
  onDeleteRelation?: (relationId: string) => void;
  level: number;
}

const LinkNode: React.FC<{
  link: LinkItem;
  folderId: string;
  onEdit: (link: LinkItem, folderId: string) => void;
  onDelete: (linkId: string, folderId: string) => void;
  onCreateRelation?: (sourceItem: { type: 'link' | 'folder'; id: string; name: string }) => void;
  linkRelations?: LinkRelation[];
  onDeleteRelation?: (relationId: string) => void;
  level: number;
  isLast: boolean;
}> = ({ link, folderId, onEdit, onDelete, onCreateRelation, linkRelations, onDeleteRelation, level, isLast }) => {
  const handleOpenLink = () => {
    void openExternalLink(link.url);
  };

  const getLinkRelations = () => {
    if (!linkRelations) return [];
    return linkRelations.filter(rel => 
      (rel.sourceId === link.id && rel.sourceType === 'link') ||
      (rel.targetId === link.id && rel.targetType === 'link')
    );
  };

  const linkRelationsCount = getLinkRelations().length;

  return (
    <div 
      className={cn(
        "group flex items-center gap-2 p-2 hover:bg-surface transition-smooth cursor-pointer",
        "animate-fade-in",
        !isLast && "border-b border-outline"
      )}
      style={{ marginLeft: `${Math.min(level, 3) * 4}px` }}
    >
      <button type="button" className="flex flex-1 min-w-0 items-center gap-2 text-left rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={handleOpenLink}>
        <Link2 aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0">
          <span className="block text-base font-medium text-foreground truncate">{link.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className="text-muted-foreground">{link.dueDate && !isNaN(new Date(link.dueDate).getTime()) ? `Due ${new Date(link.dueDate).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}` : 'No deadline'}</span>
            <span className={cn('rounded-full px-2 py-0.5 font-medium', link.importance === 'high' ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200' : link.importance === 'low' ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200' : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200')}>{link.importance === 'high' ? 'High' : link.importance === 'low' ? 'Low' : 'Medium'}</span>
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Options for ${link.name}`} title={`Options for ${link.name}`}>
              <MoreVertical className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(link, folderId)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Link
            </DropdownMenuItem>
            {onCreateRelation && (
              <DropdownMenuItem onClick={() => onCreateRelation({ type: 'link', id: link.id, name: link.name })}>
                <GitBranch className="h-4 w-4 mr-2" />
                Create Relation
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => onDelete(link.id, folderId)}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Link
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
};

const FolderNode: React.FC<FolderNodeProps> = ({
  folder,
  onToggleFolder,
  onCreateFolder,
  onCreateLink,
  onEditFolder,
  onEditLink,
  onDeleteFolder,
  onDeleteLink,
  onShareFolder,
  onCreateRelation,
  linkRelations,
  onDeleteRelation,
  level,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const pressTimer = useRef<ReturnType<typeof setTimeout>>();
  const longPressed = useRef(false);
  const pressStart = useRef({x:0,y:0});
  const cancelPress = () => { clearTimeout(pressTimer.current); };
  useEffect(() => () => clearTimeout(pressTimer.current), []);

  const hasContent = folder.subfolders.length > 0 || folder.links.length > 0;
  
  const getFolderRelations = () => {
    if (!linkRelations) return [];
    return linkRelations.filter(rel => 
      (rel.sourceId === folder.id && rel.sourceType === 'folder') ||
      (rel.targetId === folder.id && rel.targetType === 'folder')
    );
  };

  const folderRelationsCount = getFolderRelations().length;

  return (
    <div className="animate-fade-in">
      <div 
        className={cn(
          "group flex items-center gap-2 p-2 rounded-lg hover:bg-surface-variant transition-smooth",
          "cursor-pointer select-none border border-outline-variant"
        )}
        style={{ marginLeft: `${Math.min(level, 3) * 4}px` }}
      >
        <button type="button" aria-label={`${folder.isExpanded ? 'Collapse' : 'Expand'} ${folder.name}`} aria-expanded={!!folder.isExpanded} className="flex min-w-0 items-center gap-2 flex-1 text-left select-none touch-pan-y rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerDown={event=>{if(event.button!==0)return;cancelPress();longPressed.current=false;pressStart.current={x:event.clientX,y:event.clientY};pressTimer.current=setTimeout(()=>{longPressed.current=true;setMenuOpen(true);},550);}}
          onPointerMove={event=>{if(Math.hypot(event.clientX-pressStart.current.x,event.clientY-pressStart.current.y)>10)cancelPress();}}
          onPointerUp={cancelPress} onPointerCancel={cancelPress} onPointerLeave={cancelPress}
          onContextMenu={event=>{event.preventDefault();cancelPress();longPressed.current=true;setMenuOpen(true);}}
          onClick={event=>{if(longPressed.current && event.detail!==0){longPressed.current=false;return;}onToggleFolder(folder.id);}}
          onKeyDown={event=>{if(event.key==='ContextMenu'||(event.shiftKey&&event.key==='F10')){event.preventDefault();setMenuOpen(true);}}}
        >
          {folder.isExpanded ? (
            <FolderOpen className="h-6 w-6 text-accent" />
          ) : (
            <Folder className="h-6 w-6 text-accent" />
          )}
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate text-base font-medium text-foreground" title={folder.name}>{folder.name}</span>
            {folderRelationsCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {folderRelationsCount} relations
              </Badge>
            )}
          </div>
          <span className="hidden sm:inline shrink-0 text-xs text-muted-foreground">
            ({folder.links.length} links, {folder.subfolders.length} folders)
          </span>
        </button>
        
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label={`Add link to ${folder.name}`}
            onClick={() => onCreateLink(folder.id)}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label={`Options for ${folder.name}`}>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onCreateFolder(folder.id)}>
                <Folder className="h-4 w-4 mr-2" />
                Add Subfolder
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onCreateLink(folder.id)}>
                <Link2 className="h-4 w-4 mr-2" />
                Add Link
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {/* Password menu item removed */}
              {onShareFolder && (
                <DropdownMenuItem onClick={() => onShareFolder(folder.id)}>
                  <Share2 className="h-4 w-4 mr-2" />
                  Share Folder
                </DropdownMenuItem>
              )}
              {onCreateRelation && (
                <DropdownMenuItem onClick={() => onCreateRelation({ type: 'folder', id: folder.id, name: folder.name })}>
                  <GitBranch className="h-4 w-4 mr-2" />
                  Create Relation
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onEditFolder(folder)}>
                <Edit className="h-4 w-4 mr-2" />
                Rename Folder
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => onDeleteFolder(folder.id)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Folder
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {folder.isExpanded && hasContent && (
        <div className="mt-2 space-y-1">
          {folder.links.map((link, idx) => (
            <LinkNode
              key={link.id}
              link={link}
              folderId={folder.id}
              onEdit={onEditLink}
              onDelete={onDeleteLink}
              onCreateRelation={onCreateRelation}
              linkRelations={linkRelations}
              onDeleteRelation={onDeleteRelation}
              level={level + 1}
              isLast={idx === folder.links.length - 1}
            />
          ))}
          
          {folder.subfolders.map((subfolder) => (
            <FolderNode
              key={subfolder.id}
              folder={subfolder}
              onToggleFolder={onToggleFolder}
              onCreateFolder={onCreateFolder}
              onCreateLink={onCreateLink}
              onEditFolder={onEditFolder}
              onEditLink={onEditLink}
              onDeleteFolder={onDeleteFolder}
              onDeleteLink={onDeleteLink}
              onShareFolder={onShareFolder}
              onCreateRelation={onCreateRelation}
              linkRelations={linkRelations}
              onDeleteRelation={onDeleteRelation}
              level={level + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const FolderTree: React.FC<FolderTreeProps> = ({
  folders,
  onToggleFolder,
  onCreateFolder,
  onCreateLink,
  onEditFolder,
  onEditLink,
  onDeleteFolder,
  onDeleteLink,
  onShareFolder,
  onCreateRelation,
  linkRelations,
  onDeleteRelation,
  level = 0,
}) => {
  if (folders.length === 0) {
    return (
      <Card className="p-8 text-center">
        <Folder className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-xl font-medium text-foreground mb-2">No folders yet</h3>
        <p className="text-base text-muted-foreground mb-4">Create your first folder to start organizing your links</p>
        <Button onClick={() => onCreateFolder()} className="bg-gradient-primary hover:bg-gradient-primary/90">
          <Plus className="h-5 w-5 mr-2" />
          Create Folder
        </Button>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      {folders.map((folder) => (
        <FolderNode
          key={folder.id}
          folder={folder}
          onToggleFolder={onToggleFolder}
          onCreateFolder={onCreateFolder}
          onCreateLink={onCreateLink}
          onEditFolder={onEditFolder}
          onEditLink={onEditLink}
          onDeleteFolder={onDeleteFolder}
          onDeleteLink={onDeleteLink}
          onShareFolder={onShareFolder}
          onCreateRelation={onCreateRelation}
          linkRelations={linkRelations}
          onDeleteRelation={onDeleteRelation}
          level={level}
        />
      ))}
    </div>
  );
};