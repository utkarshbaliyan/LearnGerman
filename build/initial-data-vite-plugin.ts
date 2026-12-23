import type { Plugin } from 'vite';

const START = 'async function readInitialRscStream() {';

/**
 * Vinext 0.0.50 streams the page data after the page's HTML. On a long page its script can start
 * before that data is parsed; it then finds nothing and downloads the whole page data again.
 * Let the browser finish reading the HTML first. Pages without inline data still fall back to the download.
 */
export function waitForInitialData(): Plugin {
  return {
    name: 'leselaut-wait-for-initial-data',
    enforce: 'pre',
    transform(code, id) {
      if (!id.split('?')[0].replaceAll('\\', '/').endsWith('/vinext/dist/server/app-browser-entry.js')) return;
      if (code.split(START).length !== 2) this.error('Vinext initial data reader changed; review the wait-for-initial-data compatibility plugin.');
      return { code: code.replace(START, `${START}
	{
		const page = getVinextBrowserGlobal();
		if (document.readyState === "loading" && !page.__VINEXT_RSC__ && !page.__VINEXT_RSC_CHUNKS__ && !page.__VINEXT_RSC_DONE__)
			await new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
	}`), map: null };
    },
  };
}
