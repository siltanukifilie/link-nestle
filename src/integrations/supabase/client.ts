import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { localMode } from '@/lib/local-mode';
const url = localMode ? undefined : import.meta.env.VITE_SUPABASE_URL;
const key = localMode ? undefined : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!localMode && (!url || !key)) throw new Error('Cloud mode requires Supabase configuration.');
// The legacy integration remains opt-in. No old project credentials are bundled.
export const supabase = createClient<Database>(url || 'https://unused.invalid', key || 'disabled', {
  auth: { storage: localStorage, persistSession: !localMode, autoRefreshToken: !localMode, detectSessionInUrl: !localMode }
});
