interface UploadKitConfig {
  projectKey: string;
  onSuccess?: (file: UploadResult) => void;
  onError?: (error: Error) => void;
  accept?: string;
  maxSize?: number;
  apiUrl?: string;
}

interface UploadResult {
  id: string;
  cdnUrl: string;
  key: string;
  size: string;
  mimeType: string;
}

(function (global: Window & typeof globalThis) {
  'use strict';

  function el(tag: string, styles?: Partial<CSSStyleDeclaration>): HTMLElement {
    const e = document.createElement(tag);
    if (styles) Object.assign(e.style, styles);
    return e;
  }

  function attr(element: HTMLElement, key: string, value: string): void {
    element.setAttribute(key, value);
  }

  const UploadKit = {
    init(config: UploadKitConfig) {
      const { projectKey, onSuccess, onError, accept = '*/*', maxSize, apiUrl = '' } = config;

      const wrapper = el('div', { fontFamily: 'system-ui,sans-serif', maxWidth: '480px', margin: '16px auto' });

      const zone = el('div', {
        border: '2px dashed #10b981',
        borderRadius: '12px',
        padding: '32px',
        textAlign: 'center',
        cursor: 'pointer',
        background: '#f0fdf4',
        transition: 'background 0.2s',
      });

      const icon = el('div', { fontSize: '40px', marginBottom: '12px' });
      icon.textContent = '\u2601\uFE0F';

      const label = el('p', { margin: '0 0 8px', color: '#065f46', fontWeight: '600' });
      label.textContent = 'Drop files here or click to upload';

      const hint = el('p', { margin: '0', fontSize: '12px', color: '#6b7280' });
      hint.textContent = accept !== '*/*' ? 'Accepted: ' + accept : 'Any file type';

      const input = el('input', { display: 'none' }) as HTMLInputElement;
      attr(input, 'type', 'file');
      attr(input, 'accept', accept);

      const progressWrap = el('div', {
        height: '4px',
        background: '#e5e7eb',
        borderRadius: '2px',
        marginTop: '12px',
        display: 'none',
        overflow: 'hidden',
      });
      const progressBar = el('div', {
        height: '100%',
        width: '0%',
        background: '#10b981',
        transition: 'width 0.3s',
      });
      progressWrap.appendChild(progressBar);

      const status = el('p', { margin: '8px 0 0', fontSize: '13px', color: '#6b7280', minHeight: '20px' });
      const preview = el('div', { marginTop: '12px', display: 'none' });

      zone.appendChild(icon);
      zone.appendChild(label);
      zone.appendChild(hint);
      zone.appendChild(input);
      zone.appendChild(progressWrap);
      zone.appendChild(status);
      zone.appendChild(preview);
      wrapper.appendChild(zone);
      document.body.appendChild(wrapper);

      function setStatus(msg: string, color: string) {
        status.textContent = msg;
        status.style.color = color;
      }

      function uploadFile(file: File) {
        if (maxSize && file.size > maxSize) {
          setStatus('File too large (max ' + Math.round(maxSize / 1024 / 1024) + 'MB)', '#ef4444');
          if (onError) onError(new Error('File too large'));
          return;
        }

        progressWrap.style.display = 'block';
        progressBar.style.width = '0%';
        setStatus('Uploading...', '#10b981');

        const fd = new FormData();
        fd.append('file', file);

        const xhr = new XMLHttpRequest();
        xhr.open('POST', apiUrl + '/api/v1/upload');
        xhr.setRequestHeader('x-api-key', projectKey);

        xhr.upload.onprogress = function(e) {
          if (e.lengthComputable) {
            progressBar.style.width = Math.round((e.loaded / e.total) * 100) + '%';
          }
        };

        xhr.onload = function() {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const result: UploadResult = JSON.parse(xhr.responseText);
              setStatus('Upload complete!', '#10b981');
              progressBar.style.width = '100%';

              preview.style.display = 'block';
              preview.innerHTML = '';

              if (result.mimeType.startsWith('image/')) {
                const img = el('img', {
                  maxWidth: '100%',
                  maxHeight: '120px',
                  borderRadius: '6px',
                  objectFit: 'cover',
                }) as HTMLImageElement;
                attr(img, 'src', result.cdnUrl);
                attr(img, 'alt', '');
                preview.appendChild(img);
              } else {
                const info = el('div', {
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px',
                  background: '#f9fafb',
                  borderRadius: '6px',
                });
                const ico = el('span', { fontSize: '20px' });
                ico.textContent = 'File';
                const name = el('span', { fontSize: '13px', color: '#374151' });
                name.textContent = file.name;
                info.appendChild(ico);
                info.appendChild(name);
                preview.appendChild(info);
              }

              if (onSuccess) onSuccess(result);
            } catch {
              setStatus('Upload failed', '#ef4444');
              if (onError) onError(new Error('Invalid response'));
            }
          } else {
            let msg = 'Upload failed';
            try {
              msg = JSON.parse(xhr.responseText).error ?? msg;
            } catch { /* ignore */ }
            setStatus(msg, '#ef4444');
            progressBar.style.width = '0%';
            if (onError) onError(new Error(msg));
          }
        };

        xhr.onerror = function() {
          setStatus('Network error', '#ef4444');
          if (onError) onError(new Error('Network error'));
        };

        xhr.send(fd);
      }

      zone.addEventListener('click', function() { input.click(); });
      input.addEventListener('change', function() {
        if (input.files && input.files[0]) uploadFile(input.files[0]);
      });
      zone.addEventListener('dragover', function(e) {
        e.preventDefault();
        zone.style.background = '#d1fae5';
      });
      zone.addEventListener('dragleave', function() {
        zone.style.background = '#f0fdf4';
      });
      zone.addEventListener('drop', function(e: DragEvent) {
        e.preventDefault();
        zone.style.background = '#f0fdf4';
        const file = e.dataTransfer && e.dataTransfer.files[0];
        if (file) uploadFile(file);
      });
    }
  };

  (global as Record<string, unknown>).UploadKit = UploadKit;

  const scripts = document.querySelectorAll('script[data-project-key]');
  scripts.forEach(function(script) {
    const key = script.getAttribute('data-project-key');
    if (key) UploadKit.init({ projectKey: key });
  });
})(window);
