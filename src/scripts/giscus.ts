/**
 * Mount Giscus comments across Swup page transitions and keep light/dark theme in sync.
 */
let themeObserverBound = false;

function currentTheme(): string {
  return document.documentElement.classList.contains('dark') ? 'dark_dimmed' : 'light';
}

function syncGiscusTheme(): void {
  const iframe = document.querySelector<HTMLIFrameElement>('iframe.giscus-frame');
  if (!iframe?.contentWindow) return;
  iframe.contentWindow.postMessage(
    { giscus: { setConfig: { theme: currentTheme() } } },
    'https://giscus.app',
  );
}

export function initGiscus(): void {
  const container = document.getElementById('giscus-container');
  if (!container) return;

  container.innerHTML = '';
  const script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.setAttribute('data-repo', container.dataset.repo || '');
  script.setAttribute('data-repo-id', container.dataset.repoId || '');
  script.setAttribute('data-category', container.dataset.category || '');
  script.setAttribute('data-category-id', container.dataset.categoryId || '');
  script.setAttribute('data-mapping', container.dataset.mapping || 'og:title');
  script.setAttribute('data-strict', '0');
  script.setAttribute('data-reactions-enabled', '1');
  script.setAttribute('data-emit-metadata', '0');
  script.setAttribute('data-input-position', 'bottom');
  script.setAttribute('data-theme', currentTheme());
  script.setAttribute('data-lang', container.dataset.lang || 'zh-CN');
  script.setAttribute('data-loading', 'lazy');
  container.appendChild(script);

  if (!themeObserverBound) {
    themeObserverBound = true;
    const observer = new MutationObserver(syncGiscusTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
}
