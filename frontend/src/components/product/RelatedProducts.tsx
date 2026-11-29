import { useLanguage } from '@/contexts/LanguageContext';
import { useRelatedProducts } from '@/hooks/useRelatedProducts';
import ProductCard from './ProductCard';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRef } from 'react';
import { useProductRatings } from '@/hooks/useProductRatings';

interface RelatedProductsProps {
  productId: string;
  categoryIds: string[];
}

const RelatedProducts = ({ productId, categoryIds }: RelatedProductsProps) => {
  const { t } = useLanguage();
  const { data: products, isLoading } = useRelatedProducts(productId, categoryIds);
  const { getRating } = useProductRatings();
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 280;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
    }
  };
  
  if (isLoading) {
    return (
      <section className="py-8 border-t">
        <h2 className="text-xl font-semibold mb-4">{t('product.relatedProducts')}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-square rounded-lg" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      </section>
    );
  }
  
  if (!products || products.length === 0) {
    return null;
  }

  return (
    <section className="py-8 border-t">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">{t('product.relatedProducts')}</h2>
        
        {/* Desktop Navigation */}
        <div className="hidden md:flex gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => scroll('left')}
            aria-label="Previous related products"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={() => scroll('right')}
            aria-label="Next related products"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Mobile: Horizontal Scroll | Desktop: Grid/Scroll */}
      <div 
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto pb-4 scrollbar-thin snap-x snap-mandatory md:grid md:grid-cols-4 md:overflow-x-hidden"
      >
        {products.map((product) => (
          <div key={product.id} className="flex-shrink-0 w-[45%] md:w-auto snap-start">
            <ProductCard product={product} ratingData={getRating(product.id)} />
          </div>
        ))}
      </div>
    </section>
  );
};

export default RelatedProducts;
