/**
 * Fetch and display site/page visit counts from the Aliyun ESA Edge Function (/api/views).
 * Runs on initial load and after every Swup page transition.
 */

interface ViewsResponse {
  sitePv: number | null;
  siteUv: number | null;
  pagePv: number | null;
}

const fmt = (n: number) => n.toLocaleString('zh-CN');

function applyCounts(data: ViewsResponse): void {
  if (typeof data.sitePv === 'number') {
    document.querySelectorAll<HTMLElement>('[data-site-pv]').forEach((el) => {
      el.textContent = fmt(data.sitePv!);
    });
    document.querySelectorAll<HTMLElement>('[data-views-wrap="site-pv"]').forEach((el) => {
      el.classList.remove('hidden');
    });
  }

  if (typeof data.siteUv === 'number') {
    document.querySelectorAll<HTMLElement>('[data-site-uv]').forEach((el) => {
      el.textContent = fmt(data.siteUv!);
    });
    document.querySelectorAll<HTMLElement>('[data-views-wrap="site-uv"]').forEach((el) => {
      el.classList.remove('hidden');
    });
  }

  if (typeof data.pagePv === 'number') {
    document.querySelectorAll<HTMLElement>('[data-page-pv]').forEach((el) => {
      el.textContent = fmt(data.pagePv!);
    });
    document.querySelectorAll<HTMLElement>('[data-views-wrap="page"]').forEach((el) => {
      el.classList.remove('hidden');
    });
  }
}

export function initViews(): void {
  // Skip counting during local dev (where /api/views Edge Function is not running)
  if (import.meta.env.DEV) return;

  const hasAnyTarget =
    document.querySelector('[data-site-pv], [data-site-uv], [data-page-pv]') !== null;
  if (!hasAnyTarget) return;

  const path = window.location.pathname;
  fetch(`/api/views?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    credentials: 'same-origin',
  })
    .then((res) => (res.ok ? (res.json() as Promise<ViewsResponse>) : null))
    .then((data) => {
      if (data) applyCounts(data);
    })
    .catch(() => {
      // Silently ignore network errors so UI stays clean
    });
}
