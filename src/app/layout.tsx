import type { Metadata, Viewport } from 'next';
import { Playfair_Display, DM_Sans } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import './globals.css';
import { GTProvider } from "gt-next";
import { AuthProvider } from '@/context/AuthContext';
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

const title = '大帅哥城市 — 3D 城市建造';
const description = '规划道路与街区，跟随市民漫步街头，或邀请好友在 3D 世界里共建一座城市。';

export const metadata: Metadata = {
  metadataBase: new URL('https://iso-city.com'),
  title: {
    default: title,
    template: '大帅哥城市 — %s',
  },
  description,
  openGraph: {
    title,
    description,
    type: 'website',
    siteName: '大帅哥城市',
    images: [
      {
        url: '/opengraph-image.png',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: '大帅哥城市的滨海城区与跨海大桥'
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
    title: '大帅哥城市'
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
  themeColor: '#cdeeff'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html className={`dark ${playfair.variable} ${dmSans.variable}`} lang="zh-CN">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="apple-touch-icon" href="/icon.png" />
      </head>
      <body className="bg-background text-foreground antialiased font-sans overflow-hidden">
        <GTProvider locale="zh">
          <AuthProvider>
            <SaveSyncProvider>{children}</SaveSyncProvider>
          </AuthProvider>
        </GTProvider>
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
