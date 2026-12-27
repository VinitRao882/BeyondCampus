import { createClient } from '@supabase/supabase-js';
import { ENV, isSupabaseConfigured } from './env.js';

export const supabase = isSupabaseConfigured
  ? createClient(ENV.supabaseUrl, ENV.supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
