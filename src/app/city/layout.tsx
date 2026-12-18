import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    absolute: '大帅哥城市 — 大都会城市建造',
  },
  description:
    '细节丰富的等距视角城市建造游戏。规划大都会、管理资源，看汽车、飞机、直升机、船只与火车穿梭其间。',
  openGraph: {
    title: '大帅哥城市 — 大都会城市建造',
    description:
      '细节丰富的等距视角城市建造游戏。规划大都会、管理资源，看汽车、飞机、直升机、船只与火车穿梭其间。',
    type: 'website',
    siteName: '大帅哥城市',
    images: [
      {
        url: '/opengraph-image.png',
        width: 1179,
        height: 1406,
        type: 'image/png',
        alt: '大帅哥城市 等距视角城市建造游戏截图',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/opengraph-image.png'],
  },
};

export default function CityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
