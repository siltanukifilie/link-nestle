-- Add due_date column to links table for optional link deadlines
ALTER TABLE links ADD COLUMN due_date timestamp NULL;
