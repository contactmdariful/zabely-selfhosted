import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getOptimizedImageUrl, getImageSrcSet } from '@/lib/imageUtils';

import { useCategoryTree } from '@/hooks/useCategoryTree';
import { useBanners } from '@/hooks/useSettings';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  type CarouselApi,
} from '@/components/ui/carousel';

import Autoplay from 'embla-carousel-autoplay';
import { useRef, useState, useCallback, useEffect } from 'react';
import { ArrowRight, ShoppingBag, ChevronLeft, ChevronRight } from 'lucide-react';
import { useCarouselAutoplay } from '@/hooks/useCarouselAutoplay';

import homeApplianceImg from '@/assets/categories/home-appliance.webp';
import kitchenImg from '@/assets/categories/kitchen.webp';
import livingRoomImg from '@/assets/categories/living-room.webp';
import washroomImg from '@/assets/categories/washroom.webp';
import fashionLifestyleImg from '@/assets/categories/fashion-lifestyle.webp';
import mensFashionImg from '@/assets/categories/mens-fashion.webp';
import womensFashionImg from '@/assets/categories/womens-fashion.webp';
import bagImg from '@/assets/categories/bag.webp';
import healthBeautyImg from '@/assets/categories/health-beauty.webp';
import mensHealthImg from '@/assets/categories/mens-health.webp';
import womensHealthImg from '@/assets/categories/womens-health.webp';
import cleaningSuppliesImg from '@/assets/categories/cleaning-supplies.webp';
import toysKidsBabyImg from '@/assets/categories/toys-kids-baby.webp';
import accessoriesImg from '@/assets/categories/accessories.webp';

const categoryImageMap: Record<string, string> = {
  'home-appliance': homeApplianceImg,
  'kitchen': kitchenImg,
  'living-room': livingRoomImg,
  'washroom': washroomImg,
  'fashion-lifestyle': fashionLifestyleImg,
  'mens-fashion': mensFashionImg,
  'womens-fashion': womensFashionImg,
  'bag': bagImg,
  'health-beauty': healthBeautyImg,
  'mens-health': mensHealthImg,
  'womens-health': womensHealthImg,
  'cleaning-supplies': cleaningSuppliesImg,
  'toys-kids-baby': toysKidsBabyImg,
  'accessories': accessoriesImg,
};

const HeroBanner = () => {
  const { data: categories } = useCategoryTree();
  const { data: banners } = useBanners();
  const plugin = useRef(Autoplay({ delay: 5000, stopOnInteraction: true, playOnInit: false }));
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);
  useCarouselAutoplay(api, plugin.current);

  useEffect(() => {
    if (!api) return;
    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());
    const onSelect = () => setCurrent(api.selectedScrollSnap());
    api.on('select', onSelect);
    return () => { api.off('select', onSelect); };
  }, [api]);

  const scrollPrev = useCallback(() => api?.scrollPrev(), [api]);
  const scrollNext = useCallback(() => api?.scrollNext(), [api]);
  const scrollTo = useCallback((index: number) => api?.scrollTo(index), [api]);

  // Build slides: banners first, fallback to categories.
  // If neither has resolved yet, render a single empty slide so hero paints
  // immediately with reserved height (no skeleton, no CLS).
  const slides = (() => {
    if (banners && banners.length > 0) {
      return banners.map(b => ({
        id: b.id,
        title: b.title_en,
        subtitle: b.subtitle_en,
        imageUrl: b.image_url,
        linkUrl: b.link_url,
      }));
    }
    if (categories && categories.length > 0) {
      return categories.map(cat => ({
        id: cat.id,
        title: cat.name_en,
        subtitle: `Explore our ${cat.name_en} collection`,
        imageUrl: cat.image_url || categoryImageMap[cat.slug] || '',
        linkUrl: `/category/${cat.slug}`,
      }));
    }
    return [];
  })();

  // Preload the LCP image (first slide) with a responsive srcset so the
  // browser can begin fetching it before hydration finishes.
  const firstImage = slides[0]?.imageUrl;
  useEffect(() => {
    if (!firstImage) return;
    const srcset = getImageSrcSet(firstImage, [480, 768, 1200, 1600], 80);
    const href = getOptimizedImageUrl(firstImage, 1200, 80);
    if (!href) return;
    if (document.querySelector('link[data-hero-preload]')) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = href;
    if (srcset) {
      link.setAttribute('imagesrcset', srcset);
      link.setAttribute('imagesizes', '100vw');
    }
    link.setAttribute('fetchpriority', 'high');
    link.setAttribute('data-hero-preload', 'true');
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [firstImage]);


  const renderSlide = (
    title: string | null | undefined,
    subtitle: string | null | undefined,
    imageUrl: string | null | undefined,
    linkUrl: string | null | undefined,
    isFirst: boolean = false
  ) => (
    <div className="relative w-full h-[35vh] sm:h-[45vh] lg:h-[55vh] min-h-[240px] max-h-[640px] overflow-hidden">
      {imageUrl ? (
        <img
          src={isFirst ? getOptimizedImageUrl(imageUrl, 1200, 80) : getOptimizedImageUrl(imageUrl, 1200, 75)}
          srcSet={getImageSrcSet(imageUrl, [480, 768, 1200, 1600], isFirst ? 80 : 75) || undefined}
          sizes="100vw"
          alt={title || 'Banner'}
          className="w-full h-full object-cover transition-transform duration-[2s] ease-out group-hover:scale-[1.03]"
          loading={isFirst ? 'eager' : 'lazy'}
          fetchPriority={isFirst ? 'high' : undefined}
          decoding="async"
          width={1440}
          height={640}
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-secondary via-secondary/80 to-primary/20" />
      )}


      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-transparent" />

      <div className="absolute inset-0 flex items-end pb-12 sm:pb-16 lg:items-center lg:pb-0">
        <div className="px-6 sm:px-10 lg:px-16 max-w-2xl space-y-4 w-full text-center lg:text-left">
          {title && (
            <h2 className="text-xl sm:text-2xl lg:text-5xl xl:text-[3.5rem] font-bold text-white leading-[1.1] tracking-tight animate-fade-in">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm sm:text-base text-white/75 leading-relaxed max-w-md mx-auto lg:mx-0 animate-fade-in" style={{ animationDelay: '0.15s' }}>
              {subtitle}
            </p>
          )}
          <div className="flex items-center gap-2 sm:gap-3 justify-center lg:justify-start pt-1 animate-fade-in" style={{ animationDelay: '0.3s' }}>
            <Button asChild size="default" className="h-9 sm:h-11 px-5 sm:px-7 text-xs sm:text-sm font-bold rounded-full shadow-xl hover:shadow-2xl transition-all">
              <Link to={linkUrl || '/shop'}>
                <ShoppingBag className="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Shop Now
              </Link>
            </Button>
            <Button asChild variant="ghost" size="default" className="h-9 sm:h-11 px-5 sm:px-7 text-xs sm:text-sm font-bold rounded-full text-white border border-white/25 hover:bg-white/10 hover:border-white/40 transition-all">
              <Link to="/shop">
                Browse All
                <ArrowRight className="ml-1.5 sm:ml-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  if (slides.length === 0) {
    return <div>{renderSlide(null, null, null, null, true)}</div>;
  }

  if (slides.length === 1) {
    const s = slides[0];
    return <div className="group">{renderSlide(s.title, s.subtitle, s.imageUrl, s.linkUrl, true)}</div>;
  }

  return (
    <div className="relative group/hero">
      <Carousel plugins={[plugin.current]} className="w-full" opts={{ loop: true }} setApi={setApi}>
        <CarouselContent>
          {slides.map((s, index) => (
            <CarouselItem key={s.id} className="group">
              {renderSlide(s.title, s.subtitle, s.imageUrl, s.linkUrl, index === 0)}
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      <button
        onClick={scrollPrev}
        className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/30 backdrop-blur-sm text-white flex items-center justify-center opacity-0 group-hover/hero:opacity-100 transition-opacity hover:bg-black/50"
        aria-label="Previous"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        onClick={scrollNext}
        className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-black/30 backdrop-blur-sm text-white flex items-center justify-center opacity-0 group-hover/hero:opacity-100 transition-opacity hover:bg-black/50"
        aria-label="Next"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      {count > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
          {Array.from({ length: count }).map((_, i) => (
            <button
              key={i}
              onClick={() => scrollTo(i)}
              className={`h-2 py-2 px-2 -mx-2 -my-2 box-content bg-clip-content rounded-full transition-all duration-300 ${
                i === current
                  ? 'w-7 bg-primary'
                  : 'w-2 bg-white/50 hover:bg-white/70'
              }`}
              aria-label={`Go to slide ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default HeroBanner;
