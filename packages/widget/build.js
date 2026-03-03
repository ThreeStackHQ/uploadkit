const esbuild = require('esbuild');
const fs = require('fs');

if (!fs.existsSync('dist')) fs.mkdirSync('dist');

Promise.all([
  esbuild.build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'UploadKit',
    outfile: 'dist/widget.js',
  }),
  esbuild.build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    minify: true,
    format: 'esm',
    outfile: 'dist/widget.esm.js',
  }),
]).then(() => {
  console.log('Widget built successfully');
}).catch((e) => {
  console.error(e);
  process.exit(1);
});
