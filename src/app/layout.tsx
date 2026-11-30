import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeModeProvider } from '@/context/ThemeModeContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { CustomerAuthProvider } from '@/context/CustomerAuthContext';
import { getThemeConfig, generateThemeCss } from '@/lib/themeService';
import { ThemeClientSync } from '@/components/ThemeClientSync';
import { MobileBottomNav } from '@/components/MobileBottomNav';

export const metadata: Metadata = {
  title: 'ATHEER | أثير — Premium Egyptian Streetwear · 500 GSM Heavyweight Drops',
  description: 'The defining premium youth streetwear brand in Egypt. 500 GSM French terry cotton, signature boxy drop-shoulder hoodies, and stylish sweatshirts with cash on delivery and open box inspection.',
  keywords: 'ATHEER, أثير, هوديز ثقيل, سويت شيرت, 500 GSM, Streetwear Egypt, Cash on Delivery, Cairo, Alexandria',
  icons: {
    icon: '/favicon.ico',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F6F0' },
    { media: '(prefers-color-scheme: dark)', color: '#0A0A0A' },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const theme = getThemeConfig();
  const themeStyles = generateThemeCss(theme);

  return (
    <html lang="ar" dir="rtl">
      <head>
        <style id="atheer-theme-vars" dangerouslySetInnerHTML={{ __html: themeStyles }} />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                // 1. Theme Mode (Dark / Light)
                var savedMode = localStorage.getItem('atheer_theme_mode');
                var isLight = savedMode === 'light';
                if (isLight) {
                  document.documentElement.classList.add('theme-light');
                  document.documentElement.setAttribute('data-theme', 'light');
                } else {
                  document.documentElement.classList.remove('theme-light');
                  document.documentElement.setAttribute('data-theme', 'dark');
                }

                // 2. Custom Brand Colors Fast Hydration (0ms flicker)
                var savedTheme = localStorage.getItem('atheer_custom_theme');
                if (savedTheme) {
                  var t = JSON.parse(savedTheme);
                  function hex2rgb(h) {
                    if (!h) return '';
                    var c = h.replace('#', '').trim();
                    if (c.length === 3) c = c.split('').map(function(x){return x+x;}).join('');
                    if (c.length !== 6) return '';
                    return parseInt(c.substring(0,2),16) + ', ' + parseInt(c.substring(2,4),16) + ', ' + parseInt(c.substring(4,6),16);
                  }
                  var r = document.documentElement;
                  if (t.brandGold) {
                    r.style.setProperty('--brand-gold', t.brandGold);
                    r.style.setProperty('--brand-gold-rgb', hex2rgb(t.brandGold));
                  }
                  if (!isLight) {
                    if (t.brandBlack) {
                      r.style.setProperty('--brand-black', t.brandBlack);
                      r.style.setProperty('--brand-black-rgb', hex2rgb(t.brandBlack));
                    }
                    if (t.brandCharcoal) {
                      r.style.setProperty('--brand-charcoal', t.brandCharcoal);
                      r.style.setProperty('--brand-charcoal-rgb', hex2rgb(t.brandCharcoal));
                    }
                    if (t.brandBorder) {
                      r.style.setProperty('--brand-border', t.brandBorder);
                      r.style.setProperty('--brand-border-rgb', hex2rgb(t.brandBorder));
                    }
                    if (t.brandIvory) {
                      r.style.setProperty('--brand-ivory', t.brandIvory);
                      r.style.setProperty('--brand-ivory-rgb', hex2rgb(t.brandIvory));
                    }
                  }
                }
              } catch(e){}
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-brand-black text-brand-ivory antialiased overflow-x-hidden selection:bg-brand-gold selection:text-brand-black">
        <ThemeModeProvider>
          <LanguageProvider>
            <CustomerAuthProvider>
              <CartProvider>
                <WishlistProvider>
                  <ThemeClientSync />
                  {children}
                  <MobileBottomNav />
                </WishlistProvider>
              </CartProvider>
            </CustomerAuthProvider>
          </LanguageProvider>
        </ThemeModeProvider>
      </body>
    </html>
  );
}
