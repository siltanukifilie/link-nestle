// Extend the Window type to allow attaching syncAppData and updateDataFromSync
declare global {
  interface Window {
    syncAppData?: () => void;
    updateDataFromSync?: (folders: unknown[], links: unknown[]) => void;
  }
}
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
  // --- SYNC LOGIC ---
  // Syncs data from Supabase and updates local state
  async function syncAppData() {
    const { data: user } = await supabase.auth.getUser();
    if (!user?.user) {
      toast({ title: 'Not authenticated', description: 'Please sign in to sync.' });
      return;
    }
    // Download folders and links from Supabase
    const { data: folders, error: folderError } = await supabase
      .from('folders')
      .select('*')
      .eq('created_by', user.user.id);
    const { data: links, error: linkError } = await supabase
      .from('links')
      .select('*')
      .eq('created_by', user.user.id);
    if (folderError || linkError) {
      toast({ title: 'Sync failed', description: folderError?.message || linkError?.message, variant: 'destructive' });
      return;
    }
    updateDataFromSync(folders || [], links || []);
    toast({ title: 'Sync complete', description: 'Your data is up to date.' });
  }

  // Updates local state from Supabase data
  function updateDataFromSync(foldersFromDb, linksFromDb) {
    // Convert flat folder list to tree
    function buildFolderTree(flatFolders, parentId = null) {
      return flatFolders
        .filter(f => f.parent_id === parentId)
        .map(f => ({
          id: f.id,
          name: f.name,
          parentId: f.parent_id,
          links: linksFromDb
            .filter(l => l.folder_id === f.id)
            .map(l => ({
              id: l.id,
              name: l.name,
              url: l.url,
              createdAt: new Date(l.created_at),
              updatedAt: new Date(l.updated_at),
              dueDate: l.due_date ? new Date(l.due_date) : null
            })),
          subfolders: buildFolderTree(flatFolders, f.id),
          createdAt: new Date(f.created_at),
          updatedAt: new Date(f.updated_at),
          isExpanded: true
        }));
    }

    // Merge remote folders/links with local data (do not remove local-only data)
    function mergeFolders(localFolders, remoteFolders) {
      // Add remote folders that do not exist locally (by id)
      const localIds = new Set(localFolders.map(f => f.id));
      const merged = [...localFolders];
      for (const rf of remoteFolders) {
        if (!localIds.has(rf.id)) {
          merged.push(rf);
        } else {
          // Merge links and subfolders recursively
          const localFolder = merged.find(f => f.id === rf.id);
          if (localFolder) {
            // Merge links
            const localLinkIds = new Set(localFolder.links.map(l => l.id));
            for (const rl of rf.links) {
              if (!localLinkIds.has(rl.id)) {
                localFolder.links.push(rl);
              }
            }
            // Merge subfolders
            localFolder.subfolders = mergeFolders(localFolder.subfolders, rf.subfolders);
          }
        }
      }
      return merged;
    }

    const remoteTree = buildFolderTree(foldersFromDb);
    setData(prev => ({
      ...prev,
      folders: mergeFolders(prev.folders, remoteTree)
    }));
  }

  // Attach syncAppData and updateDataFromSync to window for SettingsDialog
  if (typeof window !== 'undefined') {
    window.syncAppData = syncAppData;
    window.updateDataFromSync = updateDataFromSync;
  }
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [data, setData] = useState<AppData>(storage.get(null));
  // Fetch user email from Supabase auth and load user-specific data
  useEffect(() => {
    const fetchUser = async () => {
      const { data: userData } = await supabase.auth.getUser();
      const email = userData?.user?.email ?? null;
      const uid = userData?.user?.id ?? null;
      setUserEmail(email);
      setUserId(uid);
      // Load local data for this specific user
      setData(storage.get(email));
      // Try to load cloud backup for this user
      if (uid) {
        const { data: backup }: any = await (supabase as any)
          .from('app_backups')
          .select('data')
          .eq('user_id', uid)
          .single();
        if (backup?.data) {
          setData({ ...storage.get(email), ...backup.data });
        }
      }
    };
    fetchUser();
    // Listen for auth changes
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email ?? null;
      const uid = session?.user?.id ?? null;
      setUserEmail(email);
      setUserId(uid);
      // Load local data for this specific user when auth changes
      setData(storage.get(email));
      if (uid) {
        supabase
          .from('app_backups')
          .select('data')
          .eq('user_id', uid)
          .single()
          .then(({ data: backup }) => {
            if (backup?.data) {
              setData({ ...storage.get(email), ...backup.data });
            }
          });
      }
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

  // Save data to storage whenever it changes (per user) and sync to cloud when logged in
  useEffect(() => {
    storage.set(data, userEmail);
    if (userId) {
      supabase
        .from('app_backups')
        .upsert({ user_id: userId, data }, { onConflict: 'user_id' });
    }
  }, [data, userEmail, userId]);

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
      if (!user?.user?.id) {
        toast({ title: "Not authenticated", description: "Please sign in again." });
        return;
      }
      const { data: linkData, error } = await supabase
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
              id: linkData.id, // Use only Supabase UUID
              name: linkData.name,
              url: linkData.url,
              createdAt: new Date(linkData.created_at),
              updatedAt: new Date(linkData.updated_at),
              dueDate: 'due_date' in linkData ? (linkData.due_date ? new Date(linkData.due_date as string) : null) : null
            }
          ],
          updatedAt: new Date(linkData.updated_at)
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
              <h1 
                className="text-xl font-semibold text-foreground truncate cursor-pointer hover:text-primary transition-colors" 
                onClick={() => setSettingsOpen(true)}
              >
                OrganizeMe
              </h1>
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
            // onSetPassword removed
          />
      {/* FolderPasswordDialog removed */}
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