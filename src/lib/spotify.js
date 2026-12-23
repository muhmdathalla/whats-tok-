import spotty from 'spottydl';
import axios from 'axios';

/**
 * Download Spotify Track / Music MP3 with metadata and multi-format quality options
 * @param {string} url - Spotify Track URL
 */
export async function downloadSpotify(url) {
  // Method 1: SpottyDL (ekstrak metadata + cover)
  try {
    const trackInfo = await spotty.getTrack(url);
    if (trackInfo && trackInfo.title) {
      const title = trackInfo.title;
      const artist = trackInfo.artist || 'Unknown Artist';
      const album = trackInfo.album || 'Spotify Music';
      const year = trackInfo.year ? String(trackInfo.year).slice(0, 4) : '';
      const cover = trackInfo.albumCoverURL || '';

      const params = new URLSearchParams({ q: `${artist} - ${title}`, title, artist });
      if (album) params.set('album', album);
      if (year) params.set('year', year);
      if (cover) params.set('cover', cover);
      const baseStreamUrl = `/api/stream/music?${params.toString()}`;

      const formats = [
        {
          label: 'Studio Master Audio (320kbps MP3)',
          quality: '320kbps',
          type: 'audio',
          ext: 'mp3',
          url: `${baseStreamUrl}&format=mp3&bitrate=320k`
        },
        {
          label: 'Standard Quality Audio (128kbps MP3)',
          quality: '128kbps',
          type: 'audio',
          ext: 'mp3',
          url: `${baseStreamUrl}&format=mp3&bitrate=128k`
        },
        {
          label: 'Lossless Audio (WAV 16-bit Uncompressed)',
          quality: 'WAV Lossless',
          type: 'audio',
          ext: 'wav',
          url: `${baseStreamUrl}&format=wav`
        },
        {
          label: 'Hi-Res Lossless Audio (FLAC 24-bit)',
          quality: 'FLAC Hi-Res',
          type: 'audio',
          ext: 'flac',
          url: `${baseStreamUrl}&format=flac`
        },
        {
          label: 'Native AAC Stream (256kbps M4A)',
          quality: 'AAC 256k',
          type: 'audio',
          ext: 'm4a',
          url: `${baseStreamUrl}&format=m4a`
        }
      ];

      if (cover) {
        formats.push({
          label: 'Original Album Cover Artwork (640x640)',
          quality: 'HD',
          type: 'image',
          ext: 'jpg',
          url: cover
        });
      }

      return {
        type: 'audio',
        title,
        artist,
        album,
        year: trackInfo.year,
        cover,
        thumbnail: cover,
        downloadUrl: `${baseStreamUrl}&format=mp3&bitrate=320k`,
        fileName: `${title}.mp3`,
        formats
      };
    }
  } catch (err) {
    console.warn('[Spotify] spottydl getTrack gagal, mencoba fallback:', err.message);
  }

  // Method 2: Spotify oEmbed metadata fallback
  try {
    const res = await axios.get(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
      timeout: 5000
    });
    if (res.data && res.data.title) {
      const rawTitle = res.data.title;
      const cover = res.data.thumbnail_url;
      const query = encodeURIComponent(rawTitle);
      const baseStreamUrl = `/api/stream/music?q=${query}&title=${encodeURIComponent(rawTitle)}`;

      return {
        type: 'audio',
        title: rawTitle,
        artist: 'Spotify Artist',
        cover,
        thumbnail: cover,
        downloadUrl: `${baseStreamUrl}&format=mp3&bitrate=320k`,
        fileName: `${rawTitle}.mp3`,
        formats: [
          {
            label: 'Studio Master Audio (320kbps MP3)',
            quality: '320kbps',
            type: 'audio',
            ext: 'mp3',
            url: `${baseStreamUrl}&format=mp3&bitrate=320k`
          },
          {
            label: 'Standard Audio (128kbps MP3)',
            quality: '128kbps',
            type: 'audio',
            ext: 'mp3',
            url: `${baseStreamUrl}&format=mp3&bitrate=128k`
          },
          {
            label: 'Lossless Audio (WAV)',
            quality: 'WAV',
            type: 'audio',
            ext: 'wav',
            url: `${baseStreamUrl}&format=wav`
          },
          {
            label: 'Hi-Res Lossless (FLAC)',
            quality: 'FLAC',
            type: 'audio',
            ext: 'flac',
            url: `${baseStreamUrl}&format=flac`
          },
          ...(cover ? [{
            label: 'Album Cover (HD)',
            quality: 'HD',
            type: 'image',
            ext: 'jpg',
            url: cover
          }] : [])
        ]
      };
    }
  } catch (err) {
    console.warn('[Spotify] oEmbed fallback gagal:', err.message);
  }

  throw new Error('Gagal mengunduh musik dari Spotify. Pastikan link lagu Spotify valid.');
}
