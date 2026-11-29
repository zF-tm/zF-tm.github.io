import { statSync } from 'node:fs';
import path from 'node:path';
import { DOWNLOAD_PREFIX, attachmentCard, isDownloadPath } from '../utils/attachments.mjs';

/**
 * Size in bytes of the attachment a public `/downloads/…` path points at, or 0 when
 * the file is missing or the path escapes the downloads directory.
 * @param {string} publicDir absolute path of the project's `public/` directory
 * @param {string} href site-relative attachment path
 */
export function attachmentSize(publicDir, href) {
  try {
    const downloadsRoot = path.join(publicDir, DOWNLOAD_PREFIX.replace(/^\/|\/$/g, ''));
    const target = path.resolve(publicDir, decodeURIComponent(href).replace(/^\/+/, ''));
    if (!target.startsWith(downloadsRoot + path.sep)) return 0;
    const stats = statSync(target);
    return stats.isFile() ? stats.size : 0;
  } catch {
    return 0;
  }
}

/**
 * Turns attachment links into download boxes while the site is built.
 *
 * A paragraph holding nothing but a link to `/downloads/…` becomes a box that names
 * the file, its kind and its size, with a download button. Links to `/downloads/…`
 * that sit inside a sentence are left alone, and every such link gets the site's
 * base path so the markup keeps working when the site is served from a subpath.
 *
 * @param {{ base?: string, publicDir: string }} options
 *   `base` is the site's base path prefix (`''` at the domain root) and `publicDir`
 *   the absolute path of the project's `public/` directory, used to read file sizes.
 */
export function rehypeAttachments({ base = '', publicDir }) {
  const prefix = base.replace(/\/$/, '');
  return () => tree => {
    transform(tree, node => {
      const link = loneAttachmentLink(node);
      if (!link) return null;
      const href = String(link.properties.href);
      const size = attachmentSize(publicDir, href);
      if (!size) console.warn(`[attachments] no file at public${href} — its download box will not show a size.`);
      return downloadCardNode(attachmentCard({
        href: `${prefix}${href}`,
        label: link.children.map(plainText).join('').trim(),
        title: link.properties.title,
        size
      }));
    });
    transform(tree, node => {
      if (node.tagName === 'a' && isDownloadPath(node.properties?.href)) node.properties.href = `${prefix}${node.properties.href}`;
      return null;
    });
  };
}

/** Walks every element, replacing those the visitor returns a new node for. */
function transform(node, visit) {
  if (!Array.isArray(node?.children)) return;
  node.children = node.children.map(child => {
    if (child?.type !== 'element') return child;
    const replacement = visit(child);
    if (replacement) return replacement;
    transform(child, visit);
    return child;
  });
}

/** The `<a>` of a paragraph that contains a single attachment link and nothing else. */
function loneAttachmentLink(node) {
  if (node.tagName !== 'p') return null;
  const meaningful = node.children.filter(child => child.type !== 'text' || child.value.trim() !== '');
  if (meaningful.length !== 1) return null;
  const [link] = meaningful;
  return link.type === 'element' && link.tagName === 'a' && isDownloadPath(link.properties?.href) ? link : null;
}

const text = value => ({ type: 'text', value });
const element = (tagName, properties, children = []) => ({ type: 'element', tagName, properties, children });
const plainText = node => node.type === 'text' ? node.value : (node.children ?? []).map(plainText).join('');

/**
 * The download box as hast. Keep this markup in step with `downloadCardHtml` in
 * `src/utils/attachments.mjs`, which builds the same box for the admin preview.
 * @param {ReturnType<typeof attachmentCard>} card
 */
export function downloadCardNode(card) {
  return element('div', { className: ['download-card'] }, [
    element('span', { className: ['download-badge'], 'aria-hidden': 'true' }, [text(card.badge)]),
    element('div', { className: ['download-body'] }, [
      element('p', { className: ['download-name'] }, [text(card.name)]),
      element('p', { className: ['download-meta'] }, [text(card.meta)]),
      ...(card.note ? [element('p', { className: ['download-note'] }, [text(card.note)])] : [])
    ]),
    element('a', { className: ['download-action'], href: card.href, download: card.fileName }, [
      text('Download'),
      element('span', { 'aria-hidden': 'true' }, [text('↓')])
    ])
  ]);
}
