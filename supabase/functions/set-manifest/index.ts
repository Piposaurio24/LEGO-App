// Supabase Edge Function (Deno). Gives the app a set's parts list without giving it the
// Rebrickable key. The rules are in handler.ts; this file only connects the secrets and the table.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';

import { handle, type Deps } from './handler.ts';

/** Supabase provides its keys as a JSON object: { "default": "sb_…", … } */
function keys(name: string): Record<string, string> {
  return JSON.parse(Deno.env.get(name) ?? '{}');
}

const secretKeys = keys('SUPABASE_SECRET_KEYS');
const secretKey = secretKeys.default ?? Object.values(secretKeys)[0];
if (!secretKey) throw new Error('This project has no secret key: create one under Settings > API Keys');

const db = createClient(Deno.env.get('SUPABASE_URL')!, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const deps: Deps = {
  rebrickableKey: Deno.env.get('REBRICKABLE_KEY'),
  publishableKeys: Object.values(keys('SUPABASE_PUBLISHABLE_KEYS')),
  async load(setNum) {
    const { data, error } = await db
      .from('set_manifests')
      .select('payload, fetched_at')
      .eq('set_num', setNum)
      .maybeSingle();
    if (error) throw error;
    return data && { payload: data.payload, fetchedAt: data.fetched_at };
  },
  async save(setNum, payload) {
    const { error } = await db
      .from('set_manifests')
      .upsert({ set_num: setNum, payload, fetched_at: new Date().toISOString() });
    if (error) throw error;
  },
};

Deno.serve((req) => handle(req, deps));
