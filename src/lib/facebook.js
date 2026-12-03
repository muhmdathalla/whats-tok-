import * as scrapr from '@coflyn/scrapr';
import * as btch from 'btch-downloader';
import { firstSuccessful, cleanMediaUrl } from './scrapr-utils.js';

function fromScraprFacebook(res) {
  if (!res?.status || !res.result) return null;
  const { title, thumbnail, downloads = [] } = res.result;
  if (!Array.isArray(downloads) || downloads.length === 0) return null;

  const formats = downloads
    .map(d => ({
      url: cleanMediaUrl(d.url),
      quality: d.quality || 'HD'
    }))
    .filter((d, i, arr) => d.url && arr.findIndex(x => x.url === d.url) === i)
    .map(d => ({
      label: `Facebook Video (${d.quality})`,
      quality: d.quality,
      type: 'video',
      ext: 'mp4',
      url: d.url
    }));

  if (formats.length === 0) return null;

  return {
    type: 'video',
    title: title || 'Facebook Video',
    thumbnail: cleanMediaUrl(thumbnail) || undefined,
    videoUrl: formats[0].url,
    formats
  };
}

async function fromBtchFacebook(url) {
  const data = await btch.fbdown(url);
  const hd = cleanMediaUrl(data?.HD);
  const normal = cleanMediaUrl(data?.Normal_video || data?.video || data?.url);
  if (!hd && !normal) return null;

  const formats = [];
  if (hd) formats.push({ label: 'HD High Definition Video (720p/1080p)', quality: 'HD', type: 'video', ext: 'mp4', url: hd });
  if (normal) formats.push({ label: 'SD Standard Definition Video (360p)', quality: 'SD', type: 'video', ext: 'mp4', url: normal });
  if (data?.audio) formats.push({ label: 'Extracted Audio Track (MP3)', quality: 'Original', type: 'audio', ext: 'mp3', url: data.audio });

  return {
    type: 'video',
    title: data?.title || 'Facebook Video',
    videoUrl: hd || normal,
    audio: data?.audio,
    formats
  };
}

/**
 * Download Facebook Video / Reels with multiple resolution options.
 * @param {string} url - Facebook video / reels URL
 */
export async function downloadFacebook(url) {
  const fb = scrapr.facebook || {};
  const providers = [];

  if (typeof fb.snapsave === 'function') {
    providers.push({ name: 'snapsave', run: async () => fromScraprFacebook(await fb.snapsave(url)) });
  }
  providers.push({ name: 'btch-fbdown', run: () => fromBtchFacebook(url) });

  const result = await firstSuccessful(providers, { timeoutMs: 20000, tag: 'Facebook' });
  if (result) return result;

  throw new Error('Gagal mendownload video Facebook. Pastikan video publik dan bukan di grup tertutup.');
}
