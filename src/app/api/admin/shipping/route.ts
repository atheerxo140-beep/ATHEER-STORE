import { NextRequest, NextResponse } from 'next/server';
import {
  currentEgyptianShippingZones,
  currentGovernorates,
  updateShippingZone,
  fetchShippingZonesFromDb,
  addGovernorate,
  updateGovernorate,
  deleteGovernorate,
  addShippingZone,
  deleteShippingZone,
} from '@/data/shippingZones';
import { verifyAdminRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  const { zones, governorates } = await fetchShippingZonesFromDb();
  return NextResponse.json({
    success: true,
    zones,
    governorates,
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  try {
    const body = await req.json();
    const { action } = body;

    // 1. Add City / Governorate
    if (action === 'ADD_CITY') {
      const { nameAr, nameEn, zoneId } = body;
      if (!nameAr || !zoneId) {
        return NextResponse.json({ success: false, error: 'اسم المدينة والمنطقة مطلوبان' }, { status: 400 });
      }

      const newGov = await addGovernorate({
        nameAr: nameAr.trim(),
        nameEn: nameEn?.trim() || nameAr.trim(),
        zoneId: zoneId.trim(),
      });

      return NextResponse.json({ success: true, city: newGov });
    }

    // 2. Add New Shipping Zone
    if (action === 'ADD_ZONE') {
      const { nameAr, nameEn, baseFee, freeShippingThreshold, estimatedDaysAr, estimatedDaysEn } = body;
      if (!nameAr) {
        return NextResponse.json({ success: false, error: 'اسم منطقة الشحن مطلوب' }, { status: 400 });
      }

      const zoneId = `zone-${Date.now()}`;
      const newZone = await addShippingZone({
        id: zoneId,
        nameAr: nameAr.trim(),
        nameEn: nameEn?.trim() || nameAr.trim(),
        governorates: [],
        baseFee: typeof baseFee === 'number' ? baseFee : 60,
        freeShippingThreshold: typeof freeShippingThreshold === 'number' ? freeShippingThreshold : 2000,
        estimatedDaysAr: estimatedDaysAr || 'تقديري ٢-٣ أيام عمل',
        estimatedDaysEn: estimatedDaysEn || '2-3 Business Days',
        codAvailable: true,
        isActive: true,
        isProvisional: true,
      });

      return NextResponse.json({ success: true, zone: newZone });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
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
    const { action } = body;

    // 1. Update City / Governorate
    if (action === 'UPDATE_CITY') {
      const { cityId, nameAr, nameEn, zoneId } = body;
      if (!cityId) {
        return NextResponse.json({ success: false, error: 'معرف المدينة مطلوب' }, { status: 400 });
      }

      const updatedGov = await updateGovernorate(cityId, {
        ...(nameAr && { nameAr }),
        ...(nameEn && { nameEn }),
        ...(zoneId && { zoneId }),
      });

      if (!updatedGov) {
        return NextResponse.json({ success: false, error: 'المدينة غير موجودة' }, { status: 404 });
      }

      return NextResponse.json({ success: true, city: updatedGov });
    }

    // 2. Update Zone Rates & Info
    const { zoneId, baseFee, freeShippingThreshold, estimatedDaysEn, estimatedDaysAr, isActive, nameAr, nameEn } = body;

    if (!zoneId) {
      return NextResponse.json({ success: false, error: 'zoneId is required' }, { status: 400 });
    }

    const updated = await updateShippingZone(zoneId, {
      ...(typeof baseFee === 'number' && { baseFee }),
      ...(typeof freeShippingThreshold === 'number' && { freeShippingThreshold }),
      ...(typeof estimatedDaysEn === 'string' && { estimatedDaysEn }),
      ...(typeof estimatedDaysAr === 'string' && { estimatedDaysAr }),
      ...(typeof isActive === 'boolean' && { isActive }),
      ...(typeof nameAr === 'string' && { nameAr }),
      ...(typeof nameEn === 'string' && { nameEn }),
    });

    if (!updated) {
      return NextResponse.json({ success: false, error: 'Shipping zone not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      zone: updated,
    });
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
    const cityId = searchParams.get('cityId');
    const zoneId = searchParams.get('zoneId');

    if (cityId) {
      const ok = await deleteGovernorate(cityId);
      return NextResponse.json({ success: ok });
    }

    if (zoneId) {
      const ok = await deleteShippingZone(zoneId);
      return NextResponse.json({ success: ok });
    }

    return NextResponse.json({ success: false, error: 'cityId or zoneId is required' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
