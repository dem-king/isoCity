import type { Metadata, Viewport } from 'next';
import { Playfair_Display, DM_Sans } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { GTProvider } from "gt-next";
import { SaveSyncProvider } from '@/components/SaveSyncProvider';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  weight: ['400', '500', '600', '700', '800', '900']
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
  weight: ['400', '500', '600', '700']
});

export const metadata: Metadata = {
  metadataBase: new URL('https://iso-city.com'),
  title: {
    default: 'ISO 世界 — 游戏大厅',
    template: 'ISO 世界 — %s',
  },
  description: '一个入口，两个世界：在《大帅哥城市》规划你的大都会，或在《IsoCoaster》打造你的过山车乐园。',
  openGraph: {
    title: 'ISO 世界 — 游戏大厅',
    description: '一个入口，两个世界：在《大帅哥城市》规划你的大都会，或在《IsoCoaster》打造你的过山车乐园。',
    type: 'website',
    siteName: 'ISO 世界',
    images: [
      {
        url: '/opengraph-image.png',
        width: 1179,
        height: 1406,
        type: 'image/png',
        alt: 'ISO 世界 等距视角游戏截图'
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/opengraph-image.png'],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ISO 世界'
  },
  formatDetection: {
    telephone: false
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0f1219'
};

export default async function RootLayout({ children }: {children: React.ReactNode;}) {
  return (
  <html className={`dark ${playfair.variable} ${dmSans.variable}`} lang="zh-CN">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="apple-touch-icon" href="/assets/buildings/residential.png" />
        {/* Preload critical game assets - WebP for browsers that support it */}
        <link
        rel="preload"
        href="/assets/sprites_red_water_new.webp"
        as="image"
        type="image/webp" />

        <link
        rel="preload"
        href="/assets/water.webp"
        as="image"
        type="image/webp" />

      </head>
      <body className="bg-background text-foreground antialiased font-sans overflow-hidden"><GTProvider locale="zh"><SaveSyncProvider>{children}</SaveSyncProvider><Analytics /></GTProvider></body>
    </html>
  );
}