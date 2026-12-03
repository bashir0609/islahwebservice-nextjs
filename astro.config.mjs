import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import vercel from '@astrojs/vercel';

export default defineConfig({
  integrations: [react()],
  vite: { define: { 'import.meta.env.PUBLIC_TURNSTILE_SITE_KEY': JSON.stringify(process.env.PUBLIC_TURNSTILE_SITE_KEY || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || '') }, plugins: [tailwindcss()], css: { postcss: { plugins: [] } } },
  adapter: vercel(),
  output: 'static',
  site: 'https://www.islahwebservice.com',
  trailingSlash: 'never',
});
