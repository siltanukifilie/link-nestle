import React, { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ShareIcon } from './icons/CustomAddIcons';
import { Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface SharingDialogProps {
  open: boolean;
  onClose: () => void;
  folderId: string;
  folderName: string;
  isShared: boolean;
  onUpdateSharing: (isShared: boolean) => void;
}

interface Collaborator {
  id: string;
  user_email: string;
  role: 'viewer' | 'editor' | 'owner';
  invited_at: string;
  accepted_at: string | null;
}

const FOLDER_MAP_PREFIX = 'folder_map_';

const getMappedFolderId = (localId: string) => localStorage.getItem(`${FOLDER_MAP_PREFIX}${localId}`);
const setMappedFolderId = (localId: string, remoteId: string) => localStorage.setItem(`${FOLDER_MAP_PREFIX}${localId}`, remoteId);


export const SharingDialog: React.FC<SharingDialogProps> = ({
  open,
  onClose,
  folderId,
  folderName,
  isShared,
  onUpdateSharing
}) => {
  const [localIsShared, setLocalIsShared] = useState(isShared);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'viewer' | 'editor'>('viewer');
  const [isLoading, setIsLoading] = useState(false);
  const [remoteFolderId, setRemoteFolderId] = useState<string | null>(getMappedFolderId(folderId));

  const loadCollaborators = useCallback(async (id?: string) => {
    const fid = id ?? remoteFolderId;
    if (!fid) return;
    try {
      const { data, error } = await supabase
        .from('folder_collaborators')
        .select('*')
        .eq('folder_id', fid)
        .order('invited_at', { ascending: false });

      if (error) throw error;
      setCollaborators(data || []);
    } catch (error) {
      console.error('Error loading collaborators:', error);
      toast.error('Failed to load collaborators');
    }
  }, [remoteFolderId]);

  useEffect(() => {
    const initRemote = async () => {
      if (!open) return;
      const mapped = getMappedFolderId(folderId);
      if (mapped) {
        setRemoteFolderId(mapped);
        try {
          const { data, error } = await supabase
            .from('folders')
            .select('is_shared')
            .eq('id', mapped)
            .single();
          if (!error && data) {
            setLocalIsShared(!!data.is_shared);
            if (data.is_shared) await loadCollaborators(mapped);
          }
        } catch (e) {
          console.error('Failed to load folder sharing state', e);
        }
      } else {
        setLocalIsShared(false);
        setCollaborators([]);
      }
    };
    initRemote();
  }, [open, folderId, loadCollaborators]);

  useEffect(() => {
    setLocalIsShared(isShared);
  }, [isShared]);


  const handleSharingToggle = async (checked: boolean) => {
    setIsLoading(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error('Not authenticated');

      let fid = remoteFolderId;
      if (!fid) {
        // Create remote folder row to track sharing state
        const { data, error } = await supabase
          .from('folders')
          .insert([{ name: folderName, created_by: user.user.id, is_shared: checked }])
          .select('id')
          .single();
        if (error) throw error;
        fid = data?.id as string;
        setMappedFolderId(folderId, fid);
        setRemoteFolderId(fid);
      } else {
        const { error } = await supabase
          .from('folders')
          .update({ is_shared: checked })
          .eq('id', fid);
        if (error) throw error;
      }

      setLocalIsShared(checked);
      onUpdateSharing(checked);
      
      if (!checked && fid) {
        // Remove all collaborators when turning off sharing
        const { error: deleteError } = await supabase
          .from('folder_collaborators')
          .delete()
          .eq('folder_id', fid);
        if (deleteError) throw deleteError;
        setCollaborators([]);
      } else if (checked && fid) {
        await loadCollaborators(fid);
      }

      toast.success(checked ? 'Folder sharing enabled' : 'Folder sharing disabled');
    } catch (error) {
      console.error('Error updating sharing:', error);
      toast.error('Failed to update sharing settings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleInviteCollaborator = async () => {
    if (!newEmail.trim()) {
      toast.error('Please enter an email address');
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }

    // Check if already invited
    if (collaborators.some(c => c.user_email === newEmail)) {
      toast.error('User is already invited to this folder');
      return;
    }

    setIsLoading(true);
    try {
      const { data: user } = await supabase.auth.getUser();
      if (!user.user) throw new Error('Not authenticated');

      let fid = remoteFolderId;
      if (!fid) {
        const { data, error } = await supabase
          .from('folders')
          .insert([{ name: folderName, created_by: user.user.id, is_shared: true }])
          .select('id')
          .single();
        if (error) throw error;
        fid = data?.id as string;
        setMappedFolderId(folderId, fid);
        setRemoteFolderId(fid);
        setLocalIsShared(true);
      }

      const { error: insertError } = await supabase
        .from('folder_collaborators')
        .insert([{ 
          folder_id: fid as string,
          user_email: newEmail,
          role: newRole,
          invited_by: user.user.id
        }]);

      if (insertError) throw insertError;

      setNewEmail('');
      setNewRole('viewer');
      await loadCollaborators();
      toast.success('Invitation sent successfully');
    } catch (error) {
      console.error('Error inviting collaborator:', error);
      toast.error('Failed to send invitation');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveCollaborator = async (collaboratorId: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('folder_collaborators')
        .delete()
        .eq('id', collaboratorId);

      if (error) throw error;

      await loadCollaborators();
      toast.success('Collaborator removed');
    } catch (error) {
      console.error('Error removing collaborator:', error);
      toast.error('Failed to remove collaborator');
    } finally {
      setIsLoading(false);
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'editor':
        return 'bg-accent text-accent-foreground';
      case 'viewer':
        return 'bg-secondary text-secondary-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShareIcon size={20} />
            Share "{folderName}"
          </DialogTitle>
          <DialogDescription>
            Manage who can access this folder and its contents.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Sharing Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="sharing-toggle">Allow others to access this folder</Label>
              <p className="text-sm text-muted-foreground">
                When enabled, you can invite collaborators by email
              </p>
            </div>
            <Switch
              id="sharing-toggle"
              checked={localIsShared}
              onCheckedChange={handleSharingToggle}
              disabled={isLoading}
            />
          </div>

          {/* Collaboration Section */}
          {localIsShared && (
            <div className="space-y-4">
              {/* Invite New Collaborator */}
              <div className="space-y-3">
                <Label>Invite Collaborator</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter email address"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    type="email"
                    className="flex-1"
                  />
                  <Select value={newRole} onValueChange={(value: 'viewer' | 'editor') => setNewRole(value)}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="viewer">Viewer</SelectItem>
                      <SelectItem value="editor">Editor</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button onClick={handleInviteCollaborator} disabled={isLoading} size="icon">
                    <UserPlus size={16} />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Viewers can only see content. Editors can add, edit, and delete.
                </p>
              </div>

              {/* Current Collaborators */}
              {collaborators.length > 0 && (
                <div className="space-y-3">
                  <Label>Current Collaborators</Label>
                  <div className="space-y-2">
                    {collaborators.map((collaborator) => (
                      <div
                        key={collaborator.id}
                        className="flex items-center justify-between p-3 rounded-lg border bg-surface"
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{collaborator.user_email}</span>
                            <Badge variant="secondary" className={getRoleColor(collaborator.role)}>
                              {collaborator.role}
                            </Badge>
                            {!collaborator.accepted_at && (
                              <Badge variant="outline">Pending</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Invited {new Date(collaborator.invited_at).toLocaleDateString()}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveCollaborator(collaborator.id)}
                          disabled={isLoading}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};