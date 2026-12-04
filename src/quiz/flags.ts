// Flag image URLs from flag-icons, bundled by Vite (only the files are copied;
// nothing is loaded until an <img> asks for it).
const urls = import.meta.glob('/node_modules/flag-icons/flags/4x3/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const byId = new Map<string, string>();
for (const [path, url] of Object.entries(urls)) byId.set(path.split('/').pop()!.replace('.svg', ''), url);

export function flagUrl(id: string): string | undefined {
  return byId.get(id);
}
