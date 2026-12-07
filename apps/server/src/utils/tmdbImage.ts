/**
 * Dispatcharr VOD metadata and Channels DVR's library (from imported files' .nfo metadata) can
 * point straight at TMDB's public image CDN. This is a narrow exception to the image proxy's
 * origin pinning, never a general URL proxy: only https://image.tmdb.org, only its usual
 * /t/p/<size>/<file> image paths, and nothing else in the URL.
 *
 * Returns the URL as it will be fetched, or null for anything else.
 */
export function tmdbImageUrl(imagePath: string): string | null {
  try {
    const parsed = new URL(imagePath);
    if (
      parsed.origin === 'https://image.tmdb.org' &&
      !parsed.username &&
      !parsed.password &&
      !parsed.search &&
      !parsed.hash &&
      /^\/t\/p\/(?:original|w\d+(?:_and_h\d+_bestv2)?)\/[a-zA-Z0-9_-]+\.(?:jpg|jpeg|png|webp)$/.test(
        parsed.pathname
      )
    ) {
      return parsed.href;
    }
  } catch {
    // Not an absolute URL: a path on the media server itself.
  }
  return null;
}
