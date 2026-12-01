import { NextRequest, NextResponse } from 'next/server';
import { getAllSubscribersAsync } from '@/lib/subscriberService';
import { verifyAdminRequest } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json({ success: false, error: auth.error }, { status: auth.statusCode });
  }

  try {
    const subscribers = await getAllSubscribersAsync();
    return NextResponse.json({ success: true, subscribers });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
