import { downloadTikTok } from './tiktok.js';
import { downloadInstagram, getInstagramProfile } from './instagram.js';
import { downloadYouTube } from './youtube.js';
import { downloadSpotify } from './spotify.js';
import { downloadAppleMusic } from './applemusic.js';
import { downloadTwitter } from './twitter.js';
import { downloadPinterest } from './pinterest.js';
import { downloadFacebook } from './facebook.js';

export const PATTERNS = {
  TIKTOK: /(?:https?:\/\/)?(?:www\.|vm\.|vt\.|t\.)?tiktok\.com\/[^\s]+/i,
  INSTAGRAM: /(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:p|reel|reels|stories|tv|share)\/[^\s]+/i,
  INSTAGRAM_PROFILE: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{1,30})\/?(?:\?.*)?$/i,
  IG_USERNAME: /^@?([a-zA-Z0-9._]{1,30})$/,
  YOUTUBE: /(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)[^\s]+/i,
  SPOTIFY: /(?:https?:\/\/)?open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist)\/[^\s]+/i,
  APPLE_MUSIC: /(?:https?:\/\/)?music\.apple\.com\/[^\s]+/i,
  TWITTER: /(?:https?:\/\/)?(?:www\.)?(?:twitter|x)\.com\/(?:#!\/)?[a-zA-Z0-9_]+\/status(?:es)?\/[0-9]+/i,
  PINTEREST: /(?:https?:\/\/)?(?:www\.)?(?:pinterest\.com\/pin|pin\.it)\/[^\s]+/i,
  FACEBOOK: /(?:https?:\/\/)?(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch)\/[^\s]+/i,
};

/**
 * Detect platform from URL or Instagram username
 */
export function detectPlatform(input) {
  const raw = String(input || '').trim();
  if (!raw) return null;
  if (PATTERNS.TIKTOK.test(raw)) return 'tiktok';
  if (PATTERNS.INSTAGRAM.test(raw)) return 'instagram';
  if (PATTERNS.SPOTIFY.test(raw)) return 'spotify';
  if (PATTERNS.APPLE_MUSIC.test(raw)) return 'applemusic';
  if (PATTERNS.YOUTUBE.test(raw)) return 'youtube';
  if (PATTERNS.TWITTER.test(raw)) return 'twitter';
  if (PATTERNS.PINTEREST.test(raw)) return 'pinterest';
  if (PATTERNS.FACEBOOK.test(raw)) return 'facebook';
  if (PATTERNS.INSTAGRAM_PROFILE.test(raw) || (!raw.includes(' ') && !raw.includes('/') && PATTERNS.IG_USERNAME.test(raw))) {
    return 'instagram-profile';
  }
  return null;
}

/**
 * Unified downloader function for WhatsApp Bot & Web API
 */
export async function downloadMedia(url, options = {}) {
  const platform = detectPlatform(url);

  switch (platform) {
    case 'tiktok':
      return { platform: 'tiktok', ...(await downloadTikTok(url)) };
    case 'instagram':
      return { platform: 'instagram', ...(await downloadInstagram(url)) };
    case 'instagram-profile':
      return await getInstagramProfile(url);
    case 'youtube':
      return { platform: 'youtube', ...(await downloadYouTube(url)) };
    case 'spotify':
      return { platform: 'spotify', ...(await downloadSpotify(url)) };
    case 'applemusic':
      return { platform: 'applemusic', ...(await downloadAppleMusic(url)) };
    case 'twitter':
      return { platform: 'twitter', ...(await downloadTwitter(url)) };
    case 'pinterest':
      return { platform: 'pinterest', ...(await downloadPinterest(url)) };
    case 'facebook':
      return { platform: 'facebook', ...(await downloadFacebook(url)) };
    default:
      throw new Error('Platform tidak didukung. Masukkan link YouTube, Spotify, Apple Music, TikTok, Instagram (atau username @ig), X/Twitter, Pinterest, atau Facebook.');
  }
}
