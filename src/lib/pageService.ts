import fs from 'fs';
import { CustomPage } from '@/types';
import { getStoreFilePath } from '@/lib/storePath';
import { readStoreSettingsJson, writeStoreSettingsJson } from '@/lib/supabaseKvStore';

const getStorePath = () => getStoreFilePath('pages_store.json');

function readLocalPages(): CustomPage[] {
  try {
    const filePath = getStorePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('[PageService] Failed to read local pages', e);
  }
  return [];
}

function writeLocalPages(pages: CustomPage[]) {
  try {
    fs.writeFileSync(getStorePath(), JSON.stringify(pages, null, 2), 'utf8');
  } catch (e) {
    console.warn('[PageService] Notice: local write skipped on serverless');
  }
}

export async function getAllPagesAsync(): Promise<CustomPage[]> {
  const cloud = await readStoreSettingsJson<CustomPage[]>('pages_row');
  if (Array.isArray(cloud)) {
    writeLocalPages(cloud);
    return cloud;
  }
  return readLocalPages();
}

export function getAllPages(): CustomPage[] {
  return readLocalPages();
}

export async function getPageBySlugAsync(slug: string): Promise<CustomPage | null> {
  const pages = await getAllPagesAsync();
  const clean = slug.toLowerCase().trim();
  return pages.find((p) => p.slug.toLowerCase().trim() === clean && p.isPublished) || null;
}

export function getPageBySlug(slug: string): CustomPage | null {
  const pages = getAllPages();
  const clean = slug.toLowerCase().trim();
  return pages.find((p) => p.slug.toLowerCase().trim() === clean && p.isPublished) || null;
}

export async function savePageAsync(
  pageData: Partial<CustomPage> & { titleEn: string; titleAr: string; slug: string }
): Promise<CustomPage> {
  const pages = await getAllPagesAsync();
  const slug = pageData.slug.toLowerCase().trim().replace(/[^a-z0-9\-]/g, '-');
  const existingIdx = pages.findIndex((p) => p.slug === slug || (pageData.id && p.id === pageData.id));

  const pageToSave: CustomPage = {
    id: pageData.id || `page-${Date.now()}`,
    slug,
    titleEn: pageData.titleEn.trim(),
    titleAr: pageData.titleAr.trim(),
    seoTitleEn: pageData.seoTitleEn?.trim() || pageData.titleEn.trim(),
    seoTitleAr: pageData.seoTitleAr?.trim() || pageData.titleAr.trim(),
    seoDescriptionEn: pageData.seoDescriptionEn?.trim() || '',
    seoDescriptionAr: pageData.seoDescriptionAr?.trim() || '',
    contentEn: pageData.contentEn || '',
    contentAr: pageData.contentAr || '',
    isPublished: pageData.isPublished !== undefined ? pageData.isPublished : true,
    showInHeader: pageData.showInHeader || false,
    showInFooter: pageData.showInFooter || false,
    updatedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    pages[existingIdx] = pageToSave;
  } else {
    pages.push(pageToSave);
  }

  writeLocalPages(pages);
  await writeStoreSettingsJson('pages_row', 'CMS_PAGES', 'إدارة الصفحات المخصصة', pages);
  return pageToSave;
}

export async function deletePageAsync(id: string): Promise<boolean> {
  const pages = await getAllPagesAsync();
  const filtered = pages.filter((p) => p.id !== id);
  if (filtered.length === pages.length) return false;

  writeLocalPages(filtered);
  await writeStoreSettingsJson('pages_row', 'CMS_PAGES', 'إدارة الصفحات المخصصة', filtered);
  return true;
}
