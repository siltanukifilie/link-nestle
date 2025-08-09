-- Second attempt: create tables first, then policies referencing each other
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Ensure folders table exists
CREATE TABLE IF NOT EXISTS public.folders (
  id TEXT PRIMARY KEY,
  owner_user_id UUID NOT NULL,
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Ensure collaborators table exists (depends on folders)
CREATE TABLE IF NOT EXISTS public.folder_collaborators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folder_id TEXT NOT NULL REFERENCES public.folders(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('viewer','editor','owner')),
  invited_by UUID NOT NULL,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_folder_collaborators_folder_id ON public.folder_collaborators(folder_id);
CREATE INDEX IF NOT EXISTS idx_folder_collaborators_user_email ON public.folder_collaborators(user_email);

-- Enable RLS (after tables exist)
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folder_collaborators ENABLE ROW LEVEL SECURITY;

-- Clean existing policies if any
DROP POLICY IF EXISTS "Owners and collaborators can view folders" ON public.folders;
DROP POLICY IF EXISTS "Owners can insert their folders" ON public.folders;
DROP POLICY IF EXISTS "Owners can update their folders" ON public.folders;
DROP POLICY IF EXISTS "Owners can delete their folders" ON public.folders;

DROP POLICY IF EXISTS "Owners and invitees can view collaborators" ON public.folder_collaborators;
DROP POLICY IF EXISTS "Only owners can invite collaborators" ON public.folder_collaborators;
DROP POLICY IF EXISTS "Only owners can update collaborators" ON public.folder_collaborators;
DROP POLICY IF EXISTS "Owners and invitees can delete collaborator rows" ON public.folder_collaborators;

-- Policies for folders (now safe to reference folder_collaborators)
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

CREATE POLICY "Owners can insert their folders"
ON public.folders
FOR INSERT
WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Owners can update their folders"
ON public.folders
FOR UPDATE
USING (owner_user_id = auth.uid())
WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY "Owners can delete their folders"
ON public.folders
FOR DELETE
USING (owner_user_id = auth.uid());

-- Policies for collaborators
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

CREATE POLICY "Only owners can invite collaborators"
ON public.folder_collaborators
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.folders f
    WHERE f.id = folder_id AND f.owner_user_id = auth.uid()
  )
);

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

-- Triggers for updated_at
DROP TRIGGER IF EXISTS update_folders_updated_at ON public.folders;
CREATE TRIGGER update_folders_updated_at
BEFORE UPDATE ON public.folders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_folder_collaborators_updated_at ON public.folder_collaborators;
CREATE TRIGGER update_folder_collaborators_updated_at
BEFORE UPDATE ON public.folder_collaborators
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();