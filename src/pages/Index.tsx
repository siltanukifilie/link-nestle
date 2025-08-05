import React, { useState, useEffect } from 'react';
import { Plus, Search, Settings, Menu, Folder, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { FolderTree } from '@/components/FolderTree';
import { FolderDialog } from '@/components/FolderDialog';
import { LinkDialog } from '@/components/LinkDialog';
import { SettingsDialog } from '@/components/SettingsDialog';
import { storage, AppData, FolderItem, LinkItem, generateId } from '@/lib/storage';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const Index = () => {
  const [data, setData] = useState<AppData>(storage.get());
  const [searchQuery, setSearchQuery] = useState('');
  const [folderDialog, setFolderDialog] = useState<{
    open: boolean;
    folder?: FolderItem | null;
    parentId?: string | null;
  }>({ open: false });
  const [linkDialog, setLinkDialog] = useState<{
    open: boolean;
    link?: LinkItem | null;
    folderId?: string;
  }>({ open: false });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { toast } = useToast();

  // Apply dark mode
  useEffect(() => {
    if (data.settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [data.settings.darkMode]);

  // Save data to storage whenever it changes
  useEffect(() => {
    storage.set(data);
  }, [data]);

  const updateData = (updater: (prev: AppData) => AppData) => {
    setData(updater);
  };

  // Helper function to find and update a folder recursively
  const findAndUpdateFolder = (
    folders: FolderItem[],
    folderId: string,
    updater: (folder: FolderItem) => FolderItem
  ): FolderItem[] => {
    return folders.map(folder => {
      if (folder.id === folderId) {
        return updater(folder);
      }
      if (folder.subfolders.length > 0) {
        return {
          ...folder,
          subfolders: findAndUpdateFolder(folder.subfolders, folderId, updater)
        };
      }
      return folder;
    });
  };

  // Helper function to find and remove a folder recursively
  const findAndRemoveFolder = (folders: FolderItem[], folderId: string): FolderItem[] => {
    return folders.filter(folder => {
      if (folder.id === folderId) {
        return false;
      }
      if (folder.subfolders.length > 0) {
        folder.subfolders = findAndRemoveFolder(folder.subfolders, folderId);
      }
      return true;
    });
  };

  // Helper function to add a folder to the correct parent
  const addFolderToParent = (folders: FolderItem[], newFolder: FolderItem, parentId: string | null): FolderItem[] => {
    if (!parentId) {
      return [...folders, newFolder];
    }
    
    return findAndUpdateFolder(folders, parentId, (parent) => ({
      ...parent,
      subfolders: [...parent.subfolders, newFolder]
    }));
  };

  const handleToggleFolder = (folderId: string) => {
    updateData(prev => ({
      ...prev,
      folders: findAndUpdateFolder(prev.folders, folderId, (folder) => ({
        ...folder,
        isExpanded: !folder.isExpanded
      }))
    }));
  };

  const handleCreateFolder = (parentId?: string) => {
    setFolderDialog({ open: true, parentId: parentId || null });
  };

  const handleSaveFolder = (name: string, parentId: string | null) => {
    if (folderDialog.folder) {
      // Edit existing folder
      updateData(prev => ({
        ...prev,
        folders: findAndUpdateFolder(prev.folders, folderDialog.folder!.id, (folder) => ({
          ...folder,
          name,
          updatedAt: new Date()
        }))
      }));
      toast({
        title: "Folder updated",
        description: `"${name}" has been updated successfully.`,
      });
    } else {
      // Create new folder
      const newFolder: FolderItem = {
        id: generateId(),
        name,
        parentId,
        links: [],
        subfolders: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        isExpanded: true
      };

      updateData(prev => ({
        ...prev,
        folders: addFolderToParent(prev.folders, newFolder, parentId)
      }));

      toast({
        title: "Folder created",
        description: `"${name}" has been created successfully.`,
      });
    }
  };

  const handleEditFolder = (folder: FolderItem) => {
    setFolderDialog({ open: true, folder });
  };

  const handleDeleteFolder = (folderId: string) => {
    updateData(prev => ({
      ...prev,
      folders: findAndRemoveFolder(prev.folders, folderId)
    }));
    toast({
      title: "Folder deleted",
      description: "The folder and all its contents have been deleted.",
    });
  };

  const handleCreateLink = (folderId: string) => {
    setLinkDialog({ open: true, folderId });
  };

  const handleSaveLink = (name: string, url: string, folderId: string) => {
    if (linkDialog.link) {
      // Edit existing link
      updateData(prev => ({
        ...prev,
        folders: findAndUpdateFolder(prev.folders, folderId, (folder) => ({
          ...folder,
          links: folder.links.map(link =>
            link.id === linkDialog.link!.id
              ? { ...link, name, url, updatedAt: new Date() }
              : link
          ),
          updatedAt: new Date()
        }))
      }));
      toast({
        title: "Link updated",
        description: `"${name}" has been updated successfully.`,
      });
    } else {
      // Create new link
      const newLink: LinkItem = {
        id: generateId(),
        name,
        url,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      updateData(prev => ({
        ...prev,
        folders: findAndUpdateFolder(prev.folders, folderId, (folder) => ({
          ...folder,
          links: [...folder.links, newLink],
          updatedAt: new Date()
        }))
      }));

      toast({
        title: "Link added",
        description: `"${name}" has been added successfully.`,
      });
    }
  };

  const handleEditLink = (link: LinkItem, folderId: string) => {
    setLinkDialog({ open: true, link, folderId });
  };

  const handleDeleteLink = (linkId: string, folderId: string) => {
    updateData(prev => ({
      ...prev,
      folders: findAndUpdateFolder(prev.folders, folderId, (folder) => ({
        ...folder,
        links: folder.links.filter(link => link.id !== linkId),
        updatedAt: new Date()
      }))
    }));
    toast({
      title: "Link deleted",
      description: "The link has been deleted successfully.",
    });
  };

  const handleUpdateSettings = (newSettings: Partial<AppData['settings']>) => {
    updateData(prev => ({
      ...prev,
      settings: { ...prev.settings, ...newSettings }
    }));
  };

  const handleExportData = (): string => {
    return storage.export();
  };

  const handleImportData = (jsonData: string): boolean => {
    const success = storage.import(jsonData);
    if (success) {
      setData(storage.get());
    }
    return success;
  };

  const handleClearData = () => {
    storage.clear();
    setData(storage.get());
  };

  // Filter folders based on search query
  const filteredFolders = React.useMemo(() => {
    if (!searchQuery.trim()) return data.folders;
    
    const filterFolder = (folder: FolderItem): FolderItem | null => {
      const nameMatches = folder.name.toLowerCase().includes(searchQuery.toLowerCase());
      const linkMatches = folder.links.some(link => 
        link.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        link.url.toLowerCase().includes(searchQuery.toLowerCase())
      );
      
      const filteredSubfolders = folder.subfolders
        .map(filterFolder)
        .filter(Boolean) as FolderItem[];
      
      if (nameMatches || linkMatches || filteredSubfolders.length > 0) {
        return {
          ...folder,
          subfolders: filteredSubfolders,
          isExpanded: true // Expand folders with matches
        };
      }
      
      return null;
    };
    
    return data.folders
      .map(filterFolder)
      .filter(Boolean) as FolderItem[];
  }, [data.folders, searchQuery]);

  const totalFolders = React.useMemo(() => {
    const countFolders = (folders: FolderItem[]): number => {
      return folders.reduce((count, folder) => count + 1 + countFolders(folder.subfolders), 0);
    };
    return countFolders(data.folders);
  }, [data.folders]);

  const totalLinks = React.useMemo(() => {
    const countLinks = (folders: FolderItem[]): number => {
      return folders.reduce((count, folder) => count + folder.links.length + countLinks(folder.subfolders), 0);
    };
    return countLinks(data.folders);
  }, [data.folders]);

  return (
    <div className="min-h-screen bg-gradient-surface">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-16 items-center px-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-gradient-primary flex items-center justify-center">
              <Folder className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">Link Organizer</h1>
            </div>
          </div>

          <div className="flex-1 max-w-md mx-8">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search folders and links..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleCreateFolder()}
            >
              <Plus className="h-4 w-4 mr-2" />
              New Folder
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-4 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Folder className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Folders</p>
                <p className="text-2xl font-semibold text-foreground">{totalFolders}</p>
              </div>
            </div>
          </Card>
          
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Link2 className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Links</p>
                <p className="text-2xl font-semibold text-foreground">{totalLinks}</p>
              </div>
            </div>
          </Card>
          
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-secondary/10 flex items-center justify-center">
                <Menu className="h-5 w-5 text-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Organization</p>
                <p className="text-2xl font-semibold text-foreground">
                  {data.settings.darkMode ? '🌙' : '☀️'} {data.settings.darkMode ? 'Dark' : 'Light'}
                </p>
              </div>
            </div>
          </Card>
        </div>

        {/* Folder Tree */}
        <Card className="p-6">
          <FolderTree
            folders={filteredFolders}
            onToggleFolder={handleToggleFolder}
            onCreateFolder={handleCreateFolder}
            onCreateLink={handleCreateLink}
            onEditFolder={handleEditFolder}
            onEditLink={handleEditLink}
            onDeleteFolder={handleDeleteFolder}
            onDeleteLink={handleDeleteLink}
          />
        </Card>
      </main>

      {/* Dialogs */}
      <FolderDialog
        open={folderDialog.open}
        onClose={() => setFolderDialog({ open: false })}
        onSave={handleSaveFolder}
        folder={folderDialog.folder}
        folders={data.folders}
        parentId={folderDialog.parentId}
      />

      <LinkDialog
        open={linkDialog.open}
        onClose={() => setLinkDialog({ open: false })}
        onSave={handleSaveLink}
        link={linkDialog.link}
        folderId={linkDialog.folderId}
        folders={data.folders}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={data.settings}
        onUpdateSettings={handleUpdateSettings}
        onExportData={handleExportData}
        onImportData={handleImportData}
        onClearData={handleClearData}
      />
    </div>
  );
};

export default Index;