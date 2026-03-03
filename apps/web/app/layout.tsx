import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL('https://uploadkit.io'),
  title: {
    default: 'UploadKit — File uploads for indie SaaS',
    template: '%s | UploadKit',
  },
  description:
    'Drag-drop widget, image transforms, global CDN. File hosting for indie SaaS — no DevOps required. Ready in 5 minutes.',
  keywords: ['file upload', 'CDN', 'image transforms', 'SaaS', 'developer tools', 'S3', 'react'],
  authors: [{ name: 'UploadKit' }],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'UploadKit',
    title: 'UploadKit — File uploads for indie SaaS',
    description:
      'Drag-drop widget, image transforms, global CDN. File hosting for indie SaaS — no DevOps required.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'UploadKit — File uploads for indie SaaS',
    description:
      'Drag-drop widget, image transforms, global CDN. Ready in 5 minutes.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'UploadKit',
    applicationCategory: 'DeveloperApplication',
    description: 'File uploads for indie SaaS — no DevOps required',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return (
    <html lang="en" className="dark">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className={`${inter.className} bg-[#0f172a] text-white antialiased`}>
        {children}
      </body>
    </html>
  );
}
