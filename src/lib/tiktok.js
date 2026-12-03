import axios from 'axios';
import { Downloader } from '@tobyg74/tiktok-api-dl';
import * as scrapr from '@coflyn/scrapr';
import { firstSuccessful, cleanMediaUrl, resolveRedirect } from './scrapr-utils.js';

const SHORT_LINK = /(?:vt|vm|t)\.tiktok\.com|tiktok\.com\/t\//i;

/**
 * Resolve shortened TikTok links (vt.tiktok.com, vm.tiktok.com, tiktok.com/t/) to canonical URLs.
 * Throws a friendly error when TikTok redirects to the homepage (deleted / private post).
 */
async function resolveTikTokUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!SHORT_LINK.test(trimmed)) return trimmed;

  const finalUrl = await resolveRedirect(trimmed);
  try {
    const { pathname } = new URL(finalUrl);
    if (pathname === '/' || pathname === '') {
      throw new Error('Postingan TikTok tidak ditemukan (mungkin sudah dihapus atau akun di-private).');
    }
  } catch (err) {
    if (err.message.startsWith('Postingan')) throw err;
  }
  return finalUrl;
}

/**
 * Build the unified response shape used by both the Web UI and the WhatsApp bot.
 */
function buildResult({ title, author, cover, videos = [], images = [], audio }) {
  title = title || 'TikTok Media';
  author = (typeof author === 'object' ? (author?.name || author?.nickname || author?.username) : author) || 'Creator';
  cover = cleanMediaUrl(cover) || undefined;
  audio = cleanMediaUrl(audio) || undefined;
  images = [...new Set(images.map(cleanMediaUrl).filter(Boolean))];
  videos = videos
    .map(v => ({ ...v, url: cleanMediaUrl(v.url) }))
    .filter((v, i, arr) => v.url && arr.findIndex(x => x.url === v.url) === i);

  if (images.length > 0) {
    const formats = images.map((img, idx) => ({
      label: `Photo Slide #${idx + 1} (Full HD)`,
      quality: 'Original HD',
      type: 'image',
      ext: 'jpg',
      url: img
    }));
    if (audio) {
      formats.push({ label: 'Original Audio Track (MP3)', quality: 'Original', type: 'audio', ext: 'mp3', url: audio });
    }
    return { type: 'images', title, author, images, count: images.length, musicUrl: audio, thumbnail: cover || images[0], formats };
  }

  if (videos.length > 0) {
    const formats = videos.map(v => ({
      label: v.label || `Video No Watermark (${v.quality || 'HD'})`,
      quality: v.quality || 'HD',
      type: 'video',
      ext: 'mp4',
      url: v.url
    }));
    if (audio) {
      formats.push({ label: 'Background Audio Track (MP3)', quality: 'Original', type: 'audio', ext: 'mp3', url: audio });
    }
    if (cover) {
      formats.push({ label: 'Cover Thumbnail', quality: 'HD', type: 'image', ext: 'jpg', url: cover });
    }
    return { type: 'video', title, author, videoUrl: videos[0].url, musicUrl: audio, thumbnail: cover, formats };
  }

  return null;
}

/**
 * Normalize @coflyn/scrapr TikTok output ({ status, result: { downloads: [...] } }).
 */
function fromScrapr(res) {
  if (!res?.status || !res.result) return null;
  const { title, author, thumbnail, downloads = [] } = res.result;
  if (!Array.isArray(downloads) || downloads.length === 0) return null;

  const images = [];
  const videos = [];
  let audio;
  for (const d of downloads) {
    const type = String(d.type || '').toLowerCase();
    if (type === 'photo' || type === 'image') images.push(d.url);
    else if (type === 'audio' || type === 'music' || type === 'mp3') audio = audio || d.url;
    else if (type === 'video' || type === 'mp4') videos.push({ url: d.url, quality: d.quality || 'HD' });
  }

  // Highest resolution first
  videos.sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0));
  return buildResult({ title, author, cover: thumbnail, videos, images, audio });
}

const pick = (v) => (Array.isArray(v) ? v[0] : v);

/**
 * Normalize @tobyg74/tiktok-api-dl output (v1/v2/v3 differ slightly).
 */
function fromTobyg(res) {
  if (!res || res.status !== 'success' || !res.result) return null;
  const r = res.result;
  const audio = pick(r.music?.playUrl) || r.music;
  const images = Array.isArray(r.images) ? r.images : [];
  const videoUrl = typeof r.video === 'string'
    ? r.video
    : pick(r.video?.playAddr) || pick(r.video?.downloadAddr) || r.video1 || r.video2 || r.videoHD;

  return buildResult({
    title: r.desc || r.description,
    author: r.author?.nickname || r.author?.username,
    cover: pick(r.video?.cover) || pick(r.video?.originCover),
    videos: videoUrl ? [{ url: videoUrl, quality: 'HD' }] : [],
    images,
    audio: typeof audio === 'string' ? audio : undefined
  });
}

/**
 * TikWM public API (often behind Cloudflare; kept as one of the parallel options).
 */
async function fromTikWM(url) {
  const res = await axios.post('https://www.tikwm.com/api/', new URLSearchParams({ url, hd: '1' }), {
    headers: {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome Mobile Safari/537.36'
    },
    timeout: 10000
  });
  const data = res.data?.code === 0 ? res.data.data : null;
  if (!data) return null;

  const videos = [];
  if (data.hdplay) videos.push({ url: data.hdplay, quality: '1080p', label: 'HD Video (No Watermark 1080p)' });
  if (data.play) videos.push({ url: data.play, quality: '720p', label: 'Standard Video (No Watermark 720p)' });

  return buildResult({
    title: data.title,
    author: data.author?.nickname || data.author?.unique_id,
    cover: data.origin_cover || data.cover,
    videos,
    images: Array.isArray(data.images) ? data.images : [],
    audio: data.music || data.music_info?.play
  });
}

/**
 * Download TikTok media (Video or Photo Slides).
 * All providers race in parallel; the first valid result wins.
 * @param {string} rawUrl - TikTok URL
 */
export async function downloadTikTok(rawUrl) {
  const url = await resolveTikTokUrl(rawUrl);
  const t = scrapr.tiktok || {};

  const providers = [
    { name: 'tikdownloader', run: async () => fromScrapr(await t.tikdownloader(url)) },
    { name: 'ssstik', run: async () => fromScrapr(await t.ssstik(url)) },
    { name: 'tiktokio', run: async () => fromScrapr(await t.tiktokio(url)) },
    { name: 'tiktok-api-dl v1', run: async () => fromTobyg(await Downloader(url, { version: 'v1' })) },
    { name: 'tiktok-api-dl v3', run: async () => fromTobyg(await Downloader(url, { version: 'v3' })) },
    { name: 'tikwm', run: () => fromTikWM(url) }
  ].filter(p => p.name.startsWith('tiktok-api-dl') || p.name === 'tikwm' || typeof t[p.name] === 'function');

  const result = await firstSuccessful(providers, { timeoutMs: 20000, tag: 'TikTok' });
  if (result) return result;

  throw new Error('Gagal mengekstrak media TikTok. Pastikan link valid & postingan tidak private, lalu coba lagi.');
}
