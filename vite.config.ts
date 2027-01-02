import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// VitePWA writes the same manifest link and service-worker registration into every page. With the relative base they
// would be './manifest.webmanifest' and './sw.js', which a page in games/<game-name>/ looks for in its own folder.
// So VitePWA gets this placeholder as the site root, and siteRootInEveryPage puts each page's own way up in its place.
const SITE_ROOT_PLACEHOLDER = '__SITE_ROOT__/';

function siteRootInEveryPage(): Plugin {
  return {
    name: 'site-root-in-every-page',
    apply: 'build',
    // Together with its place after VitePWA in the plugin list: the page must already hold the tags VitePWA adds.
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, { path }) {
        // The path starts with a slash: '/index.html', '/games/kids-quiz/index.html'.
        const folderDepth = path.split('/').length - 2;
        return html.replaceAll(SITE_ROOT_PLACEHOLDER, `./${'../'.repeat(folderDepth)}`);
      },
    },
  };
}

export default defineConfig({
  // Relative base: the built game must work from any sub-path of a static host
  // (for example https://user.github.io/pet-game/). An absolute base breaks asset URLs there.
  base: './',
  build: {
    rollupOptions: {
      // The root page is the screen for choosing a game, and each game is a page of its own in games/<game-name>/.
      // A page that is missing here is not in the built site at all; a new game also needs a card in index.html.
      input: {
        gameChooser: 'index.html',
        saveThePet: 'games/save-the-pet/index.html',
        gateShooter: 'games/gate-shooter/index.html',
        kidsQuiz: 'games/kids-quiz/index.html',
      },
    },
  },
  plugins: [
    VitePWA({
      // autoUpdate: a phone that installed the games gets a new build on the next open,
      // without a prompt screen the games do not have.
      registerType: 'autoUpdate',
      buildBase: SITE_ROOT_PLACEHOLDER,
      scope: SITE_ROOT_PLACEHOLDER,
      // Inline, not the shared registerSW.js: a page resolves the paths in that file against its own address,
      // so one file cannot register the same service worker from pages at different depths.
      injectRegister: 'inline',
      // autoUpdate turns these on by itself only when injectRegister is left at its default.
      // navigateFallback off: its default answers every unknown address in the site with the chooser's page,
      // which at a game's depth has broken style and links.
      // globPatterns: the default leaves out the models, the pictures and the letters, without which the site is not whole offline.
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: null,
        globPatterns: ['**/*.{js,css,html,png,svg,webp,woff2,glb}'],
      },
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'המשחקים',
        short_name: 'המשחקים',
        lang: 'he',
        dir: 'rtl',
        start_url: '.',
        scope: '.',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#37b3ff',
        theme_color: '#37b3ff',
        icons: [
          { src: 'app-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'app-icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'app-icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
    siteRootInEveryPage(),
  ],
});
