import { NextRequest, NextResponse } from 'next/server';
import {
  getAllCoupons,
  fetchCouponsFromDb,
  createCoupon,
  updateCoupon,
  toggleCouponActive,
  deleteCoupon,
  clearAllCoupons,
  toggleAllCoupons,
  resetDefaultCoupons,
} from '@/data/couponsStore';
import { verifyAdminRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  const coupons = await fetchCouponsFromDb();
  return NextResponse.json({
    success: true,
    count: coupons.length,
    coupons,
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  try {
    const body = await req.json();
    const { code, discountType, discountValue, minOrderAmount, usageLimit } = body;

    if (!code || !discountType || typeof discountValue !== 'number' || discountValue <= 0) {
      return NextResponse.json(
        { success: false, error: 'Code, valid discountType, and positive discountValue are required.' },
        { status: 400 }
      );
    }

    const created = await createCoupon({
      code,
      discountType,
      discountValue,
      minOrderAmount: minOrderAmount ? Number(minOrderAmount) : 0,
      usageLimit: usageLimit ? Number(usageLimit) : undefined,
      isActive: true,
    });

    return NextResponse.json({ success: true, coupon: created }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  try {
    const body = await req.json();

    // Batch Actions
    if (body.action === 'deactivate_all') {
      const updated = await toggleAllCoupons(false);
      return NextResponse.json({
        success: true,
        message: 'All coupons deactivated successfully.',
        coupons: updated,
      });
    }

    if (body.action === 'activate_all') {
      const updated = await toggleAllCoupons(true);
      return NextResponse.json({
        success: true,
        message: 'All coupons activated successfully.',
        coupons: updated,
      });
    }

    if (body.action === 'reset_defaults') {
      const updated = await resetDefaultCoupons();
      return NextResponse.json({
        success: true,
        message: 'Default coupons restored successfully.',
        coupons: updated,
      });
    }

    const { id, ...updates } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Coupon ID or action is required.' }, { status: 400 });
    }

    // Check if this is a full edit or a simple toggle
    const hasEditFields =
      updates.code !== undefined ||
      updates.discountType !== undefined ||
      updates.discountValue !== undefined ||
      updates.minOrderAmount !== undefined ||
      updates.usageLimit !== undefined;

    if (hasEditFields || body.action === 'UPDATE') {
      const updated = await updateCoupon(id, {
        ...(updates.code && { code: updates.code }),
        ...(updates.discountType && { discountType: updates.discountType }),
        ...(typeof updates.discountValue === 'number' && { discountValue: updates.discountValue }),
        ...(typeof updates.minOrderAmount === 'number' && { minOrderAmount: updates.minOrderAmount }),
        ...(updates.usageLimit !== undefined && { usageLimit: Number(updates.usageLimit) || undefined }),
        ...(typeof updates.isActive === 'boolean' && { isActive: updates.isActive }),
      });

      if (!updated) {
        return NextResponse.json({ success: false, error: 'Coupon not found.' }, { status: 404 });
      }

      return NextResponse.json({ success: true, coupon: updated });
    }

    // Default: Toggle active/inactive
    const toggled = await toggleCouponActive(id);
    if (!toggled) {
      return NextResponse.json({ success: false, error: 'Coupon not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, coupon: toggled });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const all = searchParams.get('all');

    // Wipe all coupons
    if (all === 'true') {
      await clearAllCoupons();
      return NextResponse.json({
        success: true,
        message: 'All coupons deleted successfully.',
      });
    }

    if (!id) {
      return NextResponse.json({ success: false, error: 'Coupon ID is required.' }, { status: 400 });
    }

    const deleted = await deleteCoupon(id);
    if (!deleted) {
      return NextResponse.json({ success: false, error: 'Coupon not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Coupon deleted successfully.' });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
