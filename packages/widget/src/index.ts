// UploadKit Widget - esbuild IIFE
// Usage: <script src="cdn.uploadkit.io/widget.js" data-project-key="..."></script>
// Or: window.UploadKit.init({ projectKey: '...', onSuccess: (file) => {} })
(function(global: typeof window) {
  const UploadKit = {
    init: function(config: { projectKey: string }) {
      console.log('[UploadKit] initialized with projectKey:', config.projectKey);
    }
  };
  global.UploadKit = UploadKit;
  // Auto-init from data-project-key attribute
  const scripts = document.querySelectorAll('script[data-project-key]');
  scripts.forEach(script => {
    UploadKit.init({ projectKey: script.getAttribute('data-project-key')! });
  });
})(window);
