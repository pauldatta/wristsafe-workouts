/**
 * Resolves a filename under public/media/ (or the flat public/media/demos/
 * directory) using Vite's configured base URL. Rejects traversal segments,
 * nested subdirectories, and unexpected extensions.
 */
export function mediaUrl(file: string): string {
  const cleaned = file.replace(/^\/+/, '');
  if (
    !/^(?:demos\/)?[a-z0-9][a-z0-9.-]*\.(webp|mp4|webm|svg)$/i.test(cleaned) ||
    cleaned.includes('..')
  ) {
    return `${import.meta.env.BASE_URL}media/hero-poster.webp`;
  }
  return `${import.meta.env.BASE_URL}media/${cleaned}`;
}
