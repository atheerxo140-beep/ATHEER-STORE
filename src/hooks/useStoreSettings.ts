'use client';

import { useState, useEffect } from 'react';
import { StoreSettings } from '@/types';
import { useStoreBootstrap } from '@/context/StoreBootstrapContext';

let cachedSettings: StoreSettings | null = null;
const listeners = new Set<(s: StoreSettings) => void>();

export function useStoreSettings() {
  const { initialSettings, isHydratedFromServer } = useStoreBootstrap();
  const [settings, setSettings] = useState<StoreSettings>(() => cachedSettings || initialSettings);
  const [loading, setLoading] = useState(false);

  if (!cachedSettings && isHydratedFromServer) {
    cachedSettings = initialSettings;
  }

  useEffect(() => {
    const listener = (newSettings: StoreSettings) => {
      setSettings(newSettings);
    };
    listeners.add(listener);

    fetch(`/api/settings?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.settings) {
          cachedSettings = { ...(cachedSettings || initialSettings), ...data.settings };
          listeners.forEach((l) => l(cachedSettings!));
        }
      })
      .catch((err) => {
        console.warn('Failed to load store settings:', err);
      });

    return () => {
      listeners.delete(listener);
    };
  }, [initialSettings]);

  return { settings, loading };
}
