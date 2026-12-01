'use client';

import { useState, useEffect } from 'react';
import { HomepageContent } from '@/types';
import { adminFetch } from '@/lib/adminAuthClient';
import { useStoreBootstrap } from '@/context/StoreBootstrapContext';

const listeners = new Set<(c: HomepageContent) => void>();

export function notifyHomepageContentUpdated(newContent: HomepageContent) {
  listeners.forEach((l) => l(newContent));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('atheer:content-updated', { detail: newContent }));
  }
}

export function useHomepageContent() {
  const { initialContent } = useStoreBootstrap();
  const [content, setContent] = useState<HomepageContent>(initialContent);
  const [loading, setLoading] = useState(false);

  // Sync whenever server SSR initialContent changes (e.g. after router.refresh())
  useEffect(() => {
    setContent(initialContent);
  }, [initialContent]);

  useEffect(() => {
    const listener = (newContent: HomepageContent) => {
      setContent(newContent);
    };
    listeners.add(listener);

    const handleCustomEvent = (e: Event) => {
      const detail = (e as CustomEvent<HomepageContent>).detail;
      if (detail) setContent(detail);
    };
    window.addEventListener('atheer:content-updated', handleCustomEvent);

    // Fetch live API to catch any updates made during session
    fetch(`/api/homepage-content?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.content) {
          listeners.forEach((l) => l(data.content));
        }
      })
      .catch((err) => {
        console.warn('Failed to load dynamic homepage content:', err);
      });

    return () => {
      listeners.delete(listener);
      window.removeEventListener('atheer:content-updated', handleCustomEvent);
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
        notifyHomepageContentUpdated(data.content);
        return data.content;
      }
    } catch (err) {
      console.error('Failed to update homepage content:', err);
    }
    return null;
  };

  return { content, loading, updateContent };
}
