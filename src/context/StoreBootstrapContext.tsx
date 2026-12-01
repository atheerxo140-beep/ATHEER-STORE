'use client';

import React, { createContext, useContext } from 'react';
import { HomepageContent, Product, StoreSettings, ThemeConfig } from '@/types';
import { defaultHomepageContent } from '@/data/defaultHomepageContent';
import { defaultStoreSettings } from '@/data/defaultStoreSettings';

interface StoreBootstrapValue {
  initialContent: HomepageContent;
  initialSettings: StoreSettings;
  initialProducts: Product[];
  initialTheme: ThemeConfig | null;
  isHydratedFromServer: boolean;
}

const StoreBootstrapContext = createContext<StoreBootstrapValue>({
  initialContent: defaultHomepageContent,
  initialSettings: defaultStoreSettings,
  initialProducts: [],
  initialTheme: null,
  isHydratedFromServer: false,
});

export const StoreBootstrapProvider: React.FC<{
  initialContent: HomepageContent;
  initialSettings: StoreSettings;
  initialProducts: Product[];
  initialTheme: ThemeConfig;
  children: React.ReactNode;
}> = ({ initialContent, initialSettings, initialProducts, initialTheme, children }) => {
  return (
    <StoreBootstrapContext.Provider
      value={{
        initialContent,
        initialSettings,
        initialProducts,
        initialTheme,
        isHydratedFromServer: true,
      }}
    >
      {children}
    </StoreBootstrapContext.Provider>
  );
};

export const useStoreBootstrap = () => useContext(StoreBootstrapContext);
