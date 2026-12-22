import { supabase } from '@/integrations/supabase/client';
import { BACKEND_URL } from '@/integrations/supabase/backend';

/** Asks the backend to log in to the courier with the saved credentials. */
export async function testCourierConnection(code: string): Promise<{ ok: boolean; message: string }> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(`${BACKEND_URL}/functions/v1/courier/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token ?? ''}` },
      body: JSON.stringify({ courier_code: code }),
    });
    const out = await res.json().catch(() => ({}));
    if (res.ok && out.success) return { ok: true, message: out.message ?? 'OK' };
    return { ok: false, message: out.error || out.message || `Error ${res.status}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : 'Network error' };
  }
}
