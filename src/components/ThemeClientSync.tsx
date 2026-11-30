'use client';

import { useEffect } from 'react';
import { applyThemeToDom } from '@/lib/themeClient';

export function ThemeClientSync() {
  useEffect(() => {
    // 1. Check localStorage for fast instant activation
    try {
      const saved = localStorage.getItem('atheer_custom_theme');
      if (saved) {
        applyThemeToDom(JSON.parse(saved));
      }
    } catch (e) {}

    // 2. Fetch authoritative theme from Supabase / server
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

    // 3. Listen for changes in other open tabs
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'atheer_custom_theme' && e.newValue) {
        try {
          applyThemeToDom(JSON.parse(e.newValue));
        } catch (err) {}
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  return null;
}
