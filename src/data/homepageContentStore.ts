import { HomepageContent } from '@/types';
import fs from 'fs';
import path from 'path';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import { defaultHomepageContent } from './defaultHomepageContent';
import { cleanMojibake } from '@/lib/encodingUtils';
import { getStoreFilePath } from '@/lib/storePath';

export { defaultHomepageContent };

const getJsonPath = () => getStoreFilePath('homepage_content.json');

function loadLocalContent(): HomepageContent {
  try {
    const filePath = getJsonPath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(data);
      if (parsed && parsed.heroTitleEn) {
        return { ...defaultHomepageContent, ...parsed };
      }
    }
  } catch (err) {
    console.error('[HomepageContentStore] Error reading local file:', err);
  }
  return { ...defaultHomepageContent };
}

function persistLocalContent(content: HomepageContent) {
  try {
    const filePath = getJsonPath();
    fs.writeFileSync(filePath, JSON.stringify(content, null, 2), 'utf8');
  } catch (err) {
    console.warn('[HomepageContentStore] Notice: read-only filesystem on serverless runtime.', err);
  }
}

// Global runtime instance
const globalForContent = global as unknown as { currentHomepageContent?: HomepageContent };
export const currentHomepageContent: HomepageContent =
  globalForContent.currentHomepageContent || loadLocalContent();
globalForContent.currentHomepageContent = currentHomepageContent;

let lastContentSyncTime = 0;
const CONTENT_CACHE_TTL_MS = 1000; // 1 second fast sync to prevent stale content flash

export const getHomepageContent = async (): Promise<HomepageContent> => {
  if (Date.now() - lastContentSyncTime < CONTENT_CACHE_TTL_MS && currentHomepageContent.heroTitleEn) {
    return currentHomepageContent;
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const timeoutPromise = new Promise<{ data: any; error: any }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: new Error('Content fetch timeout') }), 1200)
        );

        const fetchPromise = supabase
          .from('store_settings')
          .select('*')
          .eq('id', 'homepage_content_row')
          .single();

        const { data, error } = await Promise.race([fetchPromise, timeoutPromise]);
        lastContentSyncTime = Date.now();

        if (!error && data && data.cairo_showrooms_ar) {
          try {
            const rawJson = cleanMojibake(data.cairo_showrooms_ar);
            const cloudContent = JSON.parse(rawJson) as HomepageContent;
            if (cloudContent && cloudContent.heroTitleAr) {
              // Sanitize Arabic fields
              cloudContent.announcementTextAr = cleanMojibake(cloudContent.announcementTextAr);
              cloudContent.heroBadgeAr = cleanMojibake(cloudContent.heroBadgeAr);
              cloudContent.heroTitleAr = cleanMojibake(cloudContent.heroTitleAr);
              cloudContent.heroSubtitleAr = cleanMojibake(cloudContent.heroSubtitleAr);
              cloudContent.categoriesTitleAr = cleanMojibake(cloudContent.categoriesTitleAr);
              cloudContent.categoriesDescriptionAr = cleanMojibake(cloudContent.categoriesDescriptionAr);
              if (Array.isArray(cloudContent.categories)) {
                cloudContent.categories = cloudContent.categories.map((c) => ({
                  ...c,
                  titleAr: cleanMojibake(c.titleAr),
                  descAr: cleanMojibake(c.descAr),
                  tagAr: cleanMojibake(c.tagAr),
                }));
              }
              const merged: HomepageContent = { ...defaultHomepageContent, ...cloudContent };
              Object.assign(currentHomepageContent, merged);
              return merged;
            }
          } catch (jsonErr) {
            console.warn('[HomepageContentStore] JSON parse error:', jsonErr);
          }
        }
      } catch (err) {
        // Fall back gracefully
      }
    }
  }

  return currentHomepageContent;
};

export const updateHomepageContent = async (
  newContent: Partial<HomepageContent>
): Promise<HomepageContent> => {
  const current = await getHomepageContent();
  const updated: HomepageContent = {
    ...current,
    ...newContent,
    updatedAt: new Date().toISOString(),
  };

  Object.assign(currentHomepageContent, updated);
  persistLocalContent(updated);
  lastContentSyncTime = 0; // Force immediate invalidation across all requests

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const jsonStr = JSON.stringify(updated);
        await supabase
          .from('store_settings')
          .upsert({
            id: 'homepage_content_row',
            store_name_en: 'HOMEPAGE_CONTENT',
            store_name_ar: 'محتوى الواجهة',
            tagline_en: '',
            tagline_ar: '',
            whatsapp_number: '',
            support_email: '',
            default_currency: 'EGP',
            cairo_showrooms_en: 'ATH_CMS_STORAGE',
            cairo_showrooms_ar: jsonStr,
            updated_at: new Date().toISOString(),
          });
      } catch (err) {
        console.warn('[HomepageContentStore] Cloud persistence fallback:', err);
      }
    }
  }

  return updated;
};
