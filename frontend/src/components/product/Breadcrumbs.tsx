import { Link } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { Category } from '@/types/database';

interface BreadcrumbsProps {
  productName: string;
  categories?: Category[];
}

const Breadcrumbs = ({ productName, categories }: BreadcrumbsProps) => {
  const { t } = useLanguage();
  
  const primaryCategory = categories?.find(c => c.type === 'gender') 
    || categories?.find(c => c.type === 'product_type')
    || categories?.[0];
  
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground overflow-x-auto scrollbar-none py-3 px-1 bg-muted/40 -mx-4 px-4 rounded-lg">
      <Link 
        to="/" 
        aria-label={t('nav.home')}
        className="flex items-center gap-1 hover:text-primary transition-colors shrink-0"
      >
        <Home className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">{t('nav.home')}</span>
      </Link>
      
      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
      
      <Link 
        to="/shop" 
        className="hover:text-primary transition-colors shrink-0"
      >
        {t('nav.shop')}
      </Link>
      
      {primaryCategory && (
        <>
          <ChevronRight className="h-3.5 w-3.5 shrink-0" />
          <Link 
            to={`/category/${primaryCategory.slug}`}
            className="hover:text-primary transition-colors shrink-0"
          >
            {primaryCategory.name_en}
          </Link>
        </>
      )}
      
      <ChevronRight className="h-3.5 w-3.5 shrink-0" />
      <span className="text-foreground font-medium truncate max-w-[200px] sm:max-w-none">
        {productName}
      </span>
    </nav>
  );
};

export default Breadcrumbs;
