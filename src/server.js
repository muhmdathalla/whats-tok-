import express from 'express';
import cors from 'cors';
import path from 'path';
import axios from 'axios';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import ffmpegStatic from 'ffmpeg-static';
import { SearchType } from '@distube/ytdl-core';
import { downloadMedia, detectPlatform } from './lib/downloader.js';
import { getYtdlInstance } from './lib/youtube.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../public')));

/**
 * Health check & supported platforms
 */
app.get('/api/info', (req, res) => {
  res.json({
    name: 'Whats-Tok Universal Downloader',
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
 * GET /api/stream/music & /api/stream/spotify
 * Unified audio transcode and streaming engine (MP3 320k/128k, WAV, FLAC, M4A)
 * Supports YouTube Music, Spotify, Apple Music, and YouTube Audio
 */
app.get(['/api/stream/music', '/api/stream/spotify'], async (req, res) => {
  const { url, q, title, artist, format = 'mp3', bitrate = '320k', download } = req.query;
  const targetFormat = (format || 'mp3').toLowerCase();

  try {
    const ytdl = getYtdlInstance();

    let targetVideoUrl = url;
    if (!targetVideoUrl && q) {
      const results = await ytdl.search(q, { type: SearchType.Video });
      if (!results || results.length === 0 || !results[0].url) {
        return res.status(404).send('Audio match not found for search query.');
      }
      targetVideoUrl = results[0].url;
    }

    if (!targetVideoUrl) {
      return res.status(400).send('Missing url or query parameter.');
    }

    const info = await ytdl.getInfo(targetVideoUrl);
    const audioFormat = info.formats.find(f => f.hasAudio && !f.hasVideo) || info.formats.find(f => f.hasAudio);

    if (!audioFormat) {
      return res.status(404).send('Audio stream not available for this media.');
    }

    const rawTitle = title || info.videoDetails?.title || 'audio_track';
    const cleanTitle = (artist ? `${artist} - ${rawTitle}` : rawTitle).replace(/[^\w\s-.]/gi, '').slice(0, 50).trim();
    const filename = `${cleanTitle}.${targetFormat}`;

    // Set MIME Types & Download Disposition
    const mimeMap = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      flac: 'audio/flac',
      m4a: 'audio/mp4',
      aac: 'audio/aac'
    };
    res.setHeader('Content-Type', mimeMap[targetFormat] || 'audio/mpeg');
    if (download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    }

    const rawStream = ytdl.download(info, {
      filter: f => f.itag === audioFormat.itag
    });

    // Check if transcoding is requested (MP3 custom bitrate, WAV, FLAC)
    if (ffmpegStatic && (targetFormat === 'mp3' || targetFormat === 'wav' || targetFormat === 'flac')) {
      const ffmpegArgs = ['-i', 'pipe:0'];

      if (targetFormat === 'mp3') {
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
