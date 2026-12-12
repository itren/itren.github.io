/**
 * Initialize unrendered Google AdSense slots safely across initial load and Swup page transitions.
 */
declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

function pushVisibleSlots(): void {
  const slots = document.querySelectorAll<HTMLElement>('ins.adsbygoogle');
  slots.forEach((slot) => {
    if (slot.dataset.adsbygoogleStatus || slot.dataset.adsPushed === 'true') return;
    if (slot.offsetWidth === 0) return;
    slot.dataset.adsPushed = 'true';
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ignore AdSense push errors (e.g., ad blockers or duplicate fills)
    }
  });
}

export function initAdSense(): void {
  // Defer slightly so layout widths are computed after Swup DOM swap
  requestAnimationFrame(() => {
    pushVisibleSlots();
  });
  window.addEventListener('load', pushVisibleSlots, { once: true });
}
