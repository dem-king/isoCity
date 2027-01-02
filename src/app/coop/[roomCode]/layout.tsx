import type { Metadata } from 'next';

interface Props {
  params: Promise<{ roomCode: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { roomCode } = await params;
  const code = roomCode.toUpperCase();
  
  const title = `加入共建房间 ${code}`;
  const fullTitle = `大帅哥城市 — ${title}`;
  const description = `加入房间 ${code}，和朋友一起建造 3D 城市。`;

  return {
    title,
    description,
    openGraph: {
      title: fullTitle,
      description,
      siteName: '大帅哥城市',
      images: ['/opengraph-image.png'],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: ['/opengraph-image.png'],
    },
  };
}

export default function CoopRoomLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
