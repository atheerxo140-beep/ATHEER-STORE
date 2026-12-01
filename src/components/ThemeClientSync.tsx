'use client';

import { useEffect } from 'react';
import { applyThemeToDom } from '@/lib/themeClient';
import { ThemeConfig } from '@/types';

export function ThemeClientSync({ serverTheme }: { serverTheme?: ThemeConfig }) {
  useEffect(() => {
    // 1. Apply authoritative server theme immediately & overwrite any stale localStorage cache
    if (serverTheme) {
      applyThemeToDom(serverTheme);
    }

    // 2. Keep synced on live API updates
    fetch(`/api/theme?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.theme) {
          applyThemeToDom(data.theme);
        }
      })
      .catch((err) => {
        console.warn('[ThemeClientSync] Server sync warning', err);
      });

    // 3. Listen for changes across open admin/store tabs
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'atheer_custom_theme' && e.newValue) {
        try {
          applyThemeToDom(JSON.parse(e.newValue));
        } catch (err) {}
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [serverTheme]);

  return null;
}
