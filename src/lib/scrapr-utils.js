import axios from 'axios';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * Reject a promise if it does not settle within `ms`.
 */
export function withTimeout(promise, ms, label = 'provider') {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timeout (${ms}ms)`)), ms);
    })
  ]).finally(() => clearTimeout(timer));
}

/**
 * Some providers return JSON-escaped URLs (https:\/\/...). Normalize them.
 */
export function cleanMediaUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const cleaned = url.replace(/\\\//g, '/').replace(/&amp;/g, '&').trim();
  return /^https?:\/\//i.test(cleaned) ? cleaned : null;
}

/**
 * Run all providers in parallel and resolve with the first non-null result.
 * Each provider is `{ name, run: () => Promise<result|null> }`.
 */
export async function firstSuccessful(providers, { timeoutMs = 15000, tag = 'scraper' } = {}) {
  const errors = [];
  try {
    return await Promise.any(
      providers.map(async ({ name, run }) => {
        try {
          const result = await withTimeout(run(), timeoutMs, name);
          if (!result) throw new Error('empty result');
          return result;
        } catch (err) {
          errors.push(`${name}: ${err.message}`);
          throw err;
        }
      })
    );
  } catch {
    console.warn(`[${tag}] Semua provider gagal ->`, errors.join(' | '));
    return null;
  }
}

/**
 * Follow redirects for short links and return the final URL.
 */
export async function resolveRedirect(url, timeout = 8000) {
  try {
    const res = await axios.get(url, {
      maxRedirects: 10,
      timeout,
      headers: { 'User-Agent': UA },
      validateStatus: () => true
    });
    return res.request?.res?.responseUrl || url;
  } catch {
    return url;
  }
}
