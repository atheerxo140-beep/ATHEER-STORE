/**
 * Client-Side Dynamic Theme Engine & DOM Synchronizer for ATHEER
 * Safe for browser environments (Zero Node.js dependencies).
 */

export function hexToRgb(hex?: string): string {
  if (!hex) return '197, 168, 128';
  let cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    cleaned = cleaned.split('').map((c) => c + c).join('');
  }
  if (cleaned.length !== 6) return '197, 168, 128';
  const r = parseInt(cleaned.substring(0, 2), 16);
  const g = parseInt(cleaned.substring(2, 4), 16);
  const b = parseInt(cleaned.substring(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return '197, 168, 128';
  return `${r}, ${g}, ${b}`;
}

export function adjustHexBrightness(hex: string, percent: number): string {
  if (!hex) return hex;
  let cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    cleaned = cleaned.split('').map((c) => c + c).join('');
  }
  if (cleaned.length !== 6) return hex;
  const num = parseInt(cleaned, 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.min(255, Math.max(0, (num >> 16) + amt));
  const G = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + amt));
  const B = Math.min(255, Math.max(0, (num & 0x0000ff) + amt));
  return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
}

export function applyThemeToDom(theme: any) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const gold = theme.brandGold || '#C5A880';
  const goldHover = adjustHexBrightness(gold, -15);
  const goldLight = adjustHexBrightness(gold, 25);
  const goldDark = adjustHexBrightness(gold, -35);

  const black = theme.brandBlack || '#0A0A0A';
  const charcoal = theme.brandCharcoal || adjustHexBrightness(black, 10);
  const dark = adjustHexBrightness(black, 16);
  const stone = theme.brandStone || adjustHexBrightness(black, 22);
  const border = theme.brandBorder || adjustHexBrightness(black, 28);
  const ivory = theme.brandIvory || '#FAF9F6';
  const cream = theme.brandCream || '#F0EAE1';

  const root = document.documentElement;
  const isLight = root.classList.contains('theme-light') || root.getAttribute('data-theme') === 'light';

  // 1. Accent & Gold colors apply in both dark & light modes
  root.style.setProperty('--brand-gold', gold);
  root.style.setProperty('--brand-gold-rgb', hexToRgb(gold));
  root.style.setProperty('--brand-gold-hover', goldHover);
  root.style.setProperty('--brand-gold-hover-rgb', hexToRgb(goldHover));
  root.style.setProperty('--brand-gold-light', goldLight);
  root.style.setProperty('--brand-gold-light-rgb', hexToRgb(goldLight));
  root.style.setProperty('--brand-gold-dark', goldDark);
  root.style.setProperty('--brand-gold-dark-rgb', hexToRgb(goldDark));

  // 2. Dark theme background & surface variables
  if (!isLight) {
    root.style.setProperty('--brand-black', black);
    root.style.setProperty('--brand-black-rgb', hexToRgb(black));
    root.style.setProperty('--brand-charcoal', charcoal);
    root.style.setProperty('--brand-charcoal-rgb', hexToRgb(charcoal));
    root.style.setProperty('--brand-dark', dark);
    root.style.setProperty('--brand-dark-rgb', hexToRgb(dark));
    root.style.setProperty('--brand-stone', stone);
    root.style.setProperty('--brand-stone-rgb', hexToRgb(stone));
    root.style.setProperty('--brand-border', border);
    root.style.setProperty('--brand-border-rgb', hexToRgb(border));
    root.style.setProperty('--brand-ivory', ivory);
    root.style.setProperty('--brand-ivory-rgb', hexToRgb(ivory));
    root.style.setProperty('--brand-cream', cream);
    root.style.setProperty('--brand-cream-rgb', hexToRgb(cream));
  } else {
    // In light mode, remove dark inline overrides so light mode styling works
    root.style.removeProperty('--brand-black');
    root.style.removeProperty('--brand-black-rgb');
    root.style.removeProperty('--brand-charcoal');
    root.style.removeProperty('--brand-charcoal-rgb');
    root.style.removeProperty('--brand-dark');
    root.style.removeProperty('--brand-dark-rgb');
    root.style.removeProperty('--brand-stone');
    root.style.removeProperty('--brand-stone-rgb');
    root.style.removeProperty('--brand-border');
    root.style.removeProperty('--brand-border-rgb');
    root.style.removeProperty('--brand-ivory');
    root.style.removeProperty('--brand-ivory-rgb');
    root.style.removeProperty('--brand-cream');
    root.style.removeProperty('--brand-cream-rgb');
  }

  // 3. Persist to localStorage for 0ms flicker on reloads
  try {
    localStorage.setItem('atheer_custom_theme', JSON.stringify(theme));
  } catch (e) {}

  // 4. Notify any listeners across tabs or components
  try {
    window.dispatchEvent(new CustomEvent('atheer-theme-change', { detail: theme }));
  } catch (e) {}
}
