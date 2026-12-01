import fs from 'fs';
import path from 'path';
import { getStoreFilePath } from '@/lib/storePath';
import { readStoreSettingsJson, writeStoreSettingsJson } from '@/lib/supabaseKvStore';

export interface Subscriber {
  id: string;
  email: string;
  locale: string;
  subscribedAt: string;
  isActive: boolean;
}

function getSubscribersStorePath(): string {
  try {
    return getStoreFilePath('subscribers_store.json');
  } catch (e) {
    return path.join(process.cwd(), 'src', 'data', 'subscribers_store.json');
  }
}

function readSubscribersLocal(): Subscriber[] {
  try {
    const storePath = getSubscribersStorePath();
    if (fs.existsSync(storePath)) {
      return JSON.parse(fs.readFileSync(storePath, 'utf8'));
    }
  } catch (e) {
    console.error('[subscriberService] Error reading subscribers:', e);
  }
  return [];
}

function writeSubscribersLocal(subs: Subscriber[]) {
  try {
    const storePath = getSubscribersStorePath();
    fs.writeFileSync(storePath, JSON.stringify(subs, null, 2), 'utf8');
  } catch (e) {
    console.warn('[subscriberService] Error writing local subscribers:', e);
  }
}

export async function getAllSubscribersAsync(): Promise<Subscriber[]> {
  const cloud = await readStoreSettingsJson<Subscriber[]>('subscribers_row');
  if (Array.isArray(cloud)) {
    writeSubscribersLocal(cloud);
    return cloud;
  }
  return readSubscribersLocal();
}

export function getAllSubscribers(): Subscriber[] {
  return readSubscribersLocal();
}

export async function addSubscriberAsync(email: string, locale: string = 'ar'): Promise<{ success: boolean; isNew: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Invalid email address');
  }

  const subs = await getAllSubscribersAsync();
  const existing = subs.find((s) => s.email.toLowerCase() === cleanEmail);

  if (existing) {
    if (!existing.isActive) {
      existing.isActive = true;
      writeSubscribersLocal(subs);
      await writeStoreSettingsJson('subscribers_row', 'NEWSLETTER_SUBSCRIBERS', 'المشتركون في النشرة البريدية', subs);
    }
    return { success: true, isNew: false };
  }

  subs.push({
    id: `sub-${Date.now()}`,
    email: cleanEmail,
    locale,
    subscribedAt: new Date().toISOString(),
    isActive: true,
  });

  writeSubscribersLocal(subs);
  await writeStoreSettingsJson('subscribers_row', 'NEWSLETTER_SUBSCRIBERS', 'المشتركون في النشرة البريدية', subs);
  return { success: true, isNew: true };
}
