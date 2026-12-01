'use client';

import { useState, useEffect } from 'react';
import { HomepageContent } from '@/types';
import { adminFetch } from '@/lib/adminAuthClient';
import { useStoreBootstrap } from '@/context/StoreBootstrapContext';

let cachedContent: HomepageContent | null = null;
const listeners = new Set<(c: HomepageContent) => void>();

export function useHomepageContent() {
  const { initialContent, isHydratedFromServer } = useStoreBootstrap();
  const [content, setContent] = useState<HomepageContent>(() => cachedContent || initialContent);
  const [loading, setLoading] = useState(false);

  // Sync SSR initialContent into module cache if not yet set
  if (!cachedContent && isHydratedFromServer) {
    cachedContent = initialContent;
  }

  useEffect(() => {
    const listener = (newContent: HomepageContent) => {
      setContent(newContent);
    };
    listeners.add(listener);

    // Fetch live API to catch any client-side edits made during session
    fetch(`/api/homepage-content?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.content) {
          cachedContent = data.content;
          listeners.forEach((l) => l(data.content));
        }
      })
      .catch((err) => {
        console.warn('Failed to load dynamic homepage content:', err);
      });

    return () => {
      listeners.delete(listener);
    };
  }, []);

  const updateContent = async (updates: Partial<HomepageContent>) => {
    try {
      const res = await adminFetch('/api/admin/homepage-content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (data.success && data.content) {
        cachedContent = data.content;
        listeners.forEach((l) => l(data.content));
        return data.content;
      }
    } catch (err) {
      console.error('Failed to update homepage content:', err);
    }
    return null;
  };

  return { content, loading, updateContent };
}
