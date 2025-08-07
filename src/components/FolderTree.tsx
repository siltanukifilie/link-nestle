import React, { useState } from 'react';
import { ChevronRight, ChevronDown, Folder, FolderOpen, Link2, Plus, MoreVertical, Edit, Trash2, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { FolderItem, LinkItem } from '@/lib/storage';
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
  level: number;
}

const LinkNode: React.FC<{
  link: LinkItem;
  folderId: string;
  onEdit: (link: LinkItem, folderId: string) => void;
  onDelete: (linkId: string, folderId: string) => void;
  level: number;
}> = ({ link, folderId, onEdit, onDelete, level }) => {
  const handleOpenLink = () => {
    window.open(link.url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div 
      className={cn(
        "group flex items-center gap-2 p-2 rounded-lg hover:bg-surface transition-smooth cursor-pointer",
        "animate-fade-in"
      )}
      style={{ marginLeft: `${level * 20}px` }}
    >
      <Link2 className="h-5 w-5 text-muted-foreground flex-shrink-0" />
      <div className="flex-1 min-w-0" onClick={handleOpenLink}>
        <p className="text-base font-medium text-foreground truncate">{link.name}</p>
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
  level,
}) => {
  const hasContent = folder.subfolders.length > 0 || folder.links.length > 0;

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
          <span className="text-base font-medium text-foreground">{folder.name}</span>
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
          {folder.links.map((link) => (
            <LinkNode
              key={link.id}
              link={link}
              folderId={folder.id}
              onEdit={onEditLink}
              onDelete={onDeleteLink}
              level={level + 1}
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
          level={level}
        />
      ))}
    </div>
  );
};