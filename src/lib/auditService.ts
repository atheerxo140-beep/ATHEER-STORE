import fs from 'fs';
import { AuditLog } from '@/types';
import { getStoreFilePath } from '@/lib/storePath';
import { readStoreSettingsJson, writeStoreSettingsJson } from '@/lib/supabaseKvStore';

const getStorePath = () => getStoreFilePath('audit_logs_store.json');

export async function getAuditLogsAsync(): Promise<AuditLog[]> {
  const cloud = await readStoreSettingsJson<AuditLog[]>('audit_logs_row');
  if (Array.isArray(cloud)) {
    try {
      fs.writeFileSync(getStorePath(), JSON.stringify(cloud, null, 2), 'utf8');
    } catch (e) {}
    return cloud;
  }
  return getAuditLogs();
}

export function getAuditLogs(): AuditLog[] {
  try {
    const filePath = getStorePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('[AuditService] Failed to read audit logs', e);
  }
  return [];
}

export function logAuditEvent(actorEmail: string, action: string, section: string, details: string, ip?: string): void {
  try {
    const logs = getAuditLogs();
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorEmail: actorEmail || 'system@atheer.store',
      action,
      section,
      details,
      ip,
    };
    logs.unshift(newLog);
    // Keep last 500 audit logs to prevent unbounded growth
    const trimmed = logs.slice(0, 500);
    try {
      fs.writeFileSync(getStorePath(), JSON.stringify(trimmed, null, 2), 'utf8');
    } catch (e) {}
    writeStoreSettingsJson('audit_logs_row', 'AUDIT_LOGS', 'سجل نشاط الإدارة', trimmed).catch((e) =>
      console.warn('[AuditService] Cloud sync warning:', e)
    );
  } catch (e) {
    console.error('[AuditService] Failed to record audit log', e);
  }
}
