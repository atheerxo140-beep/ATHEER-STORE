import { NextRequest, NextResponse } from 'next/server';
import { getAllProducts, getProductById, updateProduct } from '@/data/mockProducts';
import { InventoryLog, fetchInventoryLogsFromDb, addInventoryLog } from '@/data/inventoryLogsStore';
import { verifyAdminRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  const [products, logs] = await Promise.all([getAllProducts(), fetchInventoryLogsFromDb(50)]);
  const inventoryItems = products.map((p) => ({
    id: p.id,
    nameEn: p.nameEn,
    nameAr: p.nameAr,
    category: p.category,
    price: p.price,
    inventory: p.inventory ?? 50,
    isLowStock: (p.inventory ?? 50) < 15,
    sizes: p.sizes,
    colors: p.colors,
  }));

  return NextResponse.json({
    success: true,
    items: inventoryItems,
    logs,
  });
}

export async function PUT(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  try {
    const body = await req.json();
    const { productId, adjustment, reason, notes } = body;

    if (!productId || typeof adjustment !== 'number') {
      return NextResponse.json(
        { success: false, error: 'productId and numerical adjustment are required.' },
        { status: 400 }
      );
    }

    const product = await getProductById(productId);
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }

    const currentInventory = product.inventory ?? 50;
    const newInventory = currentInventory + adjustment;

    if (newInventory < 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Adjustment rejected. Current stock is ${currentInventory}. Cannot reduce below 0.`,
        },
        { status: 400 }
      );
    }

    await updateProduct(productId, { inventory: newInventory });

    const log: InventoryLog = {
      id: `inv_log_${Date.now()}`,
      productId: product.id,
      productName: product.nameEn,
      adjustment,
      newTotal: newInventory,
      reason: reason || 'audit_correction',
      notes,
      timestamp: new Date().toISOString(),
    };
    addInventoryLog(log);

    return NextResponse.json({
      success: true,
      productId: product.id,
      previousInventory: currentInventory,
      newInventory,
      log,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
