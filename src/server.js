import express from 'express';
import cors from 'cors';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { pipeline } from 'stream/promises';
import axios from 'axios';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';
import AdmZip from 'adm-zip';
import { SearchType } from '@distube/ytdl-core';
import { downloadMedia, detectPlatform } from './lib/downloader.js';
import { getYtdlInstance } from './lib/youtube.js';
import { getBuffer } from './utils/helpers.js';
import { M_SERIES_PLAYBOOK, listSupportedHeroes, analyzeDraftRuleBased, analyzeScreenshotWithVision } from './lib/ml-analyst.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../public')));

/**
 * Health check & supported platforms
 */
app.get('/api/info', (req, res) => {
  res.json({
    name: 'Universal Media Downloader',
    version: '2.1.0',
    platforms: ['tiktok', 'instagram', 'youtube', 'spotify', 'applemusic', 'twitter', 'pinterest', 'facebook']
  });
});

/**
 * POST /api/download
 * Unified download endpoint
 */
app.post('/api/download', async (req, res) => {
  const { url, options } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ success: false, error: 'URL harus diisi.' });
  }

  const platform = detectPlatform(url);
  if (!platform) {
    return res.status(400).json({
      success: false,
      error: 'Platform tidak didukung. Masukkan link TikTok, Instagram, YouTube, Spotify, X/Twitter, Pinterest, atau Facebook.'
    });
  }

  try {
    const data = await downloadMedia(url, options);
    res.json({ success: true, ...data });
  } catch (err) {
    console.error(`[API Error] (${platform}):`, err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/stream/youtube
 * Direct media streaming for YouTube videos and audio tracks
 */
app.get('/api/stream/youtube', async (req, res) => {
  const { url, audio, download, filename, itag } = req.query;
  if (!url) return res.status(400).send('Missing url parameter');

  try {
    const ytdl = getYtdlInstance();
    const info = await ytdl.getInfo(url);
    const isAudioOnly = audio === '1' || audio === 'true';

    let format;
    if (itag) {
      format = info.formats.find(f => f.itag === Number(itag));
    }

    if (!format) {
      const progFormat = info.formats.find(f => f.hasVideo && f.hasAudio);
      const audioFormat = info.formats.find(f => f.hasAudio && !f.hasVideo);
      format = isAudioOnly ? audioFormat : (progFormat || info.formats.find(f => f.hasVideo));
    }

    if (!format) {
      return res.status(404).send('No compatible stream format found');
    }

    const title = (info.videoDetails?.title || 'youtube_media').replace(/[^\w\s-]/gi, '').slice(0, 50).trim();
    const ext = format.hasVideo ? 'mp4' : 'mp3';
    const fname = filename || `${title}.${ext}`;

    const mime = format.mimeType?.split(';')[0] || (format.hasVideo ? 'video/mp4' : 'audio/mp4');
    res.setHeader('Content-Type', mime);
    if (download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fname)}"`);
    }

    const stream = ytdl.download(info, {
      filter: f => f.itag === format.itag
    });

    stream.on('error', (err) => {
      console.error('[YouTube Stream Error]:', err.message);
      if (!res.headersSent) res.status(500).send('Streaming error: ' + err.message);
    });

    req.on('close', () => {
      stream.destroy();
    });

    stream.pipe(res);
  } catch (err) {
    console.error('[YouTube Stream Route Error]:', err.message);
    if (!res.headersSent) {
      if (err.message && (err.message.includes('not a bot') || err.message.includes('BOT_CHECK'))) {
        return res.status(403).send(
          'YouTube Bot Check: IP datacenter Vercel terblokir oleh YouTube. Tambahkan variabel YOUTUBE_COOKIE di Vercel Environment Variables, atau jalankan aplikasi di lokal / VPS (PM2).'
        );
      }
      res.status(500).send('Failed to stream: ' + err.message);
    }
  }
});

/**
 * Rank YouTube search candidates so official audio / Topic tracks win over Music Videos.
 */
async function findBestOfficialAudioUrl(ytdl, query, targetDurationSec = 0) {
  const qLower = query.toLowerCase();
  const searchQuery = /\baudio\b/i.test(query) ? query : `${query} official audio`;
  const results = await ytdl.search(searchQuery, { type: SearchType.Video });
  if (!results || results.length === 0) return null;

  const parseDur = (d) => {
    if (typeof d === 'number') return d;
    if (typeof d === 'string' && d.includes(':')) {
      return d.split(':').reduce((acc, v) => acc * 60 + Number(v || 0), 0);
    }
    return 0;
  };

  let best = results[0];
  let bestScore = -Infinity;

  for (const item of results.slice(0, 10)) {
    if (!item?.url) continue;
    const title = (item.title || '').toLowerCase();
    const author = (item.author?.name || '').toLowerCase();
    let score = 0;

    if (author.endsWith(' - topic') || author.includes(' - topic')) score += 60;
    if (title.includes('official audio') || title.includes('(audio)')) score += 40;
    else if (title.includes('audio')) score += 20;

    const videoPenalties = ['official video', 'music video', 'official mv', 'mv', 'live', 'concert', 'cover', 'reaction', 'karaoke', 'instrumental', 'slowed', 'nightcore', '8d', 'sped up'];
    for (const kw of videoPenalties) {
      if (title.includes(kw) && !qLower.includes(kw)) {
        score -= 55;
      }
    }

    const dur = parseDur(item.duration);
    if (targetDurationSec > 0 && dur > 0) {
      const diff = Math.abs(dur - targetDurationSec);
      if (diff <= 6) score += 35;
      else if (diff > 25) score -= 45;
    }

    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return best?.url || null;
}

/**
 * GET /api/stream/music & /api/stream/spotify
 * Unified audio transcode and streaming engine (MP3 320k/128k, WAV, FLAC, M4A)
 * Supports YouTube Music, Spotify, Apple Music, and YouTube Audio
 */
app.get(['/api/stream/music', '/api/stream/spotify'], async (req, res) => {
  const { url, q, title, artist, album, year, cover, duration, format = 'mp3', bitrate = '320k', fx = 'normal', download } = req.query;
  const targetFormat = (format || 'mp3').toLowerCase();
  const moodFx = (fx || 'normal').toLowerCase();
  const targetDurationSec = Number(duration) || 0;

  const tempFiles = [];
  const cleanupTemp = () => {
    for (const f of tempFiles) {
      try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
    }
  };

  try {
    const ytdl = getYtdlInstance();

    let targetVideoUrl = url;
    if (!targetVideoUrl && q) {
      targetVideoUrl = await findBestOfficialAudioUrl(ytdl, q, targetDurationSec);
      if (!targetVideoUrl) {
        return res.status(404).send('Audio match not found for search query.');
      }
    }

    if (!targetVideoUrl) {
      return res.status(400).send('Missing url or query parameter.');
    }

    const info = await ytdl.getInfo(targetVideoUrl);
    const audioFormat = info.formats.find(f => f.hasAudio && !f.hasVideo) || info.formats.find(f => f.hasAudio);

    if (!audioFormat) {
      return res.status(404).send('Audio stream not available for this media.');
    }

    const trackTitle = (title || info.videoDetails?.title || 'audio_track').trim();
    const cleanTitle = trackTitle.replace(/[^\w\s-.]/gi, '').slice(0, 60).trim() || 'audio_track';
    const filename = `${cleanTitle}.${targetFormat}`;

    const mimeMap = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      flac: 'audio/flac',
      m4a: 'audio/mp4',
      aac: 'audio/aac'
    };
    const contentType = mimeMap[targetFormat] || 'audio/mpeg';

    const fxFilters = {
      slowed: 'asetrate=44100*0.85,aresample=44100,aecho=0.8:0.88:60:0.4',
      nightcore: 'asetrate=44100*1.25,aresample=44100',
      bass: 'bass=g=8:f=110:w=0.6'
    };
    const activeFilter = fxFilters[moodFx];

    // When downloading as a file (?download=1), embed full ID3 metadata + Album Cover Artwork via temp files
    const canEmbedTags = download === '1' && ffmpegStatic && ['mp3', 'm4a', 'flac', 'wav'].includes(targetFormat);
    if (canEmbedTags) {
      const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const inPath = path.join(os.tmpdir(), `wt_in_${uid}`);
      const covPath = path.join(os.tmpdir(), `wt_cov_${uid}.jpg`);
      const outPath = path.join(os.tmpdir(), `wt_out_${uid}.${targetFormat}`);
      tempFiles.push(inPath, covPath, outPath);

      // 1. Download raw audio stream and optional cover art in parallel
      const rawStream = ytdl.download(info, { filter: f => f.itag === audioFormat.itag });
      const audioWrite = pipeline(rawStream, fs.createWriteStream(inPath));
      const coverWrite = cover
        ? getBuffer(cover).then(buf => { fs.writeFileSync(covPath, buf); return true; }).catch(() => false)
        : Promise.resolve(false);

      const [, hasCover] = await Promise.all([audioWrite, coverWrite]);

      // 2. Build FFmpeg args with ID3v2 / MP4 metadata & attached cover art
      const ffArgs = ['-y', '-i', inPath];
      const supportsArt = hasCover && (targetFormat === 'mp3' || targetFormat === 'm4a' || targetFormat === 'flac');
      if (supportsArt) {
        ffArgs.push('-i', covPath, '-map', '0:a', '-map', '1:0', '-c:v', 'mjpeg', '-disposition:v:0', 'attached_pic');
        if (targetFormat === 'mp3') {
          ffArgs.push('-id3v2_version', '3', '-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)');
        }
      } else {
        ffArgs.push('-map', '0:a');
      }

      if (activeFilter) ffArgs.push('-af', activeFilter);

      if (targetFormat === 'mp3') {
        ffArgs.push('-c:a', 'libmp3lame', '-b:a', bitrate === '128k' ? '128k' : '320k');
      } else if (targetFormat === 'm4a') {
        ffArgs.push('-c:a', 'aac', '-b:a', '256k');
      } else if (targetFormat === 'flac') {
        ffArgs.push('-c:a', 'flac');
      } else if (targetFormat === 'wav') {
        ffArgs.push('-c:a', 'pcm_s16le');
      }

      if (trackTitle) ffArgs.push('-metadata', `title=${trackTitle}`);
      if (artist) ffArgs.push('-metadata', `artist=${artist}`);
      if (album) ffArgs.push('-metadata', `album=${album}`);
      if (year) ffArgs.push('-metadata', `date=${year}`);

      ffArgs.push(outPath);

      await new Promise((resolve, reject) => {
        const ff = spawn(ffmpegStatic, ffArgs);
        let errOut = '';
        ff.stderr.on('data', d => { errOut += d.toString().slice(-400); });
        ff.on('error', reject);
        ff.on('close', code => code === 0 ? resolve() : reject(new Error(`FFmpeg exited ${code}: ${errOut}`)));
      });

      const stat = fs.statSync(outPath);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);

      const outStream = fs.createReadStream(outPath);
      outStream.on('close', cleanupTemp);
      outStream.on('error', cleanupTemp);
      req.on('close', () => { outStream.destroy(); cleanupTemp(); });
      return outStream.pipe(res);
    }

    // Inline preview streaming (instant playback in <audio> player)
    res.setHeader('Content-Type', contentType);
    if (download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    }

    const rawStream = ytdl.download(info, {
      filter: f => f.itag === audioFormat.itag
    });

    if (ffmpegStatic && (activeFilter || targetFormat === 'mp3' || targetFormat === 'wav' || targetFormat === 'flac')) {
      const ffmpegArgs = ['-i', 'pipe:0'];
      if (activeFilter) {
        ffmpegArgs.push('-af', activeFilter);
      }

      if (targetFormat === 'mp3' || (activeFilter && targetFormat !== 'wav' && targetFormat !== 'flac')) {
        const br = bitrate === '128k' ? '128k' : '320k';
        ffmpegArgs.push('-b:a', br, '-f', 'mp3');
      } else if (targetFormat === 'wav') {
        ffmpegArgs.push('-f', 'wav');
      } else if (targetFormat === 'flac') {
        ffmpegArgs.push('-f', 'flac');
      }

      ffmpegArgs.push('pipe:1');

      const ff = spawn(ffmpegStatic, ffmpegArgs);

      rawStream.on('error', (err) => {
        console.error('[Music Stream Raw Error]:', err.message);
        ff.kill();
      });

      ff.stdin.on('error', () => {});
      ff.stderr.on('data', () => {});

      ff.on('error', (err) => {
        console.error('[FFmpeg Process Error]:', err.message);
        if (!res.headersSent) {
          rawStream.pipe(res);
        }
      });

      req.on('close', () => {
        rawStream.destroy();
        ff.kill();
      });

      rawStream.pipe(ff.stdin);
      ff.stdout.pipe(res);
    } else {
      // Direct native audio stream
      rawStream.on('error', (err) => {
        console.error('[Audio Stream Error]:', err.message);
        if (!res.headersSent) res.status(500).send('Streaming error: ' + err.message);
      });

      req.on('close', () => {
        rawStream.destroy();
      });

      rawStream.pipe(res);
    }
  } catch (err) {
    cleanupTemp();
    console.error('[Music Stream Route Error]:', err.message);
    if (!res.headersSent) {
      if (err.message && (err.message.includes('not a bot') || err.message.includes('BOT_CHECK'))) {
        return res.status(403).send(
          'YouTube Bot Check: IP datacenter Vercel terblokir oleh YouTube. Tambahkan variabel YOUTUBE_COOKIE di Vercel Environment Variables, atau jalankan aplikasi di lokal / VPS (PM2).'
        );
      }
      res.status(500).send('Failed to stream audio: ' + err.message);
    }
  }
});

/**
 * POST /api/zip
 * Bundle multiple extracted carousel/slide items into a single 1-click ZIP download
 */
app.post('/api/zip', async (req, res) => {
  const { items, title = 'universal-album' } = req.body || {};
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, error: 'Daftar media kosong.' });
  }

  try {
    const zip = new AdmZip();
    const limited = items.slice(0, 20);
    const results = await Promise.all(
      limited.map(async (item, idx) => {
        const mediaUrl = typeof item === 'string' ? item : item?.url;
        if (!mediaUrl) return false;
        try {
          const buf = await getBuffer(mediaUrl);
          const isVideo = item?.type === 'video' || /\.mp4(\?|$)/i.test(mediaUrl);
          const ext = isVideo ? 'mp4' : 'jpg';
          zip.addFile(`item_${idx + 1}.${ext}`, buf);
          return true;
        } catch {
          return false;
        }
      })
    );

    if (!results.some(Boolean)) {
      return res.status(502).json({ success: false, error: 'Gagal mengunduh media untuk dikemas ke ZIP.' });
    }

    const zipBuffer = zip.toBuffer();
    const safeName = String(title).replace(/[^\w\s-]/gi, '').trim().slice(0, 40) || 'universal-album';
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(safeName)}.zip"`);
    res.setHeader('Content-Length', zipBuffer.length);
    res.send(zipBuffer);
  } catch (err) {
    console.error('[ZIP Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/proxy
 * Safe media proxy for both inline web previews (?inline=1) and forced downloads
 */
app.get('/api/proxy', async (req, res) => {
  const { url, filename, inline } = req.query;
  if (!url) return res.status(400).send('Missing url parameter');

  // Handle internal stream routes (YouTube, Spotify, etc.)
  if (url.startsWith('/api/stream/')) {
    const sep = url.includes('?') ? '&' : '?';
    const dlFlag = inline === '1' ? '' : `download=1&filename=${encodeURIComponent(filename || 'downloaded_media')}`;
    return res.redirect(dlFlag ? `${url}${sep}${dlFlag}` : url);
  }

  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': '*/*'
    };

    if (/tiktok|musical\.ly|byteoversea|tikcdn/i.test(url)) {
      headers['Referer'] = 'https://www.tiktok.com/';
      headers['Origin'] = 'https://www.tiktok.com';
    } else if (/instagram|cdninstagram|fbcdn/i.test(url)) {
      headers['Referer'] = 'https://www.instagram.com/';
      headers['Origin'] = 'https://www.instagram.com';
    } else if (/twitter|twimg|x\.com/i.test(url)) {
      headers['Referer'] = 'https://twitter.com/';
    } else if (/pinimg|pinterest/i.test(url)) {
      headers['Referer'] = 'https://www.pinterest.com/';
    }

    if (req.headers.range) {
      headers['Range'] = req.headers.range;
    }

    const response = await axios({
      method: 'get',
      url,
      responseType: 'stream',
      headers,
      timeout: 30000,
      maxRedirects: 5,
      validateStatus: (status) => status >= 200 && status < 400
    });

    res.status(response.status);
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (inline !== '1') {
      const fname = filename || 'downloaded_media';
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fname)}"`);
    }

    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
      if (response.headers[h]) {
        res.setHeader(h, response.headers[h]);
      }
    }

    req.on('close', () => {
      response.data?.destroy?.();
    });

    response.data.pipe(res);
  } catch (err) {
    console.warn('[Proxy Fallback]:', err.message);
    if (!res.headersSent) {
      res.redirect(url);
    }
  }
});

/**
 * GET /api/doksli
 * Curated Doksli sticker presets (Jokowi, Prabowo) + live meme templates
 */
let cachedMemeTemplates = { ts: 0, items: [] };

app.get('/api/doksli', async (req, res) => {
  const presets = [
    {
      id: 'jokowi-portrait',
      title: 'Jokowi Official',
      category: 'jokowi',
      url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Joko_Widodo_2019_official_portrait.jpg/960px-Joko_Widodo_2019_official_portrait.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail'
    },
    {
      id: 'prabowo-portrait',
      title: 'Prabowo Official',
      category: 'prabowo',
      url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Prabowo_Subianto_2024_official_portrait.jpg/960px-Prabowo_Subianto_2024_official_portrait.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail'
    }
  ];

  try {
    if (Date.now() - cachedMemeTemplates.ts > 30 * 60 * 1000 || cachedMemeTemplates.items.length === 0) {
      const [imgflipRes, candaanRes] = await Promise.allSettled([
        axios.get('https://api.imgflip.com/get_memes', { timeout: 8000 }),
        axios.get('https://candaan-api.vercel.app/api/image', { timeout: 8000 })
      ]);

      const indoMemes = candaanRes.status === 'fulfilled'
        ? (candaanRes.value.data?.data || []).slice(0, 30).map((m, idx) => ({
            id: `indo-${idx + 1}`,
            title: `Meme Indo #${idx + 1}`,
            category: 'indo',
            url: m.url
          })).filter(m => m.url)
        : [];

      const globalMemes = imgflipRes.status === 'fulfilled'
        ? (imgflipRes.value.data?.data?.memes || []).slice(0, 20).map(m => ({
            id: `meme-${m.id}`,
            title: m.name,
            category: 'meme',
            url: m.url
          }))
        : [];

      cachedMemeTemplates = {
        ts: Date.now(),
        items: [...indoMemes, ...globalMemes]
      };
    }
  } catch (err) {
    console.warn('[Doksli] Gagal memuat meme templates:', err.message);
  }

  res.json({
    success: true,
    stickers: [...presets, ...cachedMemeTemplates.items]
  });
});

/**
 * POST /api/doksli/import
 * Import sticker/photo from a public Facebook URL or direct image URL
 */
app.post('/api/doksli/import', async (req, res) => {
  const { url, title } = req.body || {};
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target)) {
    return res.status(400).json({ success: false, error: 'Masukkan URL gambar atau link Facebook yang valid.' });
  }

  try {
    // Direct image URL
    if (/\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(target)) {
      return res.json({
        success: true,
        sticker: {
          id: `custom-${Date.now()}`,
          title: title || 'Custom Doksli Sticker',
          category: 'custom',
          url: target
        }
      });
    }

    // Facebook or web page -> extract og:image
    const resp = await axios.get(target, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml'
      },
      timeout: 12000,
      maxRedirects: 5
    });

    const html = typeof resp.data === 'string' ? resp.data : '';
    const ogMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
      || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    const imgUrl = ogMatch?.[1]?.replace(/&amp;/g, '&');

    if (!imgUrl) {
      return res.status(422).json({
        success: false,
        error: 'Tidak menemukan gambar publik dari link tersebut. Jika postingan Facebook di-private, upload fotonya langsung lewat tombol Upload.'
      });
    }

    res.json({
      success: true,
      sticker: {
        id: `fb-${Date.now()}`,
        title: title || 'Imported FB Sticker',
        category: 'custom',
        url: imgUrl
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: `Gagal mengimpor gambar: ${err.message}` });
  }
});

/**
 * GET /api/ml/knowledge
 * Returns M1-M6 World Championship playbook and supported hero list
 */
app.get('/api/ml/knowledge', (req, res) => {
  res.json({
    success: true,
    visionEnabled: Boolean(process.env.GEMINI_API_KEY),
    playbook: M_SERIES_PLAYBOOK,
    heroes: listSupportedHeroes()
  });
});

/**
 * POST /api/ml/analyze
 * Analyze either an uploaded MLBB screenshot (Vision AI) or selected enemy draft heroes
 */
app.post('/api/ml/analyze', async (req, res) => {
  const { imageBase64, mimeType, notes, enemyHeroes, allyHeroes, targetRole } = req.body || {};

  try {
    if (imageBase64) {
      const visionResult = await analyzeScreenshotWithVision({ imageBase64, mimeType, notes });
      return res.json({ success: true, ...visionResult });
    }

    if (Array.isArray(enemyHeroes) && enemyHeroes.length > 0) {
      const draftResult = analyzeDraftRuleBased({ enemyHeroes, allyHeroes, targetRole });
      return res.json({ success: true, ...draftResult });
    }

    return res.status(400).json({
      success: false,
      error: 'Upload screenshot MLBB atau pilih minimal 1 hero musuh untuk dianalisis.'
    });
  } catch (err) {
    console.error('[ML Analyst Error]:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

export function startWebServer() {
  if (!process.env.VERCEL) {
    app.listen(PORT, () => {
      console.log(`🌐 Whats-Tok Web Platform berjalan di http://localhost:${PORT}`);
    });
  }
  return app;
}

// Run standalone if executed directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  startWebServer();
}

export default app;
