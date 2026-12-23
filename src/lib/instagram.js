import axios from 'axios';
import * as scrapr from '@coflyn/scrapr';
import { firstSuccessful, cleanMediaUrl, resolveRedirect } from './scrapr-utils.js';

const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1';

/**
 * Extract balanced JSON object starting at `startIdx` in a string.
 */
function extractJsonObject(str, startIdx) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = startIdx; i < str.length; i++) {
    const ch = str[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch === '"') { inStr = !inStr; continue; }
    if (!inStr) {
      if (ch === '{') depth++;
      else if (ch === '}' && --depth === 0) {
        return JSON.parse(str.slice(startIdx, i + 1));
      }
    }
  }
  return null;
}

/**
 * Lookup public Instagram profile (PFP HD, stats, recent posts) by username (with or without @).
 */
export async function getInstagramProfile(usernameInput) {
  const cleanUser = String(usernameInput || '')
    .trim()
    .replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, '')
    .split(/[/?#]/)[0]
    .replace(/^@+/, '');

  if (!/^[a-zA-Z0-9._]{1,30}$/.test(cleanUser)) {
    throw new Error('Username Instagram tidak valid.');
  }

  const res = await axios.get(`https://www.instagram.com/${cleanUser}/embed/`, {
    headers: {
      'User-Agent': MOBILE_UA,
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9'
    },
    timeout: 15000,
    validateStatus: (s) => s >= 200 && s < 500
  });

  if (res.status === 404 || typeof res.data !== 'string') {
    throw new Error(`Akun @${cleanUser} tidak ditemukan.`);
  }

  const raw = res.data.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  const idx = raw.indexOf('"graphql_media":');
  if (idx === -1) {
    throw new Error(`Profil @${cleanUser} bersifat private atau tidak dapat dimuat saat ini.`);
  }

  const start = raw.lastIndexOf('{"context":', idx);
  if (start === -1) {
    throw new Error(`Gagal mem-parsing data profil @${cleanUser}.`);
  }

  const parsed = extractJsonObject(raw, start);
  const ctx = parsed?.context;
  if (!ctx || !ctx.username) {
    throw new Error(`Data profil @${cleanUser} tidak tersedia.`);
  }

  const pfpUrl = cleanMediaUrl(ctx.profile_pic_url);
  const posts = (ctx.graphql_media || []).map((entry) => {
    const m = entry?.shortcode_media;
    if (!m?.shortcode) return null;
    const isVideo = Boolean(m.is_video || m.__typename === 'GraphVideo');
    const postUrl = `https://www.instagram.com/p/${m.shortcode}/`;
    return {
      id: m.id,
      shortcode: m.shortcode,
      url: postUrl,
      isVideo,
      type: m.__typename || (isVideo ? 'GraphVideo' : 'GraphImage'),
      thumbnail: cleanMediaUrl(m.display_url)
    };
  }).filter(Boolean);

  return {
    platform: 'instagram-profile',
    type: 'profile',
    username: ctx.username,
    fullName: ctx.full_name || ctx.username,
    title: `${ctx.full_name || ctx.username} (@${ctx.username})`,
    author: `@${ctx.username}`,
    isVerified: Boolean(ctx.is_verified || ctx.verified),
    followersCount: ctx.followers_count ?? null,
    postsCount: ctx.posts_count ?? posts.length,
    hasPublicStory: Boolean(ctx.has_public_story),
    profilePicUrl: pfpUrl,
    thumbnail: pfpUrl,
    posts,
    highlights: []
  };
}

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
