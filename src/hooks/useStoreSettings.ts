'use client';

import { useState, useEffect } from 'react';
import { StoreSettings } from '@/types';
import { useStoreBootstrap } from '@/context/StoreBootstrapContext';

const listeners = new Set<(s: StoreSettings) => void>();

export function notifyStoreSettingsUpdated(newSettings: StoreSettings) {
  listeners.forEach((l) => l(newSettings));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('atheer:settings-updated', { detail: newSettings }));
  }
}

export function useStoreSettings() {
  const { initialSettings } = useStoreBootstrap();
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setSettings(initialSettings);
  }, [initialSettings]);

  useEffect(() => {
    const listener = (newSettings: StoreSettings) => {
      setSettings(newSettings);
    };
    listeners.add(listener);

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<StoreSettings>).detail;
      if (detail) setSettings((prev) => ({ ...prev, ...detail }));
    };
    window.addEventListener('atheer:settings-updated', handleCustomEvent);

    fetch(`/api/settings?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.settings) {
          const merged = { ...initialSettings, ...data.settings };
          listeners.forEach((l) => l(merged));
        }
      })
      .catch((err) => {
        console.warn('Failed to load store settings:', err);
      });

    return () => {
      listeners.delete(listener);
      window.removeEventListener('atheer:settings-updated', handleCustomEvent);
    };
  }, [initialSettings]);

  return { settings, loading };
}
