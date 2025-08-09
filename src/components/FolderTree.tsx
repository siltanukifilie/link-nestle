import React, { useState } from 'react';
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
  onSetPassword?: (folder: FolderItem) => void;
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
    window.open(link.url, '_blank', 'noopener,noreferrer');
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
        "group flex items-center gap-2 p-3 hover:bg-surface transition-smooth cursor-pointer",
        "animate-fade-in",
        !isLast && "border-b border-outline"
      )}
      style={{ marginLeft: `${level * 20}px` }}
    >
      <div className="flex-1 min-w-0" onClick={handleOpenLink}>
        <div className="flex items-center gap-2">
          <p className="text-base font-medium text-foreground truncate">{link.name}</p>
          {linkRelationsCount > 0 && (
            <Badge variant="secondary" className="text-xs">
              {linkRelationsCount} relations
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground truncate">{link.url}</p>
      </div>
      <div className="opacity-0 group-hover:opacity-100 transition-smooth flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={handleOpenLink}
        >
          <ExternalLink className="h-3 w-3" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-6 w-6">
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
          "group flex items-center gap-2 p-3 rounded-lg hover:bg-surface-variant transition-smooth",
          "cursor-pointer select-none border border-outline-variant"
        )}
        style={{ marginLeft: `${level * 16}px` }}
      >
        <div className="flex items-center gap-2 flex-1" onClick={() => onToggleFolder(folder.id)}>
          {hasContent && (
            folder.isExpanded ? (
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            )
          )}
          {folder.isExpanded ? (
            <FolderOpen className="h-6 w-6 text-accent" />
          ) : (
            <Folder className="h-6 w-6 text-accent" />
          )}
          <div className="flex items-center gap-2">
            <span className="text-base font-medium text-foreground">{folder.name}</span>
            {folderRelationsCount > 0 && (
              <Badge variant="secondary" className="text-xs">
                {folderRelationsCount} relations
              </Badge>
            )}
          </div>
          <span className="text-xs text-muted-foreground">
            ({folder.links.length} links, {folder.subfolders.length} folders)
          </span>
        </div>
        
        <div className="opacity-0 group-hover:opacity-100 transition-smooth flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => onCreateLink(folder.id)}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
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
              <DropdownMenuItem onClick={() => onSetPassword && onSetPassword(folder)}>
                <Shield className="h-4 w-4 mr-2" />
                Set Password
              </DropdownMenuItem>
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