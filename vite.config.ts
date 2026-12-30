import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative base: the built game must work from any sub-path of a static host
  // (for example https://user.github.io/pet-game/). An absolute base breaks asset URLs there.
  base: './',
  build: {
    rollupOptions: {
      // One site, several games: each game is a page of its own in games/<game-name>/, built from its own folder.
      // A game that is missing here is not in the built site at all.
      input: {
        saveThePet: 'index.html',
        gateShooter: 'games/gate-shooter/index.html',
        kidsQuiz: 'games/kids-quiz/index.html',
      },
    },
  },
  plugins: [
    VitePWA({
      // autoUpdate: a phone that installed the game gets a new build on the next open,
      // without a prompt screen the game does not have.
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'הצל את הכלב',
        short_name: 'הצל את הכלב',
        lang: 'he',
        dir: 'rtl',
        start_url: '.',
        scope: '.',
        display: 'fullscreen',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          { src: 'app-icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'app-icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'app-icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
