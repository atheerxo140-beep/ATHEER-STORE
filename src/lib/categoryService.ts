import fs from 'fs';
import path from 'path';
import { CategoryItem } from '@/types';
import { getStoreFilePath } from '@/lib/storePath';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import { cleanMojibake } from '@/lib/encodingUtils';
import { getHomepageContent, updateHomepageContent } from '@/data/homepageContentStore';

const getStorePath = () => getStoreFilePath('categories_store.json');

// In-memory cache
const globalForCategories = global as unknown as { currentCategories?: CategoryItem[] };
let lastSyncTime = 0;
const CACHE_TTL_MS = 0;

function loadCategoriesFromDisk(): CategoryItem[] {
  try {
    const filePath = getStorePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('[CategoryService] Failed to read categories from disk', e);
  }
  return [];
}

function persistCategoriesToDisk(categories: CategoryItem[]) {
  try {
    fs.writeFileSync(getStorePath(), JSON.stringify(categories, null, 2), 'utf8');
  } catch (e) {
    console.warn('[CategoryService] Failed to write categories to disk', e);
  }
}

export async function getAllCategories(): Promise<CategoryItem[]> {
  // Check memory cache first
  if (globalForCategories.currentCategories && Date.now() - lastSyncTime < CACHE_TTL_MS) {
    return globalForCategories.currentCategories;
  }

  // 1. Fetch from Supabase store_settings (categories_row)
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('cairo_showrooms_ar')
          .eq('id', 'categories_row')
          .maybeSingle();

        if (!error && data && data.cairo_showrooms_ar) {
          try {
            const parsed = JSON.parse(cleanMojibake(data.cairo_showrooms_ar));
            if (Array.isArray(parsed)) {
              globalForCategories.currentCategories = parsed;
              lastSyncTime = Date.now();
              persistCategoriesToDisk(parsed);
              return parsed;
            }
          } catch (jsonErr) {
            console.error('[CategoryService] Failed to parse Supabase categories JSON', jsonErr);
          }
        }
      } catch (err) {
        console.warn('[CategoryService] Error fetching categories from Supabase:', err);
      }
    }
  }

  // 2. Fallback to disk
  const diskCategories = loadCategoriesFromDisk();
  globalForCategories.currentCategories = diskCategories;
  lastSyncTime = Date.now();
  return diskCategories;
}

export async function saveCategory(
  catData: Partial<CategoryItem> & { nameEn: string; nameAr: string; slug: string }
): Promise<CategoryItem> {
  const categories = await getAllCategories();
  const slug = catData.slug.toLowerCase().trim().replace(/[^a-z0-9\-]/g, '-');
  const existingIdx = categories.findIndex((c) => c.slug === slug || (catData.id && c.id === catData.id));

  const toSave: CategoryItem = {
    id: catData.id || `cat-${Date.now()}`,
    slug,
    nameEn: catData.nameEn.trim(),
    nameAr: catData.nameAr.trim(),
    descriptionEn: catData.descriptionEn?.trim() || '',
    descriptionAr: catData.descriptionAr?.trim() || '',
    image: catData.image?.trim() || 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?q=80&w=1200&auto=format&fit=crop',
    badgeEn: catData.badgeEn?.trim() || '',
    badgeAr: catData.badgeAr?.trim() || '',
    itemCount: catData.itemCount || 0,
    order: catData.order !== undefined ? catData.order : categories.length + 1,
    isActive: catData.isActive !== undefined ? catData.isActive : true,
  };

  if (existingIdx >= 0) {
    categories[existingIdx] = toSave;
  } else {
    categories.push(toSave);
  }

  // Update in-memory & disk
  globalForCategories.currentCategories = categories;
  lastSyncTime = Date.now();
  persistCategoriesToDisk(categories);

  // Sync to Supabase store_settings (durable cloud persistence across serverless reboots)
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseServer();
      if (supabase) {
        const { error } = await supabase.from('store_settings').upsert({
          id: 'categories_row',
          cairo_showrooms_ar: JSON.stringify(categories),
          updated_at: new Date().toISOString(),
        });
        if (error) {
          throw new Error(`Supabase categories save failed: ${error.message}`);
        }
      }
    } catch (sbErr: any) {
      console.error('[CategoryService] Failed to sync category to Supabase:', sbErr);
      throw sbErr;
    }
  }

  // Also synchronize matching homepage showcase category image so uploads reflect on storefront
  try {
    const hc = await getHomepageContent();
    if (Array.isArray(hc.categories)) {
      let modified = false;
      const synced = hc.categories.map((c) => {
        if (c.id === toSave.slug) {
          modified = true;
          return {
            ...c,
            image: toSave.image,
            titleAr: toSave.nameAr || c.titleAr,
            titleEn: toSave.nameEn || c.titleEn,
          };
        }
        return c;
      });
      if (modified) {
        await updateHomepageContent({ categories: synced });
      }
    }
  } catch (e) {}

  return toSave;
}

export async function deleteCategory(id: string): Promise<boolean> {
  const categories = await getAllCategories();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length === categories.length) return false;

  // Update in-memory & disk
  globalForCategories.currentCategories = filtered;
  lastSyncTime = Date.now();
  persistCategoriesToDisk(filtered);

  // Sync to Supabase store_settings
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseServer();
      if (supabase) {
        await supabase.from('store_settings').upsert({
          id: 'categories_row',
          cairo_showrooms_ar: JSON.stringify(filtered),
          updated_at: new Date().toISOString(),
        });
      }
    } catch (e) {
      console.error('[CategoryService] Failed to persist category deletion to Supabase:', e);
    }
  }

  return true;
}
