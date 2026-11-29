// Connects the app to the self-hosted Laravel backend. Laravel speaks the Supabase HTTP API,
// so every `supabase.from()/rpc()/auth/storage/functions` call works unchanged.
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { BACKEND_PUBLIC_KEY, BACKEND_URL, backendFetch } from './backend';

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(BACKEND_URL, BACKEND_PUBLIC_KEY, {
  auth: {
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
  },
  global: { fetch: backendFetch },
});
