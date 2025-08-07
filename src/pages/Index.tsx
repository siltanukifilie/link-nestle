import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Settings, Menu, Folder, Link2, LogOut, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { FolderTree } from '@/components/FolderTree';
import { FolderDialog } from '@/components/FolderDialog';
import { LinkDialog } from '@/components/LinkDialog';
import { SettingsDialog } from '@/components/SettingsDialog';
import { SharingDialog } from '@/components/SharingDialog';
import { FloatingActionButton } from '@/components/FloatingActionButton';
import { storage, AppData, FolderItem, LinkItem, generateId } from '@/lib/storage';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { User as SupabaseUser } from '@supabase/supabase-js';

const Index = () => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<AppData>(storage.get());
  const navigate = useNavigate();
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
  const [sharingDialog, setSharingDialog] = useState<{
    open: boolean;
    folderId?: string;
    folderName?: string;
    isShared?: boolean;
  }>({ open: false });
  const { toast } = useToast();

  // Check authentication status
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate('/auth');
      } else {
        setUser(session.user);
      }
      setIsLoading(false);
    };

    checkAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        navigate('/auth');
      } else {
        setUser(session.user);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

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

  const handleSaveFolder = (name: string, parentId: string | null, isShared?: boolean) => {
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
        description: `"${name}" has been created successfully.${isShared ? ' Sharing enabled.' : ''}`,
      });
    }
  };

  const handleEditFolder = (folder: FolderItem) => {
    setFolderDialog({ open: true, folder });
  };

  const handleShareFolder = (folderId: string) => {
    const findFolder = (folders: FolderItem[], id: string): FolderItem | null => {
      for (const folder of folders) {
        if (folder.id === id) return folder;
        const found = findFolder(folder.subfolders, id);
        if (found) return found;
      }
      return null;
    };

    const folder = findFolder(data.folders, folderId);
    if (folder) {
      setSharingDialog({
        open: true,
        folderId: folder.id,
        folderName: folder.name,
        isShared: false // In real implementation, this would come from database
      });
    }
  };

  const handleUpdateFolderSharing = (isShared: boolean) => {
    // In a real implementation, this would update the folder's sharing status
    toast({
      title: isShared ? "Folder sharing enabled" : "Folder sharing disabled",
      description: isShared 
        ? "You can now invite collaborators to this folder." 
        : "Collaborator access has been removed.",
    });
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

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-surface flex items-center justify-center">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-surface">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container flex h-16 items-center px-4 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-lg bg-gradient-primary flex items-center justify-center flex-shrink-0">
              <Folder className="h-6 w-6 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-foreground truncate">Link Organizer</h1>
            </div>
          </div>

          <div className="flex-1 max-w-md mx-2 sm:mx-4 lg:mx-8">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 text-sm focus:ring-accent border-accent/30 focus:border-accent"
              />
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <div className="flex items-center gap-2">
              {user?.email && (
                <span className="text-sm text-muted-foreground hidden sm:inline">
                  {user.email}
                </span>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSettingsOpen(true)}
                className="hover:bg-accent/20"
              >
                <Settings className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSignOut}
                className="hover:bg-destructive/20"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-4 py-6">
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
            onShareFolder={handleShareFolder}
          />
        </Card>

        {/* Floating Action Button */}
        <FloatingActionButton
          onCreateFolder={() => handleCreateFolder()}
          onCreateLink={() => setLinkDialog({ open: true, folderId: '' })}
        />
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

      {sharingDialog.folderId && (
        <SharingDialog
          open={sharingDialog.open}
          onClose={() => setSharingDialog({ open: false })}
          folderId={sharingDialog.folderId}
          folderName={sharingDialog.folderName || ''}
          isShared={sharingDialog.isShared || false}
          onUpdateSharing={handleUpdateFolderSharing}
        />
      )}
    </div>
  );
};

export default Index;