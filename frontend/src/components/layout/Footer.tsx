import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Youtube, Phone, Mail, MapPin, Send, MessageCircle, Music2, Heart } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useSiteInfo } from '@/hooks/useSettings';
import { useFooterSettings, useFooterLinks, useNewsletterSubscribe } from '@/hooks/useFooterSettings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
// sonner loads only when a message is shown (keeps it off every page's first load).
const toast = {
  error: (m: string) => void import('sonner').then(({ toast: t }) => t.error(m)),
  success: (m: string) => void import('sonner').then(({ toast: t }) => t.success(m)),
  info: (m: string) => void import('sonner').then(({ toast: t }) => t.info(m)),
};
import { getOptimizedImageUrl } from '@/lib/imageUtils';

const FALLBACK_LINKS: Record<string, { title: string; url: string }[]> = {
  'Quick Links': [
    { title: 'Shop', url: '/shop' },
    { title: 'About Us', url: '/about' },
    { title: 'Contact Us', url: '/contact' },
    { title: 'Track Order', url: '/track-order' },
  ],
  'Policies': [
    { title: 'Privacy Policy', url: '/privacy-policy' },
    { title: 'Terms & Conditions', url: '/terms-conditions' },
    { title: 'Shipping Policy', url: '/shipping-policy' },
    { title: 'Return Policy', url: '/return-policy' },
  ],
};

const Footer = () => {
  const { t } = useLanguage();
  const { data: siteInfo } = useSiteInfo();
  const { data: footerSettings } = useFooterSettings();
  const { data: footerLinks } = useFooterLinks();
  const newsletterSubscribe = useNewsletterSubscribe();
  const [email, setEmail] = useState('');

  const siteName = siteInfo?.name_en || 'Zabely.com';
  const footerLogoUrl = (siteInfo as any)?.footer_logo_url || (siteInfo as any)?.header_logo_url || (siteInfo as any)?.logo_url;
  const footerLogoHeight = (siteInfo as any)?.footer_logo_height || 32;
  const aboutText = footerSettings?.about_text_en || "Your trusted online shopping destination.";
  const copyrightText = footerSettings?.copyright_text_en;

  const paymentMethods = useMemo(() => {
    const raw = footerSettings?.payment_methods || 'bKash,Nagad,COD';
    return raw.split(',').map((m: string) => m.trim()).filter(Boolean);
  }, [footerSettings?.payment_methods]);

  const groupedLinks = useMemo(() => {
    if (!footerLinks || footerLinks.length === 0) return {};
    return footerLinks.reduce((acc, link) => {
      if (!acc[link.group_name_en]) acc[link.group_name_en] = [];
      acc[link.group_name_en].push(link);
      return acc;
    }, {} as Record<string, typeof footerLinks>);
  }, [footerLinks]);

  const hasDbLinks = Object.keys(groupedLinks).length > 0;
  const linkGroups = hasDbLinks
    ? Object.entries(groupedLinks)
    : Object.entries(FALLBACK_LINKS).map(([group, links]) => [
        group,
        links.map((l, i) => ({ id: `fallback-${i}`, title_en: l.title, url: l.url, group_name_en: group, sort_order: i, is_active: true })),
      ] as const);

  const hasSocialLinks = footerSettings?.facebook_url || footerSettings?.instagram_url || footerSettings?.youtube_url || footerSettings?.tiktok_url || footerSettings?.whatsapp_number;

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) { toast.error('Please enter a valid email'); return; }
    try {
      await newsletterSubscribe.mutateAsync(email);
      toast.success('Successfully subscribed!');
      setEmail('');
    } catch (err: any) {
      if (err.message === 'Already subscribed') toast.info('You are already subscribed');
      else toast.error('Subscription failed');
    }
  };

  const whatsappLink = footerSettings?.whatsapp_number
    ? `https://wa.me/${footerSettings.whatsapp_number}${footerSettings.whatsapp_message ? `?text=${encodeURIComponent(footerSettings.whatsapp_message)}` : ''}`
    : null;

  return (
    <footer className="pb-20 lg:pb-0">
      <div className="container flex gap-4 py-3"><Link to="/privacy/advertising" className="text-sm underline self-center">Advertising privacy & preferences · বাংলা</Link></div>
      {/* Newsletter Strip — min-heights reserve space so async subscribe form / settings hydration cannot shift layout (CLS) */}
      <div className="navy-gradient relative overflow-hidden min-h-[280px] sm:min-h-[200px]">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }} />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14 relative z-10">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-8 max-w-4xl mx-auto">
            <div className="text-center sm:text-left">
              <h3 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-3">
                <span className="h-11 w-11 rounded-xl bg-primary/20 flex items-center justify-center">
                  <Mail className="h-5 w-5 text-primary" />
                </span>
                Get the latest deals
              </h3>
              <p className="text-sm text-white/50 mt-2 ml-0 sm:ml-14">Subscribe for exclusive offers & updates</p>
            </div>
            <form className="flex w-full sm:w-auto gap-0" onSubmit={handleNewsletterSubmit}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="h-13 w-full sm:w-72 rounded-l-full rounded-r-none border border-white/10 bg-white/[0.07] backdrop-blur-sm text-white placeholder:text-white/35 focus:ring-primary focus:border-primary/50"
              />
              <Button
                type="submit"
                className="shrink-0 h-13 px-8 rounded-l-none rounded-r-full font-bold brand-gradient border-0 text-white hover:opacity-90 transition-opacity"
                disabled={newsletterSubscribe.isPending}
              >
                <Send className="h-4 w-4 mr-1.5" />
                Subscribe
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* Main Footer — min-heights reserve space for the 4-column link/contact grid so async footer_links / settings queries don't push the copyright bar down (CLS) */}
      <div className="relative" style={{ background: 'hsl(230 40% 10%)' }}>
        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] to-transparent pointer-events-none" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 relative z-10 min-h-[820px] sm:min-h-[520px] lg:min-h-[360px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-14">
            {/* Brand */}
            <div className="space-y-6">
              {footerLogoUrl ? (
                <Link to="/" className="inline-block">
                  <img src={getOptimizedImageUrl(footerLogoUrl, 240, 80)} alt={siteName} width={240} height={67} loading="lazy" decoding="async" style={{ height: `${footerLogoHeight}px` }} className="w-auto object-contain brightness-0 invert" />
                </Link>
              ) : (
                <Link to="/" className="inline-block">
                  <span className="text-2xl font-bold tracking-tight text-white">{siteName}</span>
                </Link>
              )}
              <p className="text-sm leading-relaxed text-white/45 max-w-xs">{aboutText}</p>

              {hasSocialLinks && (
                <div className="flex items-center gap-3 pt-2">
                  <SocialIcon href={footerSettings?.facebook_url} label="Facebook"><Facebook className="h-[18px] w-[18px]" /></SocialIcon>
                  <SocialIcon href={footerSettings?.instagram_url} label="Instagram"><Instagram className="h-[18px] w-[18px]" /></SocialIcon>
                  <SocialIcon href={footerSettings?.youtube_url} label="YouTube"><Youtube className="h-[18px] w-[18px]" /></SocialIcon>
                  <SocialIcon href={footerSettings?.tiktok_url} label="TikTok"><Music2 className="h-[18px] w-[18px]" /></SocialIcon>
                  <SocialIcon href={whatsappLink} label="WhatsApp"><MessageCircle className="h-[18px] w-[18px]" /></SocialIcon>
                </div>
              )}
            </div>

            {/* Dynamic / Fallback link groups */}
            {linkGroups.map(([groupName, links]) => (
              <div key={groupName as string} className="space-y-5">
                <div>
                  <h4 className="text-sm font-bold uppercase tracking-widest text-white/90">{groupName as string}</h4>
                  <div className="w-8 h-0.5 bg-primary rounded-full mt-2" />
                </div>
                <ul className="space-y-3">
                  {(links as any[]).map((link: any) => (
                    <li key={link.id}>
                      {link.url.startsWith('/') ? (
                        <Link to={link.url} className="text-sm text-white/45 hover:text-primary hover:pl-1 transition-all duration-200 inline-block">
                          {link.title_en}
                        </Link>
                      ) : (
                        <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-sm text-white/45 hover:text-primary hover:pl-1 transition-all duration-200 inline-block">
                          {link.title_en}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Contact */}
            <div className="space-y-5">
              <div>
                <h4 className="text-sm font-bold uppercase tracking-widest text-white/90">{t('footer.contact')}</h4>
                <div className="w-8 h-0.5 bg-primary rounded-full mt-2" />
              </div>
              <ul className="space-y-3">
                {(footerSettings?.contact_phone || siteInfo?.phone) && (
                  <li>
                    <a href={`tel:${footerSettings?.contact_phone || siteInfo?.phone}`}
                      className="flex items-center gap-3 text-sm text-white/45 hover:text-primary transition-all rounded-lg bg-white/[0.04] hover:bg-white/[0.07] p-3">
                      <span className="h-8 w-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
                        <Phone className="h-4 w-4 text-primary" />
                      </span>
                      <span>{footerSettings?.contact_phone || siteInfo?.phone}</span>
                    </a>
                  </li>
                )}
                {(footerSettings?.contact_email || siteInfo?.email) && (
                  <li>
                    <a href={`mailto:${footerSettings?.contact_email || siteInfo?.email}`}
                      className="flex items-center gap-3 text-sm text-white/45 hover:text-primary transition-all rounded-lg bg-white/[0.04] hover:bg-white/[0.07] p-3 min-w-0">
                      <span className="h-8 w-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
                        <Mail className="h-4 w-4 text-primary" />
                      </span>
                      <span className="break-all min-w-0">{footerSettings?.contact_email || siteInfo?.email}</span>
                    </a>
                  </li>
                )}
                {(footerSettings?.contact_address || siteInfo?.address) && (
                  <li>
                    <div className="flex items-start gap-3 text-sm text-white/45 rounded-lg bg-white/[0.04] p-3">
                      <span className="h-8 w-8 rounded-lg bg-primary/15 flex items-center justify-center shrink-0 mt-0.5">
                        <MapPin className="h-4 w-4 text-primary" />
                      </span>
                      <span className="leading-relaxed">{footerSettings?.contact_address || siteInfo?.address}</span>
                    </div>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/[0.08]">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <p className="text-sm text-white/30 flex items-center gap-1.5">
                {copyrightText || `© ${new Date().getFullYear()} ${siteName}. ${t('footer.rights')}.`}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                {paymentMethods.map((m: string) => (
                  <span key={m} className="px-3.5 py-1.5 rounded-full border border-white/10 bg-gradient-to-r from-white/[0.06] to-white/[0.02] text-xs font-semibold text-white/50 tracking-wide">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

const SocialIcon = ({ href, label, children }: { href: string | null | undefined; label: string; children: React.ReactNode }) => {
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="h-10 w-10 rounded-full border border-white/10 bg-white/[0.05] flex items-center justify-center text-white/50 hover:text-primary hover:border-primary/40 hover:bg-primary/10 hover:shadow-[0_0_16px_-4px_hsl(var(--primary)/0.4)] hover:scale-110 transition-all duration-300"
      aria-label={label}>
      {children}
    </a>
  );
};

export default Footer;
