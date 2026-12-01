import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import { cleanMojibake } from '@/lib/encodingUtils';

/**
 * Shared Supabase Cloud KV JSON helper backed by `store_settings.cairo_showrooms_ar`.
 * Ensures permanent serverless persistence with strict error checking.
 */
export async function readStoreSettingsJson<T>(rowId: string): Promise<T | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabaseServer();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase
      .from('store_settings')
      .select('cairo_showrooms_ar')
      .eq('id', rowId)
      .maybeSingle();

    if (error || !data?.cairo_showrooms_ar) {
      return null;
    }

    const cleaned = cleanMojibake(data.cairo_showrooms_ar);
    return JSON.parse(cleaned) as T;
  } catch (err) {
    console.warn(`[SupabaseKvStore] Read warning for "${rowId}":`, err);
    return null;
  }
}

export async function writeStoreSettingsJson(
  rowId: string,
  labelEn: string,
  labelAr: string,
  value: unknown
): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabaseServer();
  if (!supabase) return;

  const { error } = await supabase.from('store_settings').upsert({
    id: rowId,
    store_name_en: labelEn,
    store_name_ar: labelAr,
    cairo_showrooms_en: 'ATH_JSON_KV',
    cairo_showrooms_ar: JSON.stringify(value),
    updated_at: new Date().toISOString(),
  });

  if (error) {
    throw new Error(`Supabase cloud save failed for "${rowId}": ${error.message}`);
  }
}
