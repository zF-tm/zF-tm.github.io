/**
 * Shared helpers for downloadable file attachments.
 *
 * An attachment is a plain Markdown link that points at `/downloads/…`. When such a
 * link is the only thing in its paragraph, the site build turns it into a download
 * box; inline links keep behaving like ordinary links. Keeping the source as plain
 * Markdown means notes stay portable and need no custom syntax.
 *
 *   [Capture file](/downloads/notes/wifi/airodump-ng/handshake.pcap "Four-way handshake")
 */

/** Public URL prefix (and `public/` subdirectory) that holds attachments. */
export const DOWNLOAD_PREFIX = '/downloads/';

/** Largest attachment the admin panel accepts, kept well under GitHub's limits. */
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

/**
 * Extensions refused by the admin panel. GitHub Pages serves every file in the
 * repository from the site's own origin and cannot send `Content-Disposition`, so
 * uploading one of these would publish a live page (and runnable script) on the
 * site's origin instead of a download. Put them in a `.zip` instead.
 */
export const BLOCKED_ATTACHMENT_EXTENSIONS = ['html', 'htm', 'xhtml', 'shtml', 'svg', 'js', 'mjs', 'cjs', 'xml', 'xsl', 'webmanifest'];

const KIND_LABELS = {
  '7z': '7-Zip', bz2: 'Bzip2', gz: 'Gzip', rar: 'RAR', tar: 'Tarball', tgz: 'Tarball', xz: 'XZ', zip: 'ZIP archive',
  cap: 'Packet capture', pcap: 'Packet capture', pcapng: 'Packet capture', hccapx: 'Hashcat capture',
  csv: 'CSV data', json: 'JSON data', log: 'Log file', md: 'Markdown', pdf: 'PDF document', rtf: 'Rich text',
  tsv: 'TSV data', txt: 'Text file', yaml: 'YAML data', yml: 'YAML data',
  doc: 'Word document', docx: 'Word document', odp: 'Presentation', ods: 'Spreadsheet', odt: 'Document',
  ppt: 'Presentation', pptx: 'Presentation', xls: 'Spreadsheet', xlsx: 'Spreadsheet',
  c: 'C source', cpp: 'C++ source', go: 'Go source', java: 'Java source', php: 'PHP source', ps1: 'PowerShell script',
  py: 'Python script', rb: 'Ruby script', rs: 'Rust source', sh: 'Shell script', sql: 'SQL script',
  apk: 'Android package', bin: 'Binary', deb: 'Debian package', dll: 'Windows library', elf: 'ELF binary',
  exe: 'Windows executable', img: 'Disk image', iso: 'Disk image', ova: 'Virtual appliance', vmdk: 'Disk image',
  asc: 'Signature', key: 'Key file', pem: 'Certificate', pub: 'Public key', sig: 'Signature',
  gif: 'Image', jpeg: 'Image', jpg: 'Image', png: 'Image', webp: 'Image',
  flac: 'Audio', mp3: 'Audio', mp4: 'Video', mkv: 'Video', mov: 'Video', wav: 'Audio', webm: 'Video'
};

/**
 * Lowercase extension of a file name, without the dot (`''` when there is none).
 * @param {unknown} name
 */
export function attachmentExtension(name) {
  const match = /\.([A-Za-z0-9]{1,12})$/.exec(typeof name === 'string' ? name : '');
  return match ? match[1].toLowerCase() : '';
}

/**
 * Human label for what kind of file this is, e.g. `Packet capture`.
 * @param {unknown} name
 */
export function attachmentKind(name) {
  const extension = attachmentExtension(name);
  return KIND_LABELS[extension] ?? (extension ? `${extension.toUpperCase()} file` : 'File');
}

/**
 * Byte count as a short, readable size, e.g. `1.4 MB`. Empty when unknown.
 * @param {unknown} bytes
 */
export function formatBytes(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size < 0) return '';
  if (size < 1000) return `${Math.round(size)} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) { value /= 1024; unit += 1; }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

/**
 * True for a site-relative `/downloads/…` path, the only links turned into boxes.
 * @param {unknown} href
 */
export function isDownloadPath(href) {
  return typeof href === 'string' && href.startsWith(DOWNLOAD_PREFIX) && !href.includes('//') && !href.includes('\\');
}

/** @param {string} value */
function decodePath(value) {
  try { return decodeURIComponent(value); } catch { return value; }
}

/**
 * Everything the download box needs to render, derived from one attachment link.
 * @param {{ href: string, label?: unknown, title?: unknown, size?: unknown }} link
 *   `href` is the public path, `label` the link text, `title` the optional Markdown
 *   link title shown as a description, and `size` the file size in bytes.
 */
export function attachmentCard({ href, label, title, size }) {
  const fileName = decodePath(String(href).split('/').pop() ?? '') || 'file';
  const name = (typeof label === 'string' ? label.trim() : '') || fileName;
  const kind = attachmentKind(fileName);
  // A missing (or empty) file has no size worth showing, so the box names the kind only.
  const bytes = size ? formatBytes(size) : '';
  return {
    href,
    fileName,
    name,
    kind,
    /** Short detail line under the name, e.g. `Packet capture · 1.4 MB`. */
    meta: bytes ? `${kind} · ${bytes}` : kind,
    note: (typeof title === 'string' ? title.trim() : ''),
    /** Letters for the box's badge, e.g. `PCAP`. */
    badge: (attachmentExtension(fileName) || 'file').toUpperCase()
  };
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

/**
 * The download box as an HTML string, for the admin panel's Markdown preview.
 * Keep this markup in step with `downloadCardNode` in `src/plugins/rehype-attachments.mjs`,
 * which builds the same box while the site is built.
 * @param {ReturnType<typeof attachmentCard>} card
 */
export function downloadCardHtml(card) {
  return [
    '<div class="download-card">',
    `<span class="download-badge" aria-hidden="true">${escapeHtml(card.badge)}</span>`,
    '<div class="download-body">',
    `<p class="download-name">${escapeHtml(card.name)}</p>`,
    `<p class="download-meta">${escapeHtml(card.meta)}</p>`,
    card.note ? `<p class="download-note">${escapeHtml(card.note)}</p>` : '',
    '</div>',
    `<a class="download-action" href="${escapeHtml(card.href)}" download="${escapeHtml(card.fileName)}">Download<span aria-hidden="true">\u2193</span></a>`,
    '</div>'
  ].join('');
}
