import fs from 'fs';
import { BuilderSection } from '@/types';
import { getThemeConfigAsync, updateThemeConfigAsync } from '@/lib/themeService';
import { defaultHomepageContent } from '@/data/defaultHomepageContent';
import { getHomepageContent, updateHomepageContent } from '@/data/homepageContentStore';
import { logAuditEvent } from '@/lib/auditService';
import { getStoreFilePath } from '@/lib/storePath';
import { revalidatePath } from 'next/cache';
import { readStoreSettingsJson, writeStoreSettingsJson } from '@/lib/supabaseKvStore';

const getVersionsPath = () => getStoreFilePath('builder_versions.json');
const getDraftPath = () => getStoreFilePath('builder_draft.json');
const getContentPath = () => getStoreFilePath('homepage_content.json');

export const defaultSectionsOrder: BuilderSection[] = [
  { id: 'hero', type: 'hero', nameEn: 'Heavyweight Hero Showcase', nameAr: 'شاشة البانر الرئيسية (الهوديز ٥٠٠ جم/م²)', enabled: true, order: 1 },
  { id: 'offers', type: 'offers', nameEn: 'Caesar-Style Promotional Offers', nameAr: 'عروض وباندلات الشتاء (اختار عرضك)', enabled: false, order: 2 },
  { id: 'categories', type: 'categories', nameEn: 'Category Showcase & Garment Lab', nameAr: 'أقسام الكتالوج وتفاصيل الخامات', enabled: true, order: 3 },
  { id: 'products', type: 'products', nameEn: 'Heavyweight Product Grid', nameAr: 'شبكة المنتجات ومواصفات القطع', enabled: true, order: 4 },
  { id: 'story', type: 'story', nameEn: 'Brand Story & Atelier Philosophy', nameAr: 'قصة وفلسفة دار أثير في مصر', enabled: true, order: 5 },
  { id: 'future', type: 'future', nameEn: 'Future Drop Teaser (320 GSM Tees)', nameAr: 'الإصدار القادم (تي شيرتات الصيف)', enabled: true, order: 6 },
  { id: 'features', type: 'features', nameEn: 'Luxury Features & COD Guarantee', nameAr: 'المميزات وضمان المعاينة مع المندوب', enabled: true, order: 7 },
  { id: 'faq', type: 'faq', nameEn: 'Interactive FAQ Accordions', nameAr: 'الأسئلة الشائعة وإرشادات المقاسات', enabled: true, order: 8 },
  { id: 'newsletter', type: 'newsletter', nameEn: 'VIP Drop Club Membership', nameAr: 'نادي النخبة والنشرة البريدية', enabled: true, order: 9 },
];

export async function getSectionsOrderAsync(): Promise<BuilderSection[]> {
  try {
    const liveContent = await getHomepageContent();
    if (Array.isArray(liveContent.sectionsOrder) && liveContent.sectionsOrder.length > 0) {
      return liveContent.sectionsOrder;
    }
  } catch (e) {
    console.warn('[BuilderService] Live sectionsOrder fetch failed, using disk fallback');
  }
  return getSectionsOrder();
}

export function getSectionsOrder(): BuilderSection[] {
  try {
    const filePath = getContentPath();
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (Array.isArray(data.sectionsOrder) && data.sectionsOrder.length > 0) {
        return data.sectionsOrder;
      }
    }
  } catch (e) {
    console.error('[BuilderService] Failed to read sections order', e);
  }
  return defaultSectionsOrder;
}

export async function getBuilderDraftAsync(): Promise<any> {
  const cloud = await readStoreSettingsJson<any>('builder_draft_row');
  if (cloud) return cloud;
  return getBuilderDraft();
}

export function getBuilderDraft(): any {
  try {
    const filePath = getDraftPath();
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error('[BuilderService] Failed to read draft', e);
  }
  return null;
}

export async function saveBuilderDraftAsync(draftData: any, authorEmail: string): Promise<boolean> {
  const payload = { ...draftData, savedAt: new Date().toISOString(), authorEmail };
  try {
    fs.writeFileSync(getDraftPath(), JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {}
  await writeStoreSettingsJson('builder_draft_row', 'BUILDER_DRAFT', 'مسودة المحرر المرئي', payload);
  logAuditEvent(authorEmail, 'SAVE_DRAFT', 'Builder', 'Saved visual builder draft changes');
  return true;
}

export async function getBuilderVersionsAsync(): Promise<any[]> {
  const cloud = await readStoreSettingsJson<any[]>('builder_versions_row');
  if (Array.isArray(cloud)) {
    try {
      fs.writeFileSync(getVersionsPath(), JSON.stringify(cloud, null, 2), 'utf8');
    } catch (e) {}
    return cloud;
  }
  return getBuilderVersions();
}

export function getBuilderVersions(): any[] {
  try {
    const filePath = getVersionsPath();
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {
    console.error('[BuilderService] Failed to read versions', e);
  }
  return [];
}

export async function publishBuilderContentAsync(
  payload: { homepageContent: any; themeConfig?: any; sectionsOrder?: BuilderSection[]; summary?: string },
  authorEmail: string
): Promise<boolean> {
  const currentContent = await getHomepageContent();
  const mergedContent = {
    ...defaultHomepageContent,
    ...currentContent,
    ...payload.homepageContent,
    sectionsOrder: payload.sectionsOrder || currentContent.sectionsOrder || defaultSectionsOrder,
    updatedAt: new Date().toISOString(),
  };

  try {
    fs.writeFileSync(getContentPath(), JSON.stringify(mergedContent, null, 2), 'utf8');
  } catch (e) {}

  await updateHomepageContent(mergedContent);

  if (payload.themeConfig) {
    await updateThemeConfigAsync(payload.themeConfig);
  }

  const versions = await getBuilderVersionsAsync();
  const newVersionNumber = versions.length + 1;
  const currentTheme = await getThemeConfigAsync();
  const snapshot: any = {
    id: `v-${Date.now()}`,
    version: newVersionNumber,
    timestamp: new Date().toISOString(),
    authorEmail: authorEmail || 'owner@atheer.store',
    summary: payload.summary || `Published version ${newVersionNumber}`,
    homepageContent: mergedContent,
    themeConfig: currentTheme,
    sectionsOrder: mergedContent.sectionsOrder,
  };
  versions.unshift(snapshot);
  const trimmedVersions = versions.slice(0, 30);

  try {
    fs.writeFileSync(getVersionsPath(), JSON.stringify(trimmedVersions, null, 2), 'utf8');
  } catch (e) {}
  await writeStoreSettingsJson('builder_versions_row', 'BUILDER_VERSIONS', 'سجل نسخ المحرر المرئي', trimmedVersions);

  logAuditEvent(authorEmail, 'PUBLISH_STOREFRONT', 'Builder', `Published website layout v${newVersionNumber}: ${snapshot.summary}`);

  try {
    const draftPath = getDraftPath();
    if (fs.existsSync(draftPath)) fs.unlinkSync(draftPath);
  } catch (e) {}
  await writeStoreSettingsJson('builder_draft_row', 'BUILDER_DRAFT', 'مسودة المحرر المرئي', null).catch(() => {});

  try {
    revalidatePath('/', 'layout');
  } catch (e) {}

  return true;
}

export async function rollbackBuilderVersionAsync(versionId: string, authorEmail: string): Promise<boolean> {
  const versions = await getBuilderVersionsAsync();
  const target = versions.find((v) => v.id === versionId);
  if (!target) return false;

  if (target.homepageContent) {
    try {
      fs.writeFileSync(getContentPath(), JSON.stringify(target.homepageContent, null, 2), 'utf8');
    } catch (e) {}
    await updateHomepageContent(target.homepageContent);
  }
  if (target.themeConfig) {
    await updateThemeConfigAsync(target.themeConfig);
  }

  logAuditEvent(authorEmail, 'ROLLBACK_VERSION', 'Builder', `Rolled back website to version ${target.version} (${target.timestamp})`);

  try {
    revalidatePath('/', 'layout');
  } catch (e) {}

  return true;
}
