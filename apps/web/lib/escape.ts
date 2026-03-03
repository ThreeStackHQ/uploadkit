/**
 * [SEC-010] escapeHtml — sanitize user-controlled strings before rendering in HTML.
 * Used in widget DOM rendering and email templates.
 */
export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * [SEC-011] Escape for use inside HTML attributes (href, src, etc.)
 * Strips javascript: and data: URI schemes in addition to HTML entities.
 */
export function escapeAttr(unsafe: string): string {
  const escaped = escapeHtml(unsafe);
  // Prevent javascript: and data: URLs in href/src
  if (/^\s*(javascript|data|vbscript):/i.test(unsafe)) {
    return '#';
  }
  return escaped;
}
