import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute: 'OG Preview — 大帅哥城市' },
  robots: 'noindex, nofollow',
};

export default function ThumbnailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
