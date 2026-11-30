import { Coupon } from '@/types';
import fs from 'fs';
import path from 'path';
import { getStoreFilePath } from '@/lib/storePath';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import { cleanMojibake } from '@/lib/encodingUtils';

export const defaultCoupons: Coupon[] = [
  {
    id: 'coup-01',
    code: 'ATHEER10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 1000,
    usageLimit: 500,
    timesUsed: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'coup-02',
    code: 'FAMILY15',
    discountType: 'percentage',
    discountValue: 15,
    minOrderAmount: 1400,
    usageLimit: 500,
    timesUsed: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'coup-03',
    code: 'WELCOME100',
    discountType: 'fixed',
    discountValue: 100,
    minOrderAmount: 1000,
    usageLimit: 1000,
    timesUsed: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'coup-04',
    code: 'YOUTH15',
    discountType: 'percentage',
    discountValue: 15,
    minOrderAmount: 1500,
    usageLimit: 200,
    timesUsed: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
];

function getCouponsJsonPath(): string {
  if (typeof window !== 'undefined') return '';
  try {
    return getStoreFilePath('coupons_store.json');
  } catch (e) {
    return path.join(process.cwd(), 'src', 'data', 'coupons_store.json');
  }
}

function loadCouponsFromDisk(): Coupon[] {
  const filePath = getCouponsJsonPath();
  if (typeof window !== 'undefined' || !fs || !fs.existsSync || !filePath) {
    return [...defaultCoupons];
  }
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('[CouponsStore] Error reading coupons_store.json:', err);
  }
  return [...defaultCoupons];
}

function persistCouponsToDisk(coupons: Coupon[]): void {
  const filePath = getCouponsJsonPath();
  if (typeof window !== 'undefined' || !fs || !fs.writeFileSync || !filePath) {
    return;
  }
  try {
    fs.writeFileSync(filePath, JSON.stringify(coupons, null, 2), 'utf8');
  } catch (err) {
    console.warn('[CouponsStore] Notice: Could not write coupons to disk');
  }
}

const globalForCoupons = global as unknown as { currentCoupons?: Coupon[] };
export const currentCoupons: Coupon[] = globalForCoupons.currentCoupons || loadCouponsFromDisk();
globalForCoupons.currentCoupons = currentCoupons;

let lastCouponSyncTime = 0;
const COUPON_CACHE_TTL_MS = 1000;

// Durable cloud persistence to Supabase
async function persistCouponsState(): Promise<void> {
  persistCouponsToDisk(currentCoupons);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        await supabase.from('store_settings').upsert({
          id: 'coupons_row',
          cairo_showrooms_ar: JSON.stringify(currentCoupons),
          updated_at: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('[CouponsStore] Error saving coupons to store_settings:', err);
      }
    }
  }
}

// Background sync to Supabase PostgreSQL table 'coupons'
async function syncCouponToSupabase(coupon: Coupon, action: 'upsert' | 'delete') {
  if (!isSupabaseConfigured()) return;
  const supabase = getSupabaseServer();
  if (!supabase) return;

  try {
    if (action === 'delete') {
      await supabase.from('coupons').delete().eq('code', coupon.code);
    } else {
      await supabase.from('coupons').upsert(
        {
          code: coupon.code,
          discount_type: coupon.discountType,
          discount_value: coupon.discountValue,
          min_order_amount: coupon.minOrderAmount || 0,
          usage_limit: coupon.usageLimit || null,
          times_used: coupon.timesUsed || 0,
          is_active: coupon.isActive,
        },
        { onConflict: 'code' }
      );
    }
  } catch (err) {
    console.error('[CouponsStore] Supabase sync error:', err);
  }
}

export const fetchCouponsFromDb = async (): Promise<Coupon[]> => {
  if (Date.now() - lastCouponSyncTime < COUPON_CACHE_TTL_MS && currentCoupons.length > 0) {
    return currentCoupons;
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('cairo_showrooms_ar')
          .eq('id', 'coupons_row')
          .maybeSingle();

        if (!error && data && data.cairo_showrooms_ar) {
          try {
            const raw = cleanMojibake(data.cairo_showrooms_ar);
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              currentCoupons.length = 0;
              currentCoupons.push(...parsed);
              lastCouponSyncTime = Date.now();
              persistCouponsToDisk(currentCoupons);
              return currentCoupons;
            }
          } catch (jsonErr) {
            console.error('[CouponsStore] Failed to parse coupons from Supabase:', jsonErr);
          }
        }
      } catch (err) {
        console.warn('[CouponsStore] Supabase fetch error:', err);
      }
    }
  }

  lastCouponSyncTime = Date.now();
  return currentCoupons;
};

export const getAllCoupons = (): Coupon[] => {
  return currentCoupons;
};

export const getCouponByCode = (code: string): Coupon | undefined => {
  if (!code) return undefined;
  const clean = code.trim().toUpperCase();
  return currentCoupons.find((c) => c.code.toUpperCase() === clean && c.isActive);
};

export const createCoupon = async (coupon: Omit<Coupon, 'id' | 'timesUsed' | 'createdAt'>): Promise<Coupon> => {
  const newCoupon: Coupon = {
    ...coupon,
    id: `coup_${Date.now()}`,
    code: coupon.code.trim().toUpperCase(),
    timesUsed: 0,
    isActive: coupon.isActive !== undefined ? coupon.isActive : true,
    createdAt: new Date().toISOString(),
  };

  currentCoupons.unshift(newCoupon);
  await persistCouponsState();
  syncCouponToSupabase(newCoupon, 'upsert');
  lastCouponSyncTime = 0;
  return newCoupon;
};

export const updateCoupon = async (
  idOrCode: string,
  updates: Partial<Omit<Coupon, 'id' | 'createdAt'>>
): Promise<Coupon | null> => {
  const clean = idOrCode.trim();
  const c = currentCoupons.find(
    (coup) => coup.id === clean || coup.code.toUpperCase() === clean.toUpperCase()
  );
  if (!c) return null;

  if (updates.code) c.code = updates.code.trim().toUpperCase();
  if (updates.discountType) c.discountType = updates.discountType;
  if (typeof updates.discountValue === 'number') c.discountValue = updates.discountValue;
  if (typeof updates.minOrderAmount === 'number') c.minOrderAmount = updates.minOrderAmount;
  if (updates.usageLimit !== undefined) c.usageLimit = updates.usageLimit;
  if (typeof updates.isActive === 'boolean') c.isActive = updates.isActive;

  await persistCouponsState();
  syncCouponToSupabase(c, 'upsert');
  lastCouponSyncTime = 0;
  return c;
};

export const toggleCouponActive = async (idOrCode: string): Promise<Coupon | null> => {
  const clean = idOrCode.trim();
  const c = currentCoupons.find(
    (coup) => coup.id === clean || coup.code.toUpperCase() === clean.toUpperCase()
  );
  if (!c) return null;
  c.isActive = !c.isActive;
  await persistCouponsState();
  syncCouponToSupabase(c, 'upsert');

  try {
    const { syncPromoCodeStatus } = require('@/lib/promotionService');
    syncPromoCodeStatus(c.code, c.isActive);
  } catch (e) {}

  lastCouponSyncTime = 0;
  return c;
};

export const deleteCoupon = async (idOrCode: string): Promise<boolean> => {
  const clean = idOrCode.trim();
  const index = currentCoupons.findIndex(
    (coup) => coup.id === clean || coup.code.toUpperCase() === clean.toUpperCase()
  );
  if (index === -1) return false;
  const [removed] = currentCoupons.splice(index, 1);
  await persistCouponsState();
  if (removed) {
    syncCouponToSupabase(removed, 'delete');
    try {
      const { syncPromoCodeStatus } = require('@/lib/promotionService');
      syncPromoCodeStatus(removed.code, false, true);
    } catch (e) {}
  }
  lastCouponSyncTime = 0;
  return true;
};

export const clearAllCoupons = async (): Promise<void> => {
  currentCoupons.length = 0;
  await persistCouponsState();
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      Promise.resolve(supabase.from('coupons').delete().neq('code', '__NON_EXISTENT__'))
        .then(() => {})
        .catch(() => {});
    }
  }
  lastCouponSyncTime = 0;
};

export const toggleAllCoupons = async (isActive: boolean): Promise<Coupon[]> => {
  currentCoupons.forEach((c) => {
    c.isActive = isActive;
    syncCouponToSupabase(c, 'upsert');
  });
  await persistCouponsState();
  lastCouponSyncTime = 0;
  return currentCoupons;
};

export const resetDefaultCoupons = async (): Promise<Coupon[]> => {
  currentCoupons.length = 0;
  defaultCoupons.forEach((c) => {
    currentCoupons.push({ ...c, createdAt: new Date().toISOString() });
    syncCouponToSupabase(c, 'upsert');
  });
  await persistCouponsState();
  lastCouponSyncTime = 0;
  return currentCoupons;
};
