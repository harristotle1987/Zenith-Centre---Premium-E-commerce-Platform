export function optimizeImageUrl(url?: string, width: number = 600, quality: number = 78): string {
  if (!url) return '';
  try {
    if (url.includes('images.unsplash.com')) {
      const parsed = new URL(url);
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      parsed.searchParams.set('w', String(width));
      parsed.searchParams.set('q', String(quality));
      return parsed.toString();
    }
  } catch {}
  return url;
}
