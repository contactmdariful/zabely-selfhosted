import { useEffect } from 'react';
import { useSiteInfo } from '@/hooks/useSettings';

interface ExtendedSiteInfo {
  name_en: string;
  name_bn: string;
  phone: string;
  email: string;
  address: string;
  logo_url?: string;
  favicon_url?: string;
}

const DynamicFavicon = () => {
  const { data: siteInfo } = useSiteInfo();
  
  useEffect(() => {
    const extendedInfo = siteInfo as ExtendedSiteInfo | undefined;
    const faviconUrl = extendedInfo?.favicon_url || '/favicon.png';
    
    let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
    
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    
    link.href = faviconUrl;
  }, [siteInfo]);
  
  return null; // This component doesn't render anything
};

export default DynamicFavicon;
