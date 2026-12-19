import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
const supabaseUrl = metaEnv?.VITE_SUPABASE_URL;
const supabaseAnonKey = metaEnv?.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('https://') &&
    supabaseAnonKey.length > 20
);

export const SESSION_IDLE_TIMEOUT_SENSITIVE_MS = 30 * 60 * 1000; // 30 minutes
export const SESSION_IDLE_TIMEOUT_STANDARD_MS = 2 * 60 * 60 * 1000; // 2 hours
export const SENSITIVE_ROLES = ['super_admin', 'admin', 'accountant', 'principal'] as const;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

export class DbOperationError extends Error {
  readonly code: string;
  readonly table: string;
  readonly module: string;

  constructor(message: string, opts: { code?: string; table?: string; module?: string } = {}) {
    super(message);
    this.name = 'DbOperationError';
    this.code = opts.code ?? 'DB_ERROR';
    this.table = opts.table ?? 'unknown';
    this.module = opts.module ?? 'general';
  }
}

export function requireSupabaseClient(): SupabaseClient {
  if (!supabase || !isSupabaseConfigured) {
    throw new DbOperationError(
      'Supabase client is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      { code: 'NOT_CONFIGURED', module: 'config' }
    );
  }
  return supabase;
}
