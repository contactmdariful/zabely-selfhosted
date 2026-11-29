import { Suspense } from 'react';
import Layout from '@/components/layout/Layout';
import HeroBanner from '@/components/home/HeroBanner';
import { useHomepageSections } from '@/hooks/useHomepageSections';
import { useSiteInfo } from '@/hooks/useSettings';
import SEOHead from '@/components/common/SEOHead';
import LazyMount from '@/components/common/LazyMount';
import { lazyWithRetry } from '@/lib/lazyWithRetry';

import { getPublicOrigin } from '@/lib/utils';

const CategoryShowcase = lazyWithRetry(() => import('@/components/home/CategoryShowcase'));
const FeaturedProducts = lazyWithRetry(() => import('@/components/home/FeaturedProducts'));
const NewArrivals = lazyWithRetry(() => import('@/components/home/NewArrivals'));


const Index = () => {
  const { data: sections } = useHomepageSections();
  const { data: siteInfo } = useSiteInfo();

  const siteName = siteInfo?.name_en || 'Zabely.com';

  const isSectionVisible = (key: string) => {
    const section = sections?.find(s => s.section_key === key);
    return section?.is_visible !== false;
  };

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteName,
      url: getPublicOrigin(),
      ...(siteInfo?.logo_url && { logo: siteInfo.logo_url }),
      ...(siteInfo?.email && { email: siteInfo.email }),
      ...(siteInfo?.phone && { telephone: siteInfo.phone }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteName,
      url: getPublicOrigin(),
      potentialAction: {
        '@type': 'SearchAction',
        target: `${getPublicOrigin()}/shop?search={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ];

  return (
    <Layout>
      <SEOHead
        title="Online Shopping in Bangladesh"
        description={`${siteName} — Shop electronics, fashion, home, kitchen & lifestyle products at the best prices with fast nationwide delivery.`}
        canonicalPath="/"
        jsonLd={jsonLd}
      />

      {/* Hero — full bleed. Rendered synchronously; never gated on Supabase
          settings. Homepage sections are consulted only for below-the-fold
          modules so Hero paints on first hydration. */}
      <HeroBanner />

      {/* Visually hidden H1 preserves semantic heading for SEO */}
      <h1 className="sr-only">{siteName} — Online Shopping in Bangladesh</h1>

      {/* Content sections with generous spacing. Below-the-fold sections are
          gated on IntersectionObserver so their chunks + queries defer until
          near-viewport, cutting hydration work on initial load. */}
      {/* Each section reserves its own height while its code/data load so the
          footer never jumps (desktop CLS). */}
      {isSectionVisible('category_showcase') && (
        <LazyMount minHeight={330}>
          <Suspense fallback={<div aria-hidden="true" className="min-h-[330px]" />}>
            <CategoryShowcase />
          </Suspense>
        </LazyMount>
      )}

      {isSectionVisible('featured_products') && (
        <LazyMount minHeight={900}>
          <Suspense fallback={<div aria-hidden="true" className="min-h-[900px]" />}>
            <FeaturedProducts />
          </Suspense>
        </LazyMount>
      )}

      {isSectionVisible('new_arrivals') && (
        <LazyMount minHeight={900}>
          <Suspense fallback={<div aria-hidden="true" className="min-h-[900px]" />}>
            <div className="gradient-mesh">
              <NewArrivals />
            </div>
          </Suspense>
        </LazyMount>
      )}

    </Layout>
  );

};

export default Index;
