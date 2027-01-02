import type { Metadata } from 'next';

export const metadata: Metadata = { title: '游戏大厅' };

export default function CityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
