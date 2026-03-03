/**
 * UploadKit Widget — vanilla JS embed
 * [SEC-010] All user content rendered via escapeHtml() — no raw innerHTML
 * [FLOW-005] Auto-init from data-project-key attribute
 *
 * Usage:
 *   <script src="cdn.uploadkit.io/widget.js"
 *           data-project-key="uk_xxxx_yyyy"
 *           data-on-success="handleUpload"
 *           data-allowed-types="image/*"
 *           data-max-size-mb="10"></script>
 *
 *   Or programmatic:
 *   window.UploadKit.init({ apiKey: '...', container: '#my-zone', onSuccess: fn })
 */
(function (global: typeof window) {
  'use strict';

  /** [SEC-010] Escape HTML to prevent XSS in widget DOM */
  function escapeHtml(unsafe: string): string {
    return unsafe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  /** Escape for HTML attribute values */
  function escapeAttr(unsafe: string): string {
    if (/^\s*(javascript|data|vbscript):/i.test(unsafe)) return '#';
    return escapeHtml(unsafe);
  }

  type UploadResult = {
    id: string;
    url: string;
    name: string;
    size: number;
    mimeType: string;
  };

  type UploadKitConfig = {
    apiKey: string;
    endpoint?: string;
    container?: string | HTMLElement;
    allowedTypes?: string;   // e.g. "image/*"
    maxSizeMb?: number;
    onSuccess?: (result: UploadResult) => void;
    onError?: (error: string) => void;
  };

  const DEFAULT_ENDPOINT = 'https://app.uploadkit.io/api/v1/upload';
  const STYLES = `
    .uk-zone { border: 2px dashed #cbd5e1; border-radius: 8px; padding: 32px; text-align: center; cursor: pointer; font-family: sans-serif; color: #64748b; background: #f8fafc; transition: border-color .2s, background .2s; }
    .uk-zone:hover, .uk-zone.uk-dragover { border-color: #6366f1; background: #eef2ff; }
    .uk-zone input[type=file] { display: none; }
    .uk-zone .uk-label { font-size: 14px; }
    .uk-zone .uk-label strong { color: #6366f1; }
    .uk-progress { height: 4px; background: #e2e8f0; border-radius: 2px; margin-top: 8px; overflow: hidden; }
    .uk-progress-bar { height: 100%; background: #6366f1; width: 0%; transition: width .3s; }
    .uk-file-list { list-style: none; padding: 0; margin: 8px 0 0; text-align: left; }
    .uk-file-item { font-size: 13px; padding: 4px 0; color: #334155; }
    .uk-file-item.uk-error { color: #ef4444; }
    .uk-file-item.uk-success { color: #22c55e; }
  `;

  function injectStyles(): void {
    if (document.getElementById('uploadkit-styles')) return;
    const style = document.createElement('style');
    style.id = 'uploadkit-styles';
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  function createZone(config: UploadKitConfig): HTMLElement {
    const zone = document.createElement('div');
    zone.className = 'uk-zone';
    // [SEC-010] Use escapeHtml on any user-provided strings rendered into the DOM
    const accept = escapeAttr(config.allowedTypes ?? '*');
    zone.innerHTML = [
      `<label class="uk-label">`,
      `  <strong>Choose file</strong> or drag &amp; drop`,
      `  <br><small>Max ${escapeHtml(String(config.maxSizeMb ?? 100))} MB</small>`,
      `  <input type="file" accept="${accept}" multiple>`,
      `</label>`,
      `<div class="uk-progress"><div class="uk-progress-bar" id="uk-bar"></div></div>`,
      `<ul class="uk-file-list" id="uk-list"></ul>`,
    ].join('');
    return zone;
  }

  async function uploadFile(
    file: File,
    config: UploadKitConfig,
    progressBar: HTMLElement | null,
    listEl: HTMLElement | null,
  ): Promise<void> {
    const maxBytes = (config.maxSizeMb ?? 100) * 1024 * 1024;
    // [SEC-010] Use escapeHtml when inserting file.name into DOM
    const safeName = escapeHtml(file.name);

    const li = document.createElement('li');
    li.className = 'uk-file-item';
    li.textContent = `Uploading: ${safeName}`;  // textContent is safe (no HTML)
    listEl?.appendChild(li);

    if (file.size > maxBytes) {
      li.className = 'uk-file-item uk-error';
      li.textContent = `✗ ${safeName} — too large (max ${config.maxSizeMb ?? 100}MB)`;
      config.onError?.(`File too large: ${file.name}`);
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(config.endpoint ?? DEFAULT_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${config.apiKey}` },
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Upload failed' }));
        li.className = 'uk-file-item uk-error';
        li.textContent = `✗ ${safeName} — ${escapeHtml(err.error ?? 'Upload failed')}`;
        config.onError?.(err.error ?? 'Upload failed');
        return;
      }

      const result = (await res.json()) as UploadResult;
      li.className = 'uk-file-item uk-success';
      // [SEC-010] Use textContent for all user-controlled strings
      li.textContent = `✓ ${safeName} — uploaded`;

      if (progressBar) progressBar.style.width = '100%';
      config.onSuccess?.(result);
    } catch (err) {
      li.className = 'uk-file-item uk-error';
      li.textContent = `✗ ${safeName} — network error`;
      config.onError?.(`Network error uploading ${file.name}`);
    }
  }

  function init(config: UploadKitConfig): void {
    if (!config.apiKey) {
      console.warn('[UploadKit] apiKey is required');
      return;
    }

    injectStyles();

    let container: HTMLElement | null = null;
    if (config.container) {
      container = typeof config.container === 'string'
        ? document.querySelector<HTMLElement>(config.container)
        : config.container;
    }

    const zone = createZone(config);
    if (container) {
      container.appendChild(zone);
    } else {
      document.body.appendChild(zone);
    }

    const input = zone.querySelector<HTMLInputElement>('input[type=file]');
    const progressBar = zone.querySelector<HTMLElement>('.uk-progress-bar');
    const listEl = zone.querySelector<HTMLElement>('.uk-file-list');

    async function handleFiles(fileList: FileList): Promise<void> {
      if (progressBar) progressBar.style.width = '10%';
      const uploads = Array.from(fileList).map(f =>
        uploadFile(f, config, progressBar, listEl)
      );
      await Promise.all(uploads);
    }

    input?.addEventListener('change', () => {
      if (input.files?.length) handleFiles(input.files);
    });

    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('uk-dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('uk-dragover'));
    zone.addEventListener('drop', (e: DragEvent) => {
      e.preventDefault();
      zone.classList.remove('uk-dragover');
      if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
    });

    zone.querySelector('label')?.addEventListener('click', () => input?.click());
    console.log('[UploadKit] Widget initialized', { endpoint: config.endpoint ?? DEFAULT_ENDPOINT });
  }

  const UploadKit = { init, escapeHtml };
  (global as any).UploadKit = UploadKit;

  // [FLOW-005] Auto-init from data-project-key attribute on script tag
  document.addEventListener('DOMContentLoaded', () => {
    const scripts = document.querySelectorAll<HTMLScriptElement>('script[data-project-key]');
    scripts.forEach(script => {
      const apiKey = script.getAttribute('data-project-key') ?? '';
      const container = script.getAttribute('data-container') ?? undefined;
      const allowedTypes = script.getAttribute('data-allowed-types') ?? undefined;
      const maxSizeMb = script.getAttribute('data-max-size-mb')
        ? parseInt(script.getAttribute('data-max-size-mb')!)
        : undefined;
      const onSuccessName = script.getAttribute('data-on-success');
      const onSuccess = onSuccessName
        ? (global as any)[onSuccessName] as UploadKitConfig['onSuccess']
        : undefined;

      init({ apiKey, container, allowedTypes, maxSizeMb, onSuccess });
    });
  });
})(window);
