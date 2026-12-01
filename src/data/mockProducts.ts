import { Product } from '@/types';
import { cache } from 'react';
import { getSupabaseServer, isSupabaseConfigured } from '@/lib/supabaseServer';
import { cleanMojibake } from '@/lib/encodingUtils';
import fs from 'fs';
import path from 'path';
import { getStoreFilePath } from '@/lib/storePath';
import { revalidatePath } from 'next/cache';

function getProductsJsonPath(): string {
  if (typeof window !== 'undefined') return '';
  try {
    return getStoreFilePath('products_store.json');
  } catch (e) {
    return path.join(process.cwd(), 'src', 'data', 'products_store.json');
  }
}

function loadProductsFromDisk(): Product[] {
  const filePath = getProductsJsonPath();
  if (typeof window !== 'undefined' || !fs || !fs.existsSync || !filePath) {
    return [];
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
    console.error('[ProductsStore] Error reading products_store.json:', err);
  }
  return [];
}

function persistProductsToDisk(products: Product[]): void {
  const filePath = getProductsJsonPath();
  if (typeof window !== 'undefined' || !fs || !fs.writeFileSync || !filePath) {
    return;
  }
  try {
    fs.writeFileSync(filePath, JSON.stringify(products, null, 2), 'utf8');
  } catch (err) {
    console.warn('[ProductsStore] Notice: Could not write products to disk');
  }
}

/**
 * Empty mock fallback - All products are strictly loaded from Supabase database.
 * No hardcoded default products exist in the codebase.
 */
export const mockProducts: Product[] = [];

// Global in-memory cache synchronized with database
const globalForProducts = global as unknown as { currentProducts?: Product[] };
export const currentProducts: Product[] = globalForProducts.currentProducts || loadProductsFromDisk();
globalForProducts.currentProducts = currentProducts;

let lastProductSyncTime = 0;

const fetchAllProductsLive = async (): Promise<Product[]> => {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const timeoutPromise = new Promise<{ data: any; error: any }>((resolve) =>
          setTimeout(() => resolve({ data: null, error: new Error('Products fetch timeout') }), 7500)
        );

        const fetchPromise = supabase
          .from('products')
          .select('*, product_variants(*)')
          .eq('is_active', true)
          .order('created_at', { ascending: true });

        const { data: dbProducts, error } = await Promise.race([fetchPromise, timeoutPromise]);
        lastProductSyncTime = Date.now();

        if (!error && Array.isArray(dbProducts)) {
          const mapped: Product[] = (dbProducts as any[]).map((p: any) => {
            const variants = p.product_variants || [];
            const sizes = Array.from(new Set(variants.map((v: any) => v.size).filter(Boolean))) as string[];
            const colors = Array.from(new Set(variants.map((v: any) => v.color).filter(Boolean))) as string[];
            const totalInventory = variants.reduce((acc: number, v: any) => acc + (v.inventory_quantity || 0), 0);

            return {
              id: p.id,
              nameEn: p.name_en,
              nameAr: cleanMojibake(p.name_ar),
              category: p.category as any,
              categoryLabelEn: p.category_label_en,
              categoryLabelAr: cleanMojibake(p.category_label_ar),
              price: Number(p.price),
              originalPrice: p.original_price ? Number(p.original_price) : undefined,
              image: p.image,
              hoverImage: p.hover_image || p.image,
              badgeEn: p.badge_en,
              badgeAr: cleanMojibake(p.badge_ar),
              descriptionEn: p.description_en || '',
              descriptionAr: cleanMojibake(p.description_ar) || '',
              gsm: p.gsm || 500,
              fitEn: p.fit_en || 'Signature Boxy Oversized',
              fitAr: cleanMojibake(p.fit_ar) || 'قصّة بوكسي أوفرسايز معتمدة',
              fabricEn: p.fabric_en || 'Heavyweight Cotton Fleece Blend (500 GSM Spec)',
              fabricAr: cleanMojibake(p.fabric_ar) || 'مزيج قطن صوف ثقيل فاخر (مواصفات ٥٠٠ جم/م²)',
              colors: colors.length > 0 ? colors : ['Onyx Black'],
              sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
              isComingSoon: Boolean(p.is_coming_soon),
              inventory: variants.length > 0 ? totalInventory : 50,
            };
          });

          // Sync currentProducts in memory and on disk
          currentProducts.length = 0;
          currentProducts.push(...mapped);
          persistProductsToDisk(currentProducts);
          return mapped;
        }
      } catch (err) {
        console.warn('[ProductsStore] Supabase product fetch error:', err);
      }
    }
  }

  return loadProductsFromDisk();
};

// Deduplicate per SSR request using React cache(), always live across HTTP requests
export const getAllProducts = cache(fetchAllProductsLive);

export const getProductById = async (id: string): Promise<Product | undefined> => {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      try {
        const { data: p, error } = await supabase
          .from('products')
          .select('*, product_variants(*)')
          .eq('id', id)
          .eq('is_active', true)
          .maybeSingle();

        if (!error && p) {
          const variants = p.product_variants || [];
          const sizes = Array.from(new Set(variants.map((v: any) => v.size).filter(Boolean))) as string[];
          const colors = Array.from(new Set(variants.map((v: any) => v.color).filter(Boolean))) as string[];
          const totalInventory = variants.reduce((acc: number, v: any) => acc + (v.inventory_quantity || 0), 0);

          return {
            id: p.id,
            nameEn: p.name_en,
            nameAr: cleanMojibake(p.name_ar),
            category: p.category as any,
            categoryLabelEn: p.category_label_en,
            categoryLabelAr: cleanMojibake(p.category_label_ar),
            price: Number(p.price),
            originalPrice: p.original_price ? Number(p.original_price) : undefined,
            image: p.image,
            hoverImage: p.hover_image || p.image,
            badgeEn: p.badge_en,
            badgeAr: cleanMojibake(p.badge_ar),
            descriptionEn: p.description_en || '',
            descriptionAr: cleanMojibake(p.description_ar) || '',
            gsm: p.gsm || 500,
            fitEn: p.fit_en || 'Signature Boxy Oversized',
            fitAr: cleanMojibake(p.fit_ar) || 'قصّة بوكسي أوفرسايز معتمدة',
            fabricEn: p.fabric_en || 'Heavyweight Cotton Fleece Blend (500 GSM Spec)',
            fabricAr: cleanMojibake(p.fabric_ar) || 'مزيج قطن صوف ثقيل فاخر (مواصفات ٥٠٠ جم/م²)',
            colors: colors.length > 0 ? colors : ['Onyx Black'],
            sizes: sizes.length > 0 ? sizes : ['S', 'M', 'L', 'XL'],
            isComingSoon: Boolean(p.is_coming_soon),
            inventory: variants.length > 0 ? totalInventory : 50,
          };
        }
      } catch (err) {
        console.warn('[ProductsStore] ProductById fetch error:', err);
      }
    }
  }

  return currentProducts.find((p) => p.id === id);
};

export const addProduct = async (product: Product): Promise<Product> => {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      const { error } = await supabase.from('products').upsert({
        id: product.id,
        name_en: product.nameEn,
        name_ar: product.nameAr,
        category: product.category,
        category_label_en: product.categoryLabelEn || product.category,
        category_label_ar: product.categoryLabelAr || product.category,
        price: product.price,
        original_price: product.originalPrice || null,
        gsm: product.gsm || 500,
        fit_en: product.fitEn || 'Signature Boxy Oversized',
        fit_ar: product.fitAr || 'قصّة بوكسي أوفرسايز معتمدة',
        fabric_en: product.fabricEn || 'Heavyweight Cotton Fleece Blend (500 GSM Spec)',
        fabric_ar: product.fabricAr || 'مزيج قطن صوف ثقيل فاخر (مواصفات ٥٠٠ جم/م²)',
        description_en: product.descriptionEn || '',
        description_ar: product.descriptionAr || '',
        image: product.image,
        hover_image: product.hoverImage || product.image,
        badge_en: product.badgeEn || null,
        badge_ar: product.badgeAr || null,
        is_active: true,
        is_coming_soon: Boolean(product.isComingSoon),
        created_at: new Date().toISOString(),
      });

      if (error) {
        console.error('[ProductsStore] Supabase product add error:', error);
      }

      // Add default variants
      const sizes = product.sizes && product.sizes.length > 0 ? product.sizes : ['S', 'M', 'L', 'XL', 'XXL'];
      const colors = product.colors && product.colors.length > 0 ? product.colors : ['Onyx Black'];
      const qtyPerVariant = Math.max(1, Math.floor((product.inventory || 50) / (sizes.length * colors.length)));

      for (const color of colors) {
        for (const size of sizes) {
          const sku = `${product.id}-${color.replace(/\s+/g, '').toUpperCase()}-${size}`;
          await supabase.from('product_variants').insert({
            product_id: product.id,
            sku: sku,
            size: size,
            color: color,
            inventory_quantity: qtyPerVariant,
            is_active: true,
          });
        }
      }
    }
  }

  // Update in-memory & disk cache
  currentProducts.unshift(product);
  persistProductsToDisk(currentProducts);
  lastProductSyncTime = 0; // Force immediate refresh

  try {
    revalidatePath('/', 'layout');
  } catch (e) {}

  return product;
};

export const updateProduct = async (id: string, updates: Partial<Product>): Promise<Product | null> => {
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      const dbUpdates: any = {};
      if (updates.nameEn !== undefined) dbUpdates.name_en = updates.nameEn;
      if (updates.nameAr !== undefined) dbUpdates.name_ar = updates.nameAr;
      if (updates.category !== undefined) dbUpdates.category = updates.category;
      if (updates.categoryLabelEn !== undefined) dbUpdates.category_label_en = updates.categoryLabelEn;
      if (updates.categoryLabelAr !== undefined) dbUpdates.category_label_ar = updates.categoryLabelAr;
      if (updates.price !== undefined) dbUpdates.price = updates.price;
      if (updates.originalPrice !== undefined) dbUpdates.original_price = updates.originalPrice;
      if (updates.gsm !== undefined) dbUpdates.gsm = updates.gsm;
      if (updates.fitEn !== undefined) dbUpdates.fit_en = updates.fitEn;
      if (updates.fitAr !== undefined) dbUpdates.fit_ar = updates.fitAr;
      if (updates.fabricEn !== undefined) dbUpdates.fabric_en = updates.fabricEn;
      if (updates.fabricAr !== undefined) dbUpdates.fabric_ar = updates.fabricAr;
      if (updates.descriptionEn !== undefined) dbUpdates.description_en = updates.descriptionEn;
      if (updates.descriptionAr !== undefined) dbUpdates.description_ar = updates.descriptionAr;
      if (updates.image !== undefined) dbUpdates.image = updates.image;
      if (updates.hoverImage !== undefined) dbUpdates.hover_image = updates.hoverImage;
      if (updates.badgeEn !== undefined) dbUpdates.badge_en = updates.badgeEn;
      if (updates.badgeAr !== undefined) dbUpdates.badge_ar = updates.badgeAr;
      if (updates.isComingSoon !== undefined) dbUpdates.is_coming_soon = updates.isComingSoon;

      if (Object.keys(dbUpdates).length > 0) {
        const { error } = await supabase.from('products').update(dbUpdates).eq('id', id);
        if (error) {
          throw new Error(`Supabase product update failed: ${error.message}`);
        }
      }

      // Sync product_variants if sizes, colors, or inventory were modified
      if (updates.sizes !== undefined || updates.colors !== undefined || updates.inventory !== undefined) {
        const existingProduct = await getProductById(id);
        const targetSizes =
          updates.sizes && updates.sizes.length > 0
            ? updates.sizes
            : existingProduct?.sizes && existingProduct.sizes.length > 0
            ? existingProduct.sizes
            : ['S', 'M', 'L', 'XL'];
        const targetColors =
          updates.colors && updates.colors.length > 0
            ? updates.colors
            : existingProduct?.colors && existingProduct.colors.length > 0
            ? existingProduct.colors
            : ['Onyx Black'];
        const targetTotalInventory =
          updates.inventory !== undefined ? Number(updates.inventory) : (existingProduct?.inventory ?? 50);

        const totalCombos = Math.max(1, targetSizes.length * targetColors.length);
        const qtyPerVariant = Math.floor(targetTotalInventory / totalCombos);
        let remainder = targetTotalInventory % totalCombos;

        // Clear and recreate variants so removed sizes/colors never reappear
        await supabase.from('product_variants').delete().eq('product_id', id);
        const variantsToInsert: any[] = [];
        for (const color of targetColors) {
          for (const size of targetSizes) {
            const extra = remainder > 0 ? 1 : 0;
            if (remainder > 0) remainder -= 1;
            const sku = `${id.toUpperCase()}-${color.replace(/\s+/g, '').slice(0, 3).toUpperCase()}-${size}`;
            variantsToInsert.push({
              product_id: id,
              sku,
              size,
              color,
              inventory_quantity: Math.max(0, qtyPerVariant + extra),
              is_active: true,
            });
          }
        }
        if (variantsToInsert.length > 0) {
          const { error: varErr } = await supabase.from('product_variants').insert(variantsToInsert);
          if (varErr) {
            console.warn('[ProductsStore] Variant sync warning:', varErr.message);
          }
        }
      }
    }
  }

  const index = currentProducts.findIndex((p) => p.id === id);
  if (index !== -1) {
    currentProducts[index] = { ...currentProducts[index], ...updates };
    persistProductsToDisk(currentProducts);
  }
  lastProductSyncTime = 0; // Force immediate refresh
  try {
    revalidatePath('/', 'layout');
  } catch (e) {}
  const product = index !== -1 ? currentProducts[index] : (updates as Product);
  return product;
};

export const deleteProduct = async (id: string): Promise<boolean> => {
  // 1. Deactivate in Supabase so it NEVER appears in queries
  if (isSupabaseConfigured()) {
    const supabase = getSupabaseServer();
    if (supabase) {
      // Soft-delete in database (safe against foreign key constraints in order_items)
      await supabase.from('products').update({ is_active: false }).eq('id', id);
      await supabase.from('product_variants').update({ is_active: false }).eq('product_id', id);

      // Attempt hard-delete if no orders reference this product
      try {
        await supabase.from('product_variants').delete().eq('product_id', id);
        await supabase.from('products').delete().eq('id', id);
      } catch (sbErr) {
        // Soft delete above guarantees product will never be returned
      }
    }
  }

  // 2. Remove permanently from in-memory array
  const index = currentProducts.findIndex((p) => p.id === id);
  if (index !== -1) {
    currentProducts.splice(index, 1);
  }

  // 3. Persist updated array to disk
  persistProductsToDisk(currentProducts.filter((p) => p.id !== id));

  // 4. Invalidate sync time so subsequent requests get fresh state
  lastProductSyncTime = 0;

  try {
    revalidatePath('/', 'layout');
  } catch (e) {}

  return true;
};
