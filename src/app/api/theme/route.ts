import { NextResponse } from 'next/server';
import { getThemeConfigAsync } from '@/lib/themeService';

export const dynamic = 'force-dynamic';

export async function GET() {
  const theme = await getThemeConfigAsync();
  return NextResponse.json({ success: true, theme });
}
