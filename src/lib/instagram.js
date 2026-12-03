import * as scrapr from '@coflyn/scrapr';
import { firstSuccessful, cleanMediaUrl, resolveRedirect } from './scrapr-utils.js';

/**
 * Normalize Instagram URLs:
 * - resolve /share/ short links
 * - strip tracking query strings (?igsh=, ?utm_source=, ...)
 */
async function normalizeInstagramUrl(rawUrl) {
  let url = rawUrl.trim();
  if (/instagram\.com\/share\//i.test(url)) {
    url = await resolveRedirect(url);
  }
  return url.split('?')[0].split('#')[0];
}

/**
 * Normalize @coflyn/scrapr Instagram output ({ status, result: { downloads: [...] } }).
 */
function fromScrapr(res) {
  if (!res?.status || !res.result) return null;
  const { title, thumbnail, author, downloads = [] } = res.result;
  if (!Array.isArray(downloads) || downloads.length === 0) return null;

  const items = [];
  for (const dl of downloads) {
    const link = cleanMediaUrl(dl.url);
    if (!link || items.some(i => i.url === link)) continue;
    const type = String(dl.type || '').toLowerCase();
    const isVideo = type === 'video' || type === 'mp4' || /\.mp4(\?|$)/i.test(link);
    items.push({ type: isVideo ? 'video' : 'image', url: link });
  }
  if (items.length === 0) return null;

  const finalItems = items.slice(0, 20);
  const hasVideo = finalItems.some(i => i.type === 'video');
  const hasImage = finalItems.some(i => i.type === 'image');
  const overallType = hasVideo && hasImage ? 'mixed' : (hasVideo ? 'video' : 'images');
  const multi = finalItems.length > 1;

  const formats = finalItems.map((item, idx) => ({
    label: item.type === 'video'
      ? (multi ? `Video #${idx + 1} (Original MP4)` : 'High-Quality Video (Original MP4)')
      : (multi ? `Carousel Photo #${idx + 1} (Original)` : 'High-Resolution Photo'),
    quality: 'Original HD',
    type: item.type,
    ext: item.type === 'video' ? 'mp4' : 'jpg',
    url: item.url
  }));

  const firstVideo = finalItems.find(i => i.type === 'video');
  const firstImage = finalItems.find(i => i.type === 'image');
  const caption = title && title !== 'Instagram Media' ? title : 'Instagram Media';

  return {
    type: overallType,
    title: caption,
    caption,
    author: author?.username || author?.name || 'Instagram',
    thumbnail: cleanMediaUrl(thumbnail) || firstImage?.url,
    items: finalItems,
    // Only expose videoUrl for single-video posts so the UI shows the album grid for carousels
    videoUrl: hasImage && multi ? undefined : firstVideo?.url,
    imageUrl: firstImage?.url,
    images: finalItems.filter(i => i.type === 'image').map(i => i.url),
    formats
  };
}

/**
 * Download Instagram Media (Single Photo, Carousel, Reels/Video).
 * Providers race in parallel; the first valid result wins.
 */
export async function downloadInstagram(rawUrl) {
  const url = await normalizeInstagramUrl(rawUrl);
  const ig = scrapr.instagram || {};

  const providers = ['direct', 'indown', 'snapsave']
    .filter(name => typeof ig[name] === 'function')
    .map(name => ({ name, run: async () => fromScrapr(await ig[name](url)) }));

  const result = await firstSuccessful(providers, { timeoutMs: 20000, tag: 'Instagram' });
  if (result) return result;

  throw new Error('Gagal mengekstrak media Instagram. Pastikan link valid dan akun tidak di-private, lalu coba lagi.');
}
