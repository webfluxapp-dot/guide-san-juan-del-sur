import type { Metadata, Viewport } from 'next';
import { Barlow, Inter } from 'next/font/google';
import '../globals.css';

const barlow = Barlow({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-head', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = { title: 'Panel · Guide San Juan del Sur', robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#035174', width: 'device-width', initialScale: 1 };
export const dynamic = 'force-dynamic';

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${barlow.variable} ${inter.variable}`}>
      <body className="admin">{children}</body>
    </html>
  );
}
