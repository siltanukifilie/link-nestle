-- Create enum for user roles in shared folders
CREATE TYPE public.folder_role AS ENUM ('owner', 'editor', 'viewer');

-- Create folders table for storing folder data
CREATE TABLE public.folders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  is_shared BOOLEAN DEFAULT FALSE,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create folder_collaborators table for managing shared access
CREATE TABLE public.folder_collaborators (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  folder_id UUID NOT NULL REFERENCES public.folders(id) ON DELETE CASCADE,
  user_email TEXT NOT NULL,
  role public.folder_role NOT NULL DEFAULT 'viewer',
  invited_by UUID NOT NULL,
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(folder_id, user_email)
);

-- Create links table for storing links within folders
CREATE TABLE public.links (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  folder_id UUID NOT NULL REFERENCES public.folders(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folder_collaborators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.links ENABLE ROW LEVEL SECURITY;

-- RLS Policies for folders table
CREATE POLICY "Users can view folders they own or are collaborators of"
ON public.folders
FOR SELECT
USING (
  created_by = auth.uid() OR
  id IN (
    SELECT folder_id FROM public.folder_collaborators 
    WHERE user_email = auth.email() AND accepted_at IS NOT NULL
  )
);

CREATE POLICY "Users can create their own folders"
ON public.folders
FOR INSERT
WITH CHECK (created_by = auth.uid());

CREATE POLICY "Owners can update their folders"
ON public.folders
FOR UPDATE
USING (created_by = auth.uid());

CREATE POLICY "Owners can delete their folders"
ON public.folders
FOR DELETE
USING (created_by = auth.uid());

-- RLS Policies for folder_collaborators table
CREATE POLICY "Users can view collaborators of folders they own or are part of"
ON public.folder_collaborators
FOR SELECT
USING (
  folder_id IN (
    SELECT id FROM public.folders WHERE created_by = auth.uid()
  ) OR
  user_email = auth.email()
);

CREATE POLICY "Folder owners can manage collaborators"
ON public.folder_collaborators
FOR ALL
USING (
  folder_id IN (
    SELECT id FROM public.folders WHERE created_by = auth.uid()
  )
);

-- RLS Policies for links table
CREATE POLICY "Users can view links in folders they have access to"
ON public.links
FOR SELECT
USING (
  folder_id IN (
    SELECT id FROM public.folders 
    WHERE created_by = auth.uid() OR
    id IN (
      SELECT folder_id FROM public.folder_collaborators 
      WHERE user_email = auth.email() AND accepted_at IS NOT NULL
    )
  )
);

CREATE POLICY "Users can create links in folders they have editor+ access to"
ON public.links
FOR INSERT
WITH CHECK (
  created_by = auth.uid() AND
  folder_id IN (
    SELECT id FROM public.folders WHERE created_by = auth.uid()
    UNION
    SELECT folder_id FROM public.folder_collaborators 
    WHERE user_email = auth.email() AND role IN ('owner', 'editor') AND accepted_at IS NOT NULL
  )
);

CREATE POLICY "Users can update links they created or have editor+ access to"
ON public.links
FOR UPDATE
USING (
  created_by = auth.uid() OR
  folder_id IN (
    SELECT id FROM public.folders WHERE created_by = auth.uid()
    UNION
    SELECT folder_id FROM public.folder_collaborators 
    WHERE user_email = auth.email() AND role IN ('owner', 'editor') AND accepted_at IS NOT NULL
  )
);

CREATE POLICY "Users can delete links they created or have editor+ access to"
ON public.links
FOR DELETE
USING (
  created_by = auth.uid() OR
  folder_id IN (
    SELECT id FROM public.folders WHERE created_by = auth.uid()
    UNION
    SELECT folder_id FROM public.folder_collaborators 
    WHERE user_email = auth.email() AND role IN ('owner', 'editor') AND accepted_at IS NOT NULL
  )
);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_folders_updated_at
  BEFORE UPDATE ON public.folders
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_links_updated_at
  BEFORE UPDATE ON public.links
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for all tables
ALTER TABLE public.folders REPLICA IDENTITY FULL;
ALTER TABLE public.folder_collaborators REPLICA IDENTITY FULL;
ALTER TABLE public.links REPLICA IDENTITY FULL;

-- Add tables to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.folders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.folder_collaborators;
ALTER PUBLICATION supabase_realtime ADD TABLE public.links;