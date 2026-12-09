import type { Metadata } from 'next';
import { TrendingPage } from '@/components/feed/TrendingPage';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Trending() {
  return <TrendingPage />;
}
