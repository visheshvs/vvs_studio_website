'use client';

import { usePathname } from 'next/navigation';
import Script from 'next/script';
import { useEffect } from 'react';
import { siteOf, track } from '@/lib/analytics';

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

/**
 * Analytics component for audience tracking.
 * Only loads when NEXT_PUBLIC_GA_MEASUREMENT_ID is set (e.g. in production via GitHub Secrets).
 * Tracks page views on initial load and client-side navigation.
 * What visitors do beyond page views is sent as events from lib/analytics.ts.
 */
export function Analytics() {
  const pathname = usePathname();

  // Track page views on client-side navigation (SPA)
  useEffect(() => {
    if (!GA_MEASUREMENT_ID || typeof window.gtag !== 'function') return;

    window.gtag('config', GA_MEASUREMENT_ID, {
      page_path: pathname,
    });
  }, [pathname]);

  // A link that leaves the site is counted by the site it goes to, wherever on the site it is.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      const site = link ? siteOf(link.getAttribute('href') ?? '', window.location.href) : null;
      if (site) track('left_site', { site }, true);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  // Don't render anything if no measurement ID (local dev, or secret not configured)
  if (!GA_MEASUREMENT_ID) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${GA_MEASUREMENT_ID}', {
            page_path: window.location.pathname,
            anonymize_ip: true
          });
        `}
      </Script>
    </>
  );
}
