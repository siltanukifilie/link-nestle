-- Enable pgcrypto for UUID generation
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Folders table to track sharing state per local folder id
CREATE TABLE IF NOT EXISTS public.folders (
  id TEXT PRIMARY KEY,                      -- uses the existing client-side folder id
  owner_user_id UUID NOT NULL,              -- Supabase auth user id of the owner
  is_shared BOOLEAN NOT NULL DEFAULT FALSE, -- sharing toggle
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on folders
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;

-- Policies for folders
DROP POLICY IF EXISTS "Owners and collaborators can view folders" ON public.folders;
CREATE POLICY "Owners and collaborators can view folders"
ON public.folders
FOR SELECT
USING (
  owner_user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.folder_collaborators fc
    WHERE fc.folder_id = public.folders.id AND fc.user_email = auth.email()
  )
);

DROP POLICY IF EXISTS "Owners can insert their folders" ON public.folders;
CREATE POLICY "Owners can insert their folders"
ON public.folders
FOR INSERT
WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Owners can update their folders" ON public.folders;
CREATE POLICY "Owners can update their folders"
ON public.folders
FOR UPDATE
USING (owner_user_id = auth.uid())
WITH CHECK (owner_user_id = auth.uid());

DROP POLICY IF EXISTS "Owners can delete their folders" ON public.folders;
CREATE POLICY "Owners can delete their folders"
ON public.folders
FOR DELETE
USING (owner_user_id = auth.uid());

-- Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_folders_updated_at ON public.folders;
CREATE TRIGGER update_folders_updated_at
BEFORE UPDATE ON public.folders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Collaborators table for email invites
CREATE TABLE IF NOT EXISTS public.folder_collaborators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folder_id TEXT NOT NULL REFERENCES public.folders(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('viewer','editor','owner')),
  invited_by UUID NOT NULL,                      -- owner user id
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_folder_collaborators_folder_id ON public.folder_collaborators(folder_id);
CREATE INDEX IF NOT EXISTS idx_folder_collaborators_user_email ON public.folder_collaborators(user_email);

-- Enable RLS on collaborators
ALTER TABLE public.folder_collaborators ENABLE ROW LEVEL SECURITY;

-- Policies for collaborators
DROP POLICY IF EXISTS "Owners and invitees can view collaborators" ON public.folder_collaborators;
CREATE POLICY "Owners and invitees can view collaborators"
ON public.folder_collaborators
FOR SELECT
USING (
  user_email = auth.email()
  OR EXISTS (
    SELECT 1 FROM public.folders f
    WHERE f.id = folder_id AND f.owner_user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Only owners can invite collaborators" ON public.folder_collaborators;
CREATE POLICY "Only owners can invite collaborators"
ON public.folder_collaborators
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.folders f
    WHERE f.id = folder_id AND f.owner_user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Only owners can update collaborators" ON public.folder_collaborators;
CREATE POLICY "Only owners can update collaborators"
ON public.folder_collaborators
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.folders f
    WHERE f.id = folder_id AND f.owner_user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.folders f
    WHERE f.id = folder_id AND f.owner_user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Owners and invitees can delete collaborator rows" ON public.folder_collaborators;
CREATE POLICY "Owners and invitees can delete collaborator rows"
ON public.folder_collaborators
FOR DELETE
USING (
  user_email = auth.email()
  OR EXISTS (
    SELECT 1 FROM public.folders f
    WHERE f.id = folder_id AND f.owner_user_id = auth.uid()
  )
);

-- Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_folder_collaborators_updated_at ON public.folder_collaborators;
CREATE TRIGGER update_folder_collaborators_updated_at
BEFORE UPDATE ON public.folder_collaborators
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();