import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/types/database'
import { AppError } from '@/lib/errors'

type DbClient = SupabaseClient<Database>

let _client: DbClient | null = null

// Lazy singleton — server-side only, never import in Client Components
export function getSupabase(): DbClient {
  if (_client) return _client

  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new AppError(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY',
      'CONFIG_ERROR'
    )
  }

  _client = createClient<Database>(url, key)
  return _client
}
