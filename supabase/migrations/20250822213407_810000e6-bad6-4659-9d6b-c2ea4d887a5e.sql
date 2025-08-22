-- Create app_backups table for storing user data backups
CREATE TABLE IF NOT EXISTS public.app_backups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.app_backups ENABLE ROW LEVEL SECURITY;

-- Create policies for user access
CREATE POLICY "Users can view their own backup" 
ON public.app_backups 
FOR SELECT 
USING (user_id = auth.uid());

CREATE POLICY "Users can create their own backup" 
ON public.app_backups 
FOR INSERT 
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own backup" 
ON public.app_backups 
FOR UPDATE 
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete their own backup" 
ON public.app_backups 
FOR DELETE 
USING (user_id = auth.uid());

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_app_backups_updated_at
BEFORE UPDATE ON public.app_backups
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();