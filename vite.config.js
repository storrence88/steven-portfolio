import { defineConfig } from 'vite';

export default defineConfig({
  // relative asset paths so the build works at any mount point (GitHub Pages
  // serves project sites from /<repo>/)
  base: './',
  plugins: [
    {
      // The gem chunk is imported dynamically (so Three.js stays off the critical
      // execute path) but unconditionally — preload it so the fetch runs in
      // parallel with the main bundle instead of waterfalling behind it.
      name: 'modulepreload-gem-chunk',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          if (!ctx.bundle) return;
          const gem = Object.keys(ctx.bundle).find((k) => /gem-.*\.js$/.test(k));
          if (!gem) return;
          return [
            {
              tag: 'link',
              attrs: { rel: 'modulepreload', crossorigin: true, href: gem },
              injectTo: 'head',
            },
          ];
        },
      },
    },
  ],
});
