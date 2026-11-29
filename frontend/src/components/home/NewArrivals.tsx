import { Link } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { useProducts } from '@/hooks/useProducts';
import ProductGrid from '@/components/product/ProductGrid';
import { ArrowRight } from 'lucide-react';

const NewArrivals = () => {
  const { t } = useLanguage();
  const { data: products, isLoading } = useProducts({ limit: 4 });

  return (
    <section className="section-container">
      <div className="flex items-end justify-between mb-4 sm:mb-8">
        <div>
          <h2 className="text-lg sm:text-xl lg:text-2xl font-bold text-foreground">
            {t('home.newArrivals')}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">Fresh additions to our collection</p>
        </div>
        <Link to="/shop" className="text-sm font-semibold text-primary hover:text-primary/80 flex items-center gap-1 transition-colors">
          {t('common.viewAll')}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <ProductGrid products={products} isLoading={isLoading} skeletonCount={4} />
    </section>
  );
};

export default NewArrivals;
