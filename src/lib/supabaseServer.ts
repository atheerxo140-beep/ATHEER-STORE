import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Server-side Supabase client
// CRITICAL SECURITY: Uses Modern Secret Key (SUPABASE_SECRET_KEY) or legacy Service Role Key (SUPABASE_SERVICE_ROLE_KEY).
// NEVER import this file into client-side components!

let supabaseServerInstance: SupabaseClient | null = null;
let isSupabaseHealthy = true;
let lastSupabaseFailureTime = 0;
let consecutiveFailures = 0;
const BREAKER_COOLDOWN_MS = 5 * 1000; // 5 seconds quick recovery cooldown

export const isSupabaseConfigured = (): boolean => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !url ||
    !key ||
    url.includes('your-project-id') ||
    url.includes('<') ||
    key.includes('...') ||
    key.includes('<')
  ) {
    return false;
  }

  // Short-lived circuit breaker only after repeated network failures
  if (!isSupabaseHealthy) {
    if (Date.now() - lastSupabaseFailureTime < BREAKER_COOLDOWN_MS) {
      return false;
    }
    // Cooldown passed, allow probe
    isSupabaseHealthy = true;
    consecutiveFailures = 0;
  }

  return true;
};

export const getSupabaseServer = (): SupabaseClient | null => {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!supabaseServerInstance) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey =
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    supabaseServerInstance = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: async (url, options = {}) => {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);

          try {
            const res = await fetch(url, {
              ...options,
              signal: controller.signal,
              cache: 'no-store',
            });
            clearTimeout(timeoutId);
            isSupabaseHealthy = true;
            consecutiveFailures = 0;
            return res;
          } catch (err: any) {
            clearTimeout(timeoutId);
            // Ignore Next.js internal static-generation abort signals
            if (err?.digest === 'DYNAMIC_SERVER_USAGE' || String(err?.message || '').includes('Dynamic server usage')) {
              throw err;
            }
            consecutiveFailures += 1;
            if (consecutiveFailures >= 3) {
              isSupabaseHealthy = false;
              lastSupabaseFailureTime = Date.now();
              console.warn('[Supabase Circuit-Breaker Tripped] Remote host unreachable. Short 5s fallback active.');
            } else {
              console.warn('[Supabase Fetch Warning]', err?.message || err);
            }
            throw err;
          }
        },
      },
    });
  }

  return supabaseServerInstance;
};
