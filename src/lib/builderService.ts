import fs from 'fs';
import path from 'path';
import { BuilderSection, BuilderSnapshot } from '@/types';
import { getThemeConfig, getThemeConfigAsync, updateThemeConfig, updateThemeConfigAsync } from '@/lib/themeService';
import { defaultHomepageContent } from '@/data/defaultHomepageContent';
import { getHomepageContent, updateHomepageContent } from '@/data/homepageContentStore';
import { logAuditEvent } from '@/lib/auditService';
import { getStoreFilePath } from '@/lib/storePath';
import { revalidatePath } from 'next/cache';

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

export function saveBuilderDraft(draftData: any, authorEmail: string): boolean {
  try {
    fs.writeFileSync(getDraftPath(), JSON.stringify({ ...draftData, savedAt: new Date().toISOString(), authorEmail }, null, 2), 'utf8');
    logAuditEvent(authorEmail, 'SAVE_DRAFT', 'Builder', 'Saved visual builder draft changes');
    return true;
  } catch (e) {
    console.error('[BuilderService] Failed to save draft', e);
    return false;
  }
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

export function publishBuilderContent(payload: { homepageContent: any; themeConfig?: any; sectionsOrder?: BuilderSection[]; summary?: string }, authorEmail: string): boolean {
  try {
    // 1. Update published homepage_content.json
    let currentContent: any = defaultHomepageContent;
    const contentPath = getContentPath();
    if (fs.existsSync(contentPath)) {
      currentContent = JSON.parse(fs.readFileSync(contentPath, 'utf8'));
    }

    const mergedContent = {
      ...currentContent,
      ...payload.homepageContent,
      sectionsOrder: payload.sectionsOrder || currentContent.sectionsOrder || defaultSectionsOrder,
      updatedAt: new Date().toISOString(),
    };

    fs.writeFileSync(contentPath, JSON.stringify(mergedContent, null, 2), 'utf8');

    // Also persist to Supabase homepage_content_row & theme_row
    updateHomepageContent(mergedContent).catch((e) =>
      console.warn('[BuilderService] Async Supabase homepage publish error:', e)
    );

    // 2. Update theme config if provided
    if (payload.themeConfig) {
      updateThemeConfigAsync(payload.themeConfig).catch((e) =>
        console.warn('[BuilderService] Async Supabase theme publish error:', e)
      );
    }

    // 3. Save snapshot version in versions store
    const versions = getBuilderVersions();
    const newVersionNumber = versions.length + 1;
    const snapshot: any = {
      id: `v-${Date.now()}`,
      version: newVersionNumber,
      timestamp: new Date().toISOString(),
      authorEmail: authorEmail || 'owner@atheer.store',
      summary: payload.summary || `Published version ${newVersionNumber}`,
      homepageContent: mergedContent,
      themeConfig: getThemeConfig(),
      sectionsOrder: mergedContent.sectionsOrder,
    };
    versions.unshift(snapshot);
    // Keep last 30 versions
    fs.writeFileSync(getVersionsPath(), JSON.stringify(versions.slice(0, 30), null, 2), 'utf8');

    // 4. Log audit event
    logAuditEvent(authorEmail, 'PUBLISH_STOREFRONT', 'Builder', `Published website layout v${newVersionNumber}: ${snapshot.summary}`);

    // Clean up draft file
    const draftPath = getDraftPath();
    if (fs.existsSync(draftPath)) {
      try { fs.unlinkSync(draftPath); } catch (e) {}
    }

    // Instant Next.js Cache Invalidation
    try {
      revalidatePath('/', 'layout');
    } catch (e) {}

    return true;
  } catch (e) {
    console.error('[BuilderService] Failed to publish builder content', e);
    return false;
  }
}

export function rollbackBuilderVersion(versionId: string, authorEmail: string): boolean {
  try {
    const versions = getBuilderVersions();
    const target = versions.find((v) => v.id === versionId);
    if (!target) return false;

    // Restore content
    if (target.homepageContent) {
      fs.writeFileSync(getContentPath(), JSON.stringify(target.homepageContent, null, 2), 'utf8');
    }
    // Restore theme
    if (target.themeConfig) {
      updateThemeConfig(target.themeConfig);
    }

    logAuditEvent(authorEmail, 'ROLLBACK_VERSION', 'Builder', `Rolled back website to version ${target.version} (${target.timestamp})`);

    // Instant Next.js Cache Invalidation
    try {
      revalidatePath('/', 'layout');
    } catch (e) {}

    return true;
  } catch (e) {
    console.error('[BuilderService] Failed to rollback version', e);
    return false;
  }
}
