import fs from 'fs';
import path from 'path';
import { CategoryItem } from '@/types';
import { getStoreFilePath } from '@/lib/storePath';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';

const getStorePath = () => getStoreFilePath('categories_store.json');

export function getAllCategories(): CategoryItem[] {
  try {
    const filePath = getStorePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('[CategoryService] Failed to read categories', e);
  }
  return [];
}

export function saveCategory(catData: Partial<CategoryItem> & { nameEn: string; nameAr: string; slug: string }): CategoryItem {
  const categories = getAllCategories();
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

  try {
    fs.writeFileSync(getStorePath(), JSON.stringify(categories, null, 2), 'utf8');
  } catch (e) {
    console.error('[CategoryService] Failed to write categories', e);
  }

  // Sync to Supabase if configured
  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseServer();
      if (supabase) {
        supabase.from('categories').upsert({
          id: toSave.id,
          name_en: toSave.nameEn,
          name_ar: toSave.nameAr,
          slug: toSave.slug,
          description_en: toSave.descriptionEn,
          description_ar: toSave.descriptionAr,
          image_url: toSave.image,
          sort_order: toSave.order,
          is_active: toSave.isActive,
        }).then(({ error }) => {
          if (error) console.warn('[CategoryService] Supabase sync note:', error.message);
        });
      }
    } catch (sbErr) {}
  }

  return toSave;
}

export function deleteCategory(id: string): boolean {
  const categories = getAllCategories();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length === categories.length) return false;

  try {
    fs.writeFileSync(getStorePath(), JSON.stringify(filtered, null, 2), 'utf8');
  } catch (e) {
    console.error('[CategoryService] Failed to delete category', e);
    return false;
  }

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseServer();
      if (supabase) {
        supabase.from('categories').delete().eq('id', id).then(() => {});
      }
    } catch (e) {}
  }

  return true;
}
