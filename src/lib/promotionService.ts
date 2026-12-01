import fs from 'fs';
import path from 'path';
import { getStoreFilePath } from '@/lib/storePath';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import { cleanMojibake } from '@/lib/encodingUtils';

export interface PromotionRule {
  id: string;
  code?: string;
  titleAr: string;
  titleEn: string;
  descriptionAr?: string;
  descriptionEn?: string;
  type: 'bundle_items' | 'percentage' | 'fixed_amount' | 'free_shipping' | 'buy_x_get_y';
  discountValue: number; // percentage (e.g. 15 for 15%) or fixed EGP (e.g. 100 for 100 EGP)
  minItemsRequired?: number;
  minSpendEgp?: number;
  applicableCategoryId?: string;
  isAutomatic: boolean;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  maxUsesTotal?: number;
  timesUsed: number;
}

function getPromotionsStorePath(): string {
  try {
    return getStoreFilePath('promotions_store.json');
  } catch (e) {
    return path.join(process.cwd(), 'src', 'data', 'promotions_store.json');
  }
}

function readLocalPromotions(): PromotionRule[] {
  try {
    const storePath = getPromotionsStorePath();
    if (fs.existsSync(storePath)) {
      return JSON.parse(fs.readFileSync(storePath, 'utf8'));
    }
  } catch (e) {
    console.error('[promotionService] Error reading promotions:', e);
  }
  return [];
}

function writeLocalPromotions(promos: PromotionRule[]) {
  try {
    const storePath = getPromotionsStorePath();
    fs.writeFileSync(storePath, JSON.stringify(promos, null, 2), 'utf8');
  } catch (e) {
    console.error('[promotionService] Error writing promotions:', e);
  }
}

// Global in-memory cache
const globalForPromotions = global as unknown as { currentPromotions?: PromotionRule[] };
export const currentPromotions: PromotionRule[] =
  globalForPromotions.currentPromotions || readLocalPromotions();
globalForPromotions.currentPromotions = currentPromotions;

let lastPromoSyncTime = 0;
const PROMO_CACHE_TTL_MS = 0;

async function persistPromotionsState(): Promise<void> {
  writeLocalPromotions(currentPromotions);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { error } = await supabase.from('store_settings').upsert({
          id: 'promotions_row',
          cairo_showrooms_ar: JSON.stringify(currentPromotions),
          updated_at: new Date().toISOString(),
        });
        if (error) {
          throw new Error(`Supabase promotions save failed: ${error.message}`);
        }
      } catch (err: any) {
        console.error('[promotionService] Supabase store_settings upsert error:', err);
        throw err;
      }
    }
  }
}

export async function fetchPromotionsFromDb(): Promise<PromotionRule[]> {
  if (Date.now() - lastPromoSyncTime < PROMO_CACHE_TTL_MS && currentPromotions.length > 0) {
    return currentPromotions;
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('cairo_showrooms_ar')
          .eq('id', 'promotions_row')
          .maybeSingle();

        if (!error && data && data.cairo_showrooms_ar) {
          try {
            const raw = cleanMojibake(data.cairo_showrooms_ar);
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              currentPromotions.length = 0;
              currentPromotions.push(...parsed);
              lastPromoSyncTime = Date.now();
              writeLocalPromotions(currentPromotions);
              return currentPromotions;
            }
          } catch (jsonErr) {
            console.error('[promotionService] Failed to parse promotions from Supabase:', jsonErr);
          }
        }
      } catch (err) {
        console.warn('[promotionService] Supabase fetch error:', err);
      }
    }
  }

  lastPromoSyncTime = Date.now();
  return currentPromotions;
}

export async function getAllPromotions(): Promise<PromotionRule[]> {
  return fetchPromotionsFromDb();
}

export function getPromotionByCode(code: string): PromotionRule | undefined {
  if (!code) return undefined;
  const clean = code.trim().toUpperCase();
  return currentPromotions.find((p) => p.code?.toUpperCase() === clean && p.isActive);
}

export async function createPromotion(promo: Omit<PromotionRule, 'id' | 'timesUsed'>): Promise<PromotionRule> {
  const newPromo: PromotionRule = {
    ...promo,
    id: `promo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    code: promo.code ? promo.code.trim().toUpperCase() : undefined,
    timesUsed: 0,
  };

  currentPromotions.push(newPromo);
  await persistPromotionsState();
  lastPromoSyncTime = 0;
  return newPromo;
}

export async function updatePromotion(id: string, updates: Partial<PromotionRule>): Promise<PromotionRule | null> {
  const idx = currentPromotions.findIndex((p) => p.id === id);
  if (idx === -1) return null;

  currentPromotions[idx] = {
    ...currentPromotions[idx],
    ...updates,
    code: updates.code ? updates.code.trim().toUpperCase() : currentPromotions[idx].code,
  };

  await persistPromotionsState();
  lastPromoSyncTime = 0;

  // Synchronize isActive status with couponsStore if code exists
  if (updates.isActive !== undefined && currentPromotions[idx].code) {
    try {
      const { toggleCouponActive, getAllCoupons } = require('@/data/couponsStore');
      const allCoupons = getAllCoupons ? getAllCoupons() : [];
      const matching = allCoupons.find((c: any) => c.code?.toUpperCase() === currentPromotions[idx].code?.toUpperCase());
      if (matching && matching.isActive !== updates.isActive) {
        toggleCouponActive(matching.id);
      }
    } catch (e) {}
  }

  return currentPromotions[idx];
}

export async function deletePromotion(idOrCode: string): Promise<boolean> {
  const clean = idOrCode.trim();
  const target = currentPromotions.find(
    (p) => p.id === clean || (p.code && p.code.toUpperCase() === clean.toUpperCase())
  );
  const idx = currentPromotions.findIndex(
    (p) => p.id === clean || (p.code && p.code.toUpperCase() === clean.toUpperCase())
  );

  if (idx === -1) return false;

  currentPromotions.splice(idx, 1);
  await persistPromotionsState();
  lastPromoSyncTime = 0;

  // Sync deletion across couponsStore and homepage_content
  if (target?.code) {
    try {
      const { deleteCoupon } = require('@/data/couponsStore');
      if (typeof deleteCoupon === 'function') {
        deleteCoupon(target.code);
      }
    } catch (e) {}
  }

  return true;
}

export function syncPromoCodeStatus(code: string, isActive: boolean, isDeleted = false): void {
  if (!code) return;
  const clean = code.trim().toUpperCase();
  if (isDeleted) {
    const idx = currentPromotions.findIndex((p) => p.code?.toUpperCase() === clean);
    if (idx !== -1) {
      currentPromotions.splice(idx, 1);
      persistPromotionsState();
    }
  } else {
    let modified = false;
    for (const p of currentPromotions) {
      if (p.code?.toUpperCase() === clean) {
        p.isActive = isActive;
        modified = true;
      }
    }
    if (modified) {
      persistPromotionsState();
    }
  }
}

export interface PromotionEvaluationResult {
  appliedDiscount: number;
  promoCode?: string;
  promoTitleAr?: string;
  promoTitleEn?: string;
  promoType?: string;
  freeShippingQualified: boolean;
  notes?: string;
}

/**
 * Server-Side Cart & Order Promotion Engine.
 * Evaluates item quantities, subtotal, and entered code.
 * Re-computes discounts strictly from official product data.
 */
export function evaluateCartPromotions(
  totalItemCount: number,
  subtotal: number,
  enteredCode?: string
): PromotionEvaluationResult {
  const activePromos = currentPromotions.filter((p) => p.isActive);
  const result: PromotionEvaluationResult = {
    appliedDiscount: 0,
    freeShippingQualified: subtotal >= 1800,
  };

  const cleanCode = enteredCode?.trim().toUpperCase();

  // 1. Direct Code Evaluation
  if (cleanCode) {
    const promo = activePromos.find((p) => p.code?.toUpperCase() === cleanCode);
    if (promo) {
      const minItems = promo.minItemsRequired || 1;
      const minSpend = promo.minSpendEgp || 0;

      if (totalItemCount >= minItems && subtotal >= minSpend) {
        if (promo.type === 'bundle_items' || promo.type === 'percentage') {
          result.appliedDiscount = Math.round((subtotal * promo.discountValue) / 100);
          result.promoCode = promo.code;
          result.promoTitleAr = promo.titleAr;
          result.promoTitleEn = promo.titleEn;
          result.promoType = promo.type;
        } else if (promo.type === 'fixed_amount') {
          result.appliedDiscount = Math.min(subtotal, promo.discountValue);
          result.promoCode = promo.code;
          result.promoTitleAr = promo.titleAr;
          result.promoTitleEn = promo.titleEn;
          result.promoType = promo.type;
        } else if (promo.type === 'free_shipping') {
          result.freeShippingQualified = true;
          result.promoCode = promo.code;
          result.promoTitleAr = promo.titleAr;
          result.promoTitleEn = promo.titleEn;
        }
      }
    }
  }

  // 2. Automatic Promotions (e.g. 2+ items bundle if no code entered)
  if (result.appliedDiscount === 0 && !cleanCode) {
    const autoBundle = activePromos.find(
      (p) => p.isAutomatic && p.type === 'bundle_items' && (p.minItemsRequired || 2) <= totalItemCount
    );

    if (autoBundle && subtotal >= (autoBundle.minSpendEgp || 0)) {
      result.appliedDiscount = Math.round((subtotal * autoBundle.discountValue) / 100);
      result.promoCode = autoBundle.code || 'AUTO_BUNDLE';
      result.promoTitleAr = autoBundle.titleAr;
      result.promoTitleEn = autoBundle.titleEn;
      result.promoType = autoBundle.type;
    }
  }

  return result;
}
