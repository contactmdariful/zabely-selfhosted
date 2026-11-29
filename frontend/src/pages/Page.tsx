import { useParams } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { useStaticPage } from '@/hooks/useStaticPages';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import SEOHead from '@/components/common/SEOHead';
import BreadcrumbSchema from '@/components/common/BreadcrumbSchema';
import { getPublicOrigin } from '@/lib/utils';

import AboutUs from './AboutUs';
import ContactUs from './ContactUs';
import ShippingPolicy from './ShippingPolicy';
import ReturnPolicy from './ReturnPolicy';
import PrivacyPolicy from './PrivacyPolicy';
import TermsConditions from './TermsConditions';

const Page = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { data: page, isLoading } = useStaticPage(slug || '');

  if (slug === 'about-us') return <AboutUs />;
  if (slug === 'contact-us') return <ContactUs />;
  if (slug === 'shipping-policy') return <ShippingPolicy />;
  if (slug === 'return-policy') return <ReturnPolicy />;
  if (slug === 'privacy-policy') return <PrivacyPolicy />;
  if (slug === 'terms-conditions') return <TermsConditions />;

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-10 w-1/2 mb-4" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Layout>
    );
  }

  if (!page) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">Page not found</h1>
          <Button onClick={() => navigate('/')}>Back to Home</Button>
        </div>
      </Layout>
    );
  }

  const title = page.title_en;
  const content = page.content_en;
  const sanitizedContent = content ? DOMPurify.sanitize(content) : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    url: `${getPublicOrigin()}/page/${slug}`,
  };

  return (
    <Layout>
      <SEOHead
        title={page.meta_title_en || title}
        description={page.meta_description_en || `${title} — Zabely.com`}
        canonicalPath={`/page/${slug}`}
        jsonLd={jsonLd}
      />
      <BreadcrumbSchema
        items={[
          { name: 'Home', path: '/' },
          { name: title, path: `/page/${slug}` },
        ]}
      />
      <div className="container mx-auto px-4 py-8 max-w-4xl">

        <h1 className="text-3xl font-bold mb-6">{title}</h1>
        
        <div 
          className="prose prose-lg dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        />
      </div>
    </Layout>
  );
};

export default Page;
