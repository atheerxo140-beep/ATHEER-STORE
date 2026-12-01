import { ShippingZone, EgyptianGovernorate } from '@/types';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import fs from 'fs';
import path from 'path';
import { getStoreFilePath } from '@/lib/storePath';
import { cleanMojibake } from '@/lib/encodingUtils';

export interface GovernorateInfo {
  id: string;
  nameEn: string;
  nameAr: string;
  zoneId: string;
}

export const EGYPTIAN_GOVERNORATES: GovernorateInfo[] = [
  // Cairo & Giza
  { id: 'Cairo', nameEn: 'Cairo', nameAr: 'القاهرة', zoneId: 'cairo-giza' },
  { id: 'Giza', nameEn: 'Giza', nameAr: 'الجيزة', zoneId: 'cairo-giza' },

  // Alexandria & Delta
  { id: 'Alexandria', nameEn: 'Alexandria', nameAr: 'الإسكندرية', zoneId: 'alex-delta' },
  { id: 'Qalyubia', nameEn: 'Qalyubia', nameAr: 'القليوبية', zoneId: 'alex-delta' },
  { id: 'Sharqia', nameEn: 'Sharqia', nameAr: 'الشرقية', zoneId: 'alex-delta' },
  { id: 'Dakahlia', nameEn: 'Dakahlia', nameAr: 'الدقهلية', zoneId: 'alex-delta' },
  { id: 'Beheira', nameEn: 'Beheira', nameAr: 'البحيرة', zoneId: 'alex-delta' },
  { id: 'Gharbia', nameEn: 'Gharbia', nameAr: 'الغربية', zoneId: 'alex-delta' },
  { id: 'Monufia', nameEn: 'Monufia', nameAr: 'المنوفية', zoneId: 'alex-delta' },
  { id: 'Kafr El Sheikh', nameEn: 'Kafr El Sheikh', nameAr: 'كفر الشيخ', zoneId: 'alex-delta' },
  { id: 'Damietta', nameEn: 'Damietta', nameAr: 'دمياط', zoneId: 'alex-delta' },

  // Canal Cities
  { id: 'Port Said', nameEn: 'Port Said', nameAr: 'بورسعيد', zoneId: 'canal-cities' },
  { id: 'Ismailia', nameEn: 'Ismailia', nameAr: 'الإسماعيلية', zoneId: 'canal-cities' },
  { id: 'Suez', nameEn: 'Suez', nameAr: 'السويس', zoneId: 'canal-cities' },

  // Upper Egypt
  { id: 'Faiyum', nameEn: 'Faiyum', nameAr: 'الفيوم', zoneId: 'upper-egypt' },
  { id: 'Beni Suef', nameEn: 'Beni Suef', nameAr: 'بني سويف', zoneId: 'upper-egypt' },
  { id: 'Minya', nameEn: 'Minya', nameAr: 'المنيا', zoneId: 'upper-egypt' },
  { id: 'Asyut', nameEn: 'Asyut', nameAr: 'أسيوط', zoneId: 'upper-egypt' },
  { id: 'Sohag', nameEn: 'Sohag', nameAr: 'سوهاج', zoneId: 'upper-egypt' },
  { id: 'Qena', nameEn: 'Qena', nameAr: 'قنا', zoneId: 'upper-egypt' },
  { id: 'Luxor', nameEn: 'Luxor', nameAr: 'الأقصر', zoneId: 'upper-egypt' },
  { id: 'Aswan', nameEn: 'Aswan', nameAr: 'أسوان', zoneId: 'upper-egypt' },

  // Frontier & Coastal
  { id: 'Red Sea', nameEn: 'Red Sea (Hurghada / El Gouna)', nameAr: 'البحر الأحمر (الغردقة / الجونة)', zoneId: 'coastal-remote' },
  { id: 'South Sinai', nameEn: 'South Sinai (Sharm El Sheikh / Dahab)', nameAr: 'جنوب سيناء (شرم الشيخ / دهب)', zoneId: 'coastal-remote' },
  { id: 'North Sinai', nameEn: 'North Sinai', nameAr: 'شمال سيناء', zoneId: 'coastal-remote' },
  { id: 'Matrouh', nameEn: 'Matrouh (North Coast / Marsa Matrouh)', nameAr: 'مطروح (الساحل الشمالي / مرسى مطروح)', zoneId: 'coastal-remote' },
  { id: 'New Valley', nameEn: 'New Valley', nameAr: 'الوادي الجديد', zoneId: 'coastal-remote' },
];

export const defaultEgyptianShippingZones: ShippingZone[] = [
  {
    id: 'cairo-giza',
    nameEn: 'Greater Cairo & Giza (Cairo, Giza, New Cairo, 6th October)',
    nameAr: 'القاهرة الكبرى والجيزة (القاهرة، الجيزة، التجمع، الشيخ زايد، أكتوبر)',
    governorates: ['Cairo', 'Giza'],
    baseFee: 60,
    freeShippingThreshold: 1800,
    estimatedDaysEn: 'Provisional 1-2 Business Days (Subject to courier conditions)',
    estimatedDaysAr: 'تقديري ١-٢ أيام عمل (غير مضمون بنسبة ١٠٠٪ حسب شركة الشحن)',
    codAvailable: true,
    isActive: true,
    isProvisional: true,
  },
  {
    id: 'alex-delta',
    nameEn: 'Alexandria & Delta Governorates',
    nameAr: 'الإسكندرية ومحافظات الدلتا (الإسكندرية، البحيرة، طنطا، المنصورة، الزقازيق)',
    governorates: [
      'Alexandria',
      'Qalyubia',
      'Sharqia',
      'Dakahlia',
      'Beheira',
      'Gharbia',
      'Monufia',
      'Kafr El Sheikh',
      'Damietta',
    ],
    baseFee: 75,
    freeShippingThreshold: 2000,
    estimatedDaysEn: 'Provisional 2-3 Business Days (Subject to courier conditions)',
    estimatedDaysAr: 'تقديري ٢-٣ أيام عمل (غير مضمون بنسبة ١٠٠٪)',
    codAvailable: true,
    isActive: true,
    isProvisional: true,
  },
  {
    id: 'canal-cities',
    nameEn: 'Canal Zone (Port Said, Ismailia, Suez)',
    nameAr: 'مدن القناة (بورسعيد، الإسماعيلية، السويس)',
    governorates: ['Port Said', 'Ismailia', 'Suez'],
    baseFee: 85,
    freeShippingThreshold: 2200,
    estimatedDaysEn: 'Provisional 2-3 Business Days (Subject to courier conditions)',
    estimatedDaysAr: 'تقديري ٢-٣ أيام عمل (غير مضمون بنسبة ١٠٠٪)',
    codAvailable: true,
    isActive: true,
    isProvisional: true,
  },
  {
    id: 'upper-egypt',
    nameEn: 'Upper Egypt (Beni Suef, Minya, Asyut, Sohag, Luxor, Aswan)',
    nameAr: 'محافظات الصعيد (بني سويف، الفيوم، المنيا، أسيوط، سوهاج، قنا، الأقصر، أسوان)',
    governorates: ['Faiyum', 'Beni Suef', 'Minya', 'Asyut', 'Sohag', 'Qena', 'Luxor', 'Aswan'],
    baseFee: 95,
    freeShippingThreshold: 2500,
    estimatedDaysEn: 'Provisional 3-4 Business Days (Subject to courier conditions)',
    estimatedDaysAr: 'تقديري ٣-٤ أيام عمل (غير مضمون بنسبة ١٠٠٪)',
    codAvailable: true,
    isActive: true,
    isProvisional: true,
  },
  {
    id: 'coastal-remote',
    nameEn: 'Coastal & Frontier (Red Sea, Hurghada, Sharm El Sheikh, North Coast)',
    nameAr: 'المحافظات الساحلية والحدودية (الغردقة، شرم الشيخ، دهب، الساحل الشمالي)',
    governorates: ['Red Sea', 'South Sinai', 'North Sinai', 'Matrouh', 'New Valley'],
    baseFee: 120,
    freeShippingThreshold: 2800,
    estimatedDaysEn: 'Provisional 3-5 Business Days (Subject to courier conditions)',
    estimatedDaysAr: 'تقديري ٣-٥ أيام عمل (غير مضمون بنسبة ١٠٠٪)',
    codAvailable: true,
    isActive: true,
    isProvisional: true,
  },
];

function getShippingJsonPath(): string {
  if (typeof window !== 'undefined') return '';
  try {
    return getStoreFilePath('shipping_zones_store.json');
  } catch (e) {
    return path.join(process.cwd(), 'src', 'data', 'shipping_zones_store.json');
  }
}

interface ShippingStorageData {
  zones: ShippingZone[];
  governorates: GovernorateInfo[];
}

function loadShippingFromDisk(): ShippingStorageData {
  const filePath = getShippingJsonPath();
  if (typeof window !== 'undefined' || !fs || !fs.existsSync || !filePath) {
    return { zones: [...defaultEgyptianShippingZones], governorates: [...EGYPTIAN_GOVERNORATES] };
  }
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(data);
      if (parsed) {
        if (Array.isArray(parsed)) {
          return { zones: parsed, governorates: [...EGYPTIAN_GOVERNORATES] };
        } else if (parsed.zones && Array.isArray(parsed.zones)) {
          return {
            zones: parsed.zones,
            governorates: Array.isArray(parsed.governorates) ? parsed.governorates : [...EGYPTIAN_GOVERNORATES],
          };
        }
      }
    }
  } catch (err) {
    console.error('[ShippingZonesStore] Error reading shipping_zones_store.json:', err);
  }
  return { zones: [...defaultEgyptianShippingZones], governorates: [...EGYPTIAN_GOVERNORATES] };
}

function persistShippingToDisk(data: ShippingStorageData): void {
  const filePath = getShippingJsonPath();
  if (typeof window !== 'undefined' || !fs || !fs.writeFileSync || !filePath) {
    return;
  }
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('[ShippingZonesStore] Notice: Could not write shipping data to disk');
  }
}

// In-memory runtime cache
const initialData = loadShippingFromDisk();
const globalForShipping = global as unknown as {
  currentEgyptianShippingZones?: ShippingZone[];
  currentGovernorates?: GovernorateInfo[];
};

export const currentEgyptianShippingZones: ShippingZone[] =
  globalForShipping.currentEgyptianShippingZones || initialData.zones;
globalForShipping.currentEgyptianShippingZones = currentEgyptianShippingZones;

export const currentGovernorates: GovernorateInfo[] =
  globalForShipping.currentGovernorates || initialData.governorates;
globalForShipping.currentGovernorates = currentGovernorates;

let lastShippingSyncTime = 0;
const SHIPPING_CACHE_TTL_MS = 0;

export const persistShippingData = async (): Promise<void> => {
  const payload: ShippingStorageData = {
    zones: currentEgyptianShippingZones,
    governorates: currentGovernorates,
  };

  persistShippingToDisk(payload);

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { error } = await supabase.from('store_settings').upsert({
          id: 'shipping_zones_row',
          cairo_showrooms_ar: JSON.stringify(payload),
          updated_at: new Date().toISOString(),
        });
        if (error) {
          throw new Error(`Supabase shipping save failed: ${error.message}`);
        }
      } catch (err: any) {
        console.error('[ShippingZones] Supabase store_settings upsert error:', err);
        throw err;
      }
    }
  }
};

export const fetchShippingZonesFromDb = async (): Promise<{ zones: ShippingZone[]; governorates: GovernorateInfo[] }> => {
  if (Date.now() - lastShippingSyncTime < SHIPPING_CACHE_TTL_MS && currentEgyptianShippingZones.length > 0) {
    return { zones: currentEgyptianShippingZones, governorates: currentGovernorates };
  }

  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('store_settings')
          .select('cairo_showrooms_ar')
          .eq('id', 'shipping_zones_row')
          .maybeSingle();

        if (!error && data && data.cairo_showrooms_ar) {
          try {
            const rawJson = cleanMojibake(data.cairo_showrooms_ar);
            const parsed = JSON.parse(rawJson) as ShippingStorageData;
            if (parsed && Array.isArray(parsed.zones)) {
              currentEgyptianShippingZones.length = 0;
              currentEgyptianShippingZones.push(...parsed.zones);

              if (Array.isArray(parsed.governorates) && parsed.governorates.length > 0) {
                currentGovernorates.length = 0;
                currentGovernorates.push(...parsed.governorates);
              }

              lastShippingSyncTime = Date.now();
              persistShippingToDisk({ zones: currentEgyptianShippingZones, governorates: currentGovernorates });
              return { zones: currentEgyptianShippingZones, governorates: currentGovernorates };
            }
          } catch (jsonErr) {
            console.error('[ShippingZones] Error parsing Supabase shipping JSON:', jsonErr);
          }
        }
      } catch (err) {
        console.warn('[ShippingZones] Supabase fetch error:', err);
      }
    }
  }

  lastShippingSyncTime = Date.now();
  return { zones: currentEgyptianShippingZones, governorates: currentGovernorates };
};

export const getShippingZones = (): ShippingZone[] => {
  return currentEgyptianShippingZones.filter((z) => z.isActive);
};

export const getAllShippingZones = (): ShippingZone[] => {
  return currentEgyptianShippingZones;
};

export const getGovernorates = (): GovernorateInfo[] => {
  return currentGovernorates;
};

export const getShippingZoneById = (zoneId: string): ShippingZone | undefined => {
  return currentEgyptianShippingZones.find((z) => z.id === zoneId);
};

export const getZoneByGovernorate = (govName: string): ShippingZone => {
  const gov = currentGovernorates.find(
    (g) =>
      g.id.toLowerCase() === govName.toLowerCase() ||
      g.nameEn.toLowerCase() === govName.toLowerCase() ||
      g.nameAr === govName
  );
  if (gov) {
    const matched = getShippingZoneById(gov.zoneId);
    if (matched) return matched;
  }
  return currentEgyptianShippingZones[0] || defaultEgyptianShippingZones[0];
};

export const updateShippingZone = async (
  zoneId: string,
  updates: Partial<Omit<ShippingZone, 'id'>>
): Promise<ShippingZone | null> => {
  const index = currentEgyptianShippingZones.findIndex((z) => z.id === zoneId);
  if (index === -1) return null;
  currentEgyptianShippingZones[index] = { ...currentEgyptianShippingZones[index], ...updates };
  await persistShippingData();
  lastShippingSyncTime = 0;
  return currentEgyptianShippingZones[index];
};

export const addShippingZone = async (zone: ShippingZone): Promise<ShippingZone> => {
  currentEgyptianShippingZones.push(zone);
  await persistShippingData();
  lastShippingSyncTime = 0;
  return zone;
};

export const deleteShippingZone = async (zoneId: string): Promise<boolean> => {
  const index = currentEgyptianShippingZones.findIndex((z) => z.id === zoneId);
  if (index === -1) return false;
  currentEgyptianShippingZones.splice(index, 1);
  // Reassign or keep governorates unassigned
  await persistShippingData();
  lastShippingSyncTime = 0;
  return true;
};

// City / Governorate Management Operations
export const addGovernorate = async (gov: { id?: string; nameAr: string; nameEn: string; zoneId: string }): Promise<GovernorateInfo> => {
  const id = gov.id?.trim() || `gov-${Date.now()}`;
  const newGov: GovernorateInfo = {
    id,
    nameAr: gov.nameAr.trim(),
    nameEn: gov.nameEn.trim(),
    zoneId: gov.zoneId,
  };

  // Add to governorates list
  currentGovernorates.push(newGov);

  // Also add to the zone's governorates array if present
  const zone = currentEgyptianShippingZones.find((z) => z.id === gov.zoneId);
  if (zone) {
    if (!zone.governorates.includes(id)) {
      zone.governorates.push(id);
    }
  }

  await persistShippingData();
  lastShippingSyncTime = 0;
  return newGov;
};

export const updateGovernorate = async (
  id: string,
  updates: Partial<GovernorateInfo>
): Promise<GovernorateInfo | null> => {
  const index = currentGovernorates.findIndex((g) => g.id === id);
  if (index === -1) return null;

  const oldZoneId = currentGovernorates[index].zoneId;
  const newZoneId = updates.zoneId || oldZoneId;

  currentGovernorates[index] = { ...currentGovernorates[index], ...updates };

  // If zoneId changed, update both zones' governorates arrays
  if (oldZoneId !== newZoneId) {
    const oldZone = currentEgyptianShippingZones.find((z) => z.id === oldZoneId);
    if (oldZone) {
      oldZone.governorates = oldZone.governorates.filter((gid) => gid !== id && gid !== currentGovernorates[index].nameEn);
    }
    const newZone = currentEgyptianShippingZones.find((z) => z.id === newZoneId);
    if (newZone && !newZone.governorates.includes(id)) {
      newZone.governorates.push(id);
    }
  }

  await persistShippingData();
  lastShippingSyncTime = 0;
  return currentGovernorates[index];
};

export const deleteGovernorate = async (id: string): Promise<boolean> => {
  const index = currentGovernorates.findIndex((g) => g.id === id);
  if (index === -1) return false;

  const gov = currentGovernorates[index];
  const zone = currentEgyptianShippingZones.find((z) => z.id === gov.zoneId);
  if (zone) {
    zone.governorates = zone.governorates.filter((gid) => gid !== id && gid !== gov.nameEn);
  }

  currentGovernorates.splice(index, 1);
  await persistShippingData();
  lastShippingSyncTime = 0;
  return true;
};

export const calculateShippingFee = (
  zoneId: string,
  subtotal: number
): { fee: number; isFree: boolean; zone: ShippingZone | null } => {
  const zone = getShippingZoneById(zoneId);
  if (!zone) {
    return { fee: 60, isFree: false, zone: null }; // default Cairo fee
  }

  if (subtotal >= zone.freeShippingThreshold) {
    return { fee: 0, isFree: true, zone };
  }

  return { fee: zone.baseFee, isFree: false, zone };
};
