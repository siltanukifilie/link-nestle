import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Settings, Menu, Folder, Link2, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { FolderTree } from '@/components/FolderTree';
import { FolderDialog } from '@/components/FolderDialog';
import { LinkDialog } from '@/components/LinkDialog';
import { SettingsDialog } from '@/components/SettingsDialog';
import { SharingDialog } from '@/components/SharingDialog';
import { HeaderAuth } from '@/components/HeaderAuth';
import { LinkRelationDialog, LinkRelation } from '@/components/LinkRelationDialog';
import { FloatingActionButton } from '@/components/FloatingActionButton';
import { storage, AppData, FolderItem, LinkItem, generateId } from '@/lib/storage';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const Index = () => {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [data, setData] = useState<AppData>(storage.get(null));
  // Fetch user email from Supabase auth
  useEffect(() => {
    const fetchUser = async () => {
      const { data: user } = await supabase.auth.getUser();
      setUserEmail(user?.user?.email ?? null);
    };
    fetchUser();
    // Listen for auth changes
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });
    return () => {
      listener?.subscription.unsubscribe();
    };
  }, []);
  const [linkRelations, setLinkRelations] = useState<LinkRelation[]>([]);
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
  const [relationDialog, setRelationDialog] = useState<{
    open: boolean;
    sourceItem?: { type: 'link' | 'folder'; id: string; name: string };
  }>({ open: false });
  const { toast } = useToast();


  // Load relations from localStorage (per user)
  useEffect(() => {
    if (!userEmail) return;
    const savedRelations = localStorage.getItem(`linkRelations-${userEmail}`);
    if (savedRelations) {
      setLinkRelations(JSON.parse(savedRelations));
    } else {
      setLinkRelations([]);
    }
  }, [userEmail]);

  // Save relations to localStorage (per user)
  useEffect(() => {
    if (!userEmail) return;
    localStorage.setItem(`linkRelations-${userEmail}`, JSON.stringify(linkRelations));
  }, [linkRelations, userEmail]);

  // Apply dark mode
  useEffect(() => {
    if (data.settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [data.settings.darkMode]);

  // Save data to storage whenever it changes (per user)
  useEffect(() => {
    storage.set(data, userEmail);
  }, [data, userEmail]);

  // Helper to update data and ensure correct user context
  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData(prev => updater(prev));
  }, []);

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

  const handleSaveFolder = async (name: string, parentId: string | null, isShared?: boolean) => {
    if (folderDialog.folder) {
      // Edit existing folder (local only, as per current logic)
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
      // Create new folder in Supabase
      const { data: user } = await supabase.auth.getUser();
      if (!user?.user) {
        toast({ title: "Not authenticated" });
        return;
      }
      const { data, error } = await supabase
        .from('folders')
        .insert([{
          name,
          created_by: user.user.id,
          is_shared: isShared ?? false,
        }])
        .select()
        .single();
      if (error) {
        toast({ title: "Error", description: error.message });
        return;
      }
      // Optionally update local state with the new folder from Supabase (with real UUID)
      updateData(prev => ({
        ...prev,
        folders: addFolderToParent(prev.folders, {
          id: data.id, // Use only Supabase UUID
          name: data.name,
          parentId,
          links: [],
          subfolders: [],
          createdAt: new Date(data.created_at),
          updatedAt: new Date(data.updated_at),
          isExpanded: true
        }, parentId)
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

  const handleSaveLink = async (name: string, url: string, folderId: string, dueDate?: Date | null) => {
    if (linkDialog.link) {
      // Edit existing link (local only, as per current logic)
      updateData(prev => ({
        ...prev,
        folders: findAndUpdateFolder(prev.folders, folderId, (folder) => ({
          ...folder,
          links: folder.links.map(link =>
            link.id === linkDialog.link!.id
              ? { ...link, name, url, updatedAt: new Date(), dueDate }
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
      // Create new link in Supabase
      const { data: user } = await supabase.auth.getUser();
      if (!user?.user) {
        toast({ title: "Not authenticated" });
        return;
      }
      // folderId must be a real UUID from Supabase, not a local string!
      // Only use folderId that comes from Supabase, never a frontend-generated string
      const { data, error } = await supabase
        .from('links')
        .insert([{
          name,
          url,
          folder_id: folderId, // This must be a Supabase UUID
          created_by: user.user.id,
          due_date: dueDate ? dueDate.toISOString() : null,
        }])
        .select()
        .single();
      if (error) {
        toast({ title: "Error", description: error.message });
        return;
      }
      // Optionally update local state with the new link from Supabase (with real UUID)
      updateData(prev => ({
        ...prev,
        folders: findAndUpdateFolder(prev.folders, folderId, (folder) => ({
          ...folder,
          links: [
            ...folder.links,
            {
              id: data.id, // Use only Supabase UUID
              name: data.name,
              url: data.url,
              createdAt: new Date(data.created_at),
              updatedAt: new Date(data.updated_at),
              dueDate: data.due_date ? new Date(data.due_date) : null
            }
          ],
          updatedAt: new Date(data.updated_at)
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
    return storage.export(userEmail);
  };

  const handleImportData = (jsonData: string): boolean => {
    const success = storage.import(jsonData, userEmail);
    if (success) {
      setData(storage.get(userEmail));
    }
    return success;
  };

  const handleClearData = () => {
    storage.clear(userEmail);
    setData(storage.get(userEmail));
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

  const handleCreateRelation = (sourceItem: { type: 'link' | 'folder'; id: string; name: string }) => {
    setRelationDialog({ open: true, sourceItem });
  };

  const handleSaveRelation = (relation: Omit<LinkRelation, 'id'>) => {
    const newRelation: LinkRelation = {
      ...relation,
      id: generateId()
    };
    setLinkRelations(prev => [...prev, newRelation]);
    toast({
      title: "Relationship created",
      description: `Created ${relation.relationType} relationship between ${relation.sourceName} and ${relation.targetName}.`,
    });
  };

  const handleDeleteRelation = (relationId: string) => {
    setLinkRelations(prev => prev.filter(rel => rel.id !== relationId));
    toast({
      title: "Relationship deleted",
      description: "The relationship has been removed.",
    });
  };

  // If userEmail is not loaded yet, show nothing (or a loading state)
  if (userEmail === undefined) return null;

  return (
    <div className="min-h-screen bg-gradient-surface">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
        <div className="container flex h-16 items-center px-4 gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-lg bg-gradient-primary flex items-center justify-center flex-shrink-0">
              <Folder className="h-6 w-6 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-semibold text-foreground truncate">OrganizeMe</h1>
            </div>
          </div>

          <div className="flex-1 mx-2 sm:mx-4 lg:mx-8">
            <div className="flex items-center gap-2">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-primary/60" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 text-sm bg-primary/5 border-primary/20 focus:border-primary focus:ring-primary/20 placeholder:text-primary/50"
                />
              </div>
              <HeaderAuth onSettingsClick={() => setSettingsOpen(true)} showNameInsteadOfEmail={data.settings.showNameInsteadOfEmail} />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container px-4 py-6">
        {/* OrganizeMe Section */}
        <Card className="p-6 bg-gradient-surface border-primary/10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-semibold text-foreground">My Links</h2>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSettingsOpen(true)}
                className="hover:bg-primary/10"
              >
                <Settings className="h-5 w-5" />
              </Button>
            </div>
          </div>
          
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
            onCreateRelation={handleCreateRelation}
            linkRelations={linkRelations}
            onDeleteRelation={handleDeleteRelation}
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

      <LinkRelationDialog
        open={relationDialog.open}
        onClose={() => setRelationDialog({ open: false })}
        onSave={handleSaveRelation}
        folders={data.folders}
        sourceItem={relationDialog.sourceItem}
        existingRelations={linkRelations}
      />
    </div>
  );
};

export default Index;