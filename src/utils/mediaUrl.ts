/**
 * Resolves a filename under public/media/ using Vite's configured base URL.
 * Rejects path traversal segments so only flat media filenames are returned.
 */
export function mediaUrl(file: string): string {
  const cleaned = file.replace(/^\/+/, '');
  if (!/^[a-z0-9][a-z0-9.-]*\.(webp|mp4|webm|svg)$/i.test(cleaned) || cleaned.includes('..')) {
    return `${import.meta.env.BASE_URL}media/hero-poster.webp`;
  }
  return `${import.meta.env.BASE_URL}media/${cleaned}`;
}
