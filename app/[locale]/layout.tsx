import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Barlow, Inter } from 'next/font/google';
import { SITE_URL } from '@/lib/db';
import { isLocale, LOCALES } from '@/lib/i18n';
import '../globals.css';

const barlow = Barlow({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-head', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = { metadataBase: new URL(SITE_URL), applicationName: 'Guide San Juan del Sur' };
export const viewport: Viewport = { themeColor: '#035174', width: 'device-width', initialScale: 1 };
export const generateStaticParams = () => LOCALES.map((locale) => ({ locale }));
export const dynamicParams = false;

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} className={`${barlow.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
