/**
 * spoof-preload.js
 *
 * Injected into the hidden data-fetch windows and the login window so the page's
 * JavaScript sees a consistent *Google Chrome* identity.
 *
 * Why: Cloudflare's bot challenge reads navigator.userAgentData in the page and
 * compares it against the request's User-Agent / Sec-CH-UA headers. Electron's
 * Chromium advertises only a "Chromium" brand (no "Google Chrome"), which both
 * contradicts the spoofed headers we send and looks bot-like on its own —
 * producing an endless "verify you are human" loop, especially through a proxy.
 * Here we add the "Google Chrome" brand to navigator.userAgentData so the page's
 * JS and the headers agree.
 *
 * Runs at document-start (before page scripts), and requires contextIsolation
 * to be disabled on the host window so it shares the page's window object.
 * nodeIntegration stays off, so no Node APIs are exposed to the page.
 */
(() => {
  try {
    const uaData = navigator.userAgentData;
    if (!uaData) return;

    const brands = [
      { brand: 'Not_A Brand', version: '8' },
      { brand: 'Chromium', version: '120' },
      { brand: 'Google Chrome', version: '120' }
    ];
    const fullVersionList = [
      { brand: 'Not_A Brand', version: '8.0.0.0' },
      { brand: 'Chromium', version: '120.0.6099.291' },
      { brand: 'Google Chrome', version: '120.0.6099.291' }
    ];
    const clone = (list) => list.map((b) => ({ ...b }));

    // navigator.userAgentData returns a fresh object per access, so patch the
    // shared prototype (NavigatorUAData.prototype) instead of one instance.
    const proto = Object.getPrototypeOf(uaData);

    Object.defineProperty(proto, 'brands', {
      configurable: true,
      enumerable: true,
      get: () => clone(brands)
    });

    const origGHEV = proto.getHighEntropyValues;
    Object.defineProperty(proto, 'getHighEntropyValues', {
      configurable: true,
      writable: true,
      value: function (hintsReq) {
        return origGHEV.call(this, hintsReq).then((result) => {
          if (result.brands) result.brands = clone(brands);
          if (result.fullVersionList) result.fullVersionList = clone(fullVersionList);
          return result;
        });
      }
    });
  } catch (e) {
    // Never let the spoof break page loading.
  }
})();
