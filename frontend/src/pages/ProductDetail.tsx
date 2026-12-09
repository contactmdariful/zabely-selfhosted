import { useState, useMemo, useEffect, Suspense } from 'react';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { useParams, useNavigate } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { useProduct } from '@/hooks/useProducts';
import { useFooterSettings } from '@/hooks/useFooterSettings';
import { useActiveColors } from '@/hooks/useColors';
import { useProductRating } from '@/hooks/useProductRating';
import { Skeleton } from '@/components/ui/skeleton';
import { Minus, Plus, ShoppingCart, Phone, Loader2 } from 'lucide-react';
import StarRating from '@/components/product/StarRating';
import ProductGallery from '@/components/product/ProductGallery';
import Breadcrumbs from '@/components/product/Breadcrumbs';
import MobileCTA from '@/components/product/MobileCTA';
import { FaqSection, HighlightsSection, OfferBlock, SpecsSection, TrustRow, splitProductName } from '@/components/product/PurchasePanel';
import { useFreeDelivery } from '@/hooks/useSettings';
import { trackOrderButton } from '@/lib/clarityEvents';
import SEOHead from '@/components/common/SEOHead';
import BreadcrumbSchema, { BreadcrumbItem } from '@/components/common/BreadcrumbSchema';
import { getPublicOrigin } from '@/lib/utils';
import LazyMount from '@/components/common/LazyMount';
import { productOffers } from '@/lib/productOffers';

import { toast } from 'sonner';
import { trackMetaEvent } from '@/lib/metaPixel';
import DOMPurify from 'dompurify';
import { getOptimizedImageUrl } from '@/lib/imageUtils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const ProductTabs = lazyWithRetry(() => import('@/components/product/ProductTabs'));
const ShareButtons = lazyWithRetry(() => import('@/components/product/ShareButtons'));
const RelatedProducts = lazyWithRetry(() => import('@/components/product/RelatedProducts'));
const ProductReviews = lazyWithRetry(() => import('@/components/product/ProductReviews'));

const ProductDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { addItem, setCheckoutOpen, items: cartItems, singleQuantityMode } = useCart();
  const { data: product, isLoading } = useProduct(slug || '');
  const variants = product?.variants ?? [];
  const { data: globalColors = [] } = useActiveColors();
  const { data: ratingData } = useProductRating(product?.id || '');
  const specifications = useMemo(() => [...(product?.specifications ?? [])].sort((a, b) => a.sort_order - b.sort_order), [product?.specifications]);
  const { data: footerSettings } = useFooterSettings();

  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [duplicatePrompt, setDuplicatePrompt] = useState<{ existingQty: number; mode: 'cart' | 'buy' } | null>(null);

  const name = product?.name_en || '';
  const titleParts = splitProductName(name);
  const description = product?.description_en || '';
  const productImages = product?.images || [];
  const productCategories = product?.categories || [];
  const categoryIds = productCategories.map(c => c.id);
  
  const freeDelivery = useFreeDelivery(product?.free_shipping);
  const offers = productOffers(product?.price ?? 0, product?.compare_price, freeDelivery, product?.offer_ends_at);
  const hasDiscount = offers.savings > 0;
  const discountPercent = offers.discountPercent;

  const hasVariants = variants.length > 0;

  const availableColors = useMemo(() => {
    if (hasVariants) {
      const colorNames = [...new Set(variants.flatMap(v => v.color ? [v.color.name] : []))];
      return globalColors.filter(c => colorNames.includes(c.name));
    }
    return [];
  }, [hasVariants, variants, globalColors]);

  // Get variant image for a color
  const getVariantImage = (colorName: string): string | null => {
    const variant = variants.find(v => v.color?.name === colorName && v.image_url);
    return variant?.image_url || null;
  };

  const selectedVariantImage = selectedColor ? getVariantImage(selectedColor) : null;

  const hasColors = availableColors.length > 0;

  const getColorStock = (colorName: string): number => {
    if (hasVariants) {
      return variants.filter(v => v.color?.name === colorName).reduce((sum, v) => sum + v.stock, 0);
    }
    return 0;
  };

  const MAX_ORDER_QTY = 10;

  const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);

  const selectedStock = selectedColor 
    ? getColorStock(selectedColor) 
    : totalStock;

  const selectedColorData = selectedColor 
    ? globalColors.find(c => c.name === selectedColor) : null;

  useEffect(() => {
    if (product) {
      trackMetaEvent('ViewContent', {
        content_ids: [product.id],
        content_name: product.name_en,
        content_type: 'product',
        value: product.price,
        currency: 'BDT',
        content_category: productCategories.length > 0 ? productCategories[0].name_en : undefined,
      });
    }
  }, [product?.id]);

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-8">
          <Skeleton className="h-4 w-48 mb-6" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Skeleton className="aspect-square rounded-2xl" />
            <div className="space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-6 w-1/4" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!product) {
    return (
      <Layout>
        <div className="container mx-auto px-4 py-16 text-center">
          <h1 className="text-2xl font-bold mb-4">Product not found</h1>
          <Button onClick={() => navigate('/shop')}>Back to Shop</Button>
        </div>
      </Layout>
    );
  }

  const canBuy = totalStock > 0 && (!hasColors || !!selectedColor);

  const findExistingInCart = () => {
    if (!product) return null;
    return cartItems.find(
      (i) => i.productId === product.id && (i.color || undefined) === (selectedColor || undefined)
    ) || null;
  };

  const performAdd = () => {
    if (!product) return;
    addItem({
      productId: product.id, productName: product.name_en, price: product.price,
      color: selectedColor || undefined, colorHex: selectedColorData?.hex_code,
      quantity, imageUrl: productImages[0]?.image_url,
    });
  };

  const lockClick = () => {
    setIsAdding(true);
    // Adding to cart is a purely local state update — it is already done by the
    // time this runs. The lock only exists to swallow a double tap, so it is
    // short enough to feel instant instead of showing a fake 800ms spinner.
    setTimeout(() => setIsAdding(false), 250);
  };

  const handleBuyNow = () => {
    if (isAdding) return;
    if (hasColors && !selectedColor) { toast.error('Please select a color'); return; }
    const existing = findExistingInCart();
    // Already in the cart and no larger quantity chosen: straight to the order form (a tap on the offer,
    // price or order bar must always open it, even the second time).
    if (existing && quantity <= existing.quantity) {
      setCheckoutOpen(true);
      return;
    }
    if (existing && !singleQuantityMode) {
      setDuplicatePrompt({ existingQty: existing.quantity, mode: 'buy' });
      return;
    }
    if (existing && singleQuantityMode) {
      toast.info('Only 1 quantity allowed per order');
      setCheckoutOpen(true);
      return;
    }
    lockClick();
    performAdd();
    setCheckoutOpen(true);
  };

  const handleAddToCart = () => {
    if (isAdding) return;
    if (hasColors && !selectedColor) { toast.error('Please select a color'); return; }
    const existing = findExistingInCart();
    if (existing && !singleQuantityMode) {
      setDuplicatePrompt({ existingQty: existing.quantity, mode: 'cart' });
      return;
    }
    if (existing && singleQuantityMode) {
      toast.info('Only 1 quantity allowed per order');
      return;
    }
    lockClick();
    performAdd();
    toast.success('Added to cart!');
  };

  const productUrl = typeof window !== 'undefined' ? window.location.href : '';

  const primaryCategory = productCategories.find(c => c.type === 'gender')
    || productCategories.find(c => c.type === 'product_type')
    || productCategories[0];

  const breadcrumbItems: BreadcrumbItem[] = product ? [
    { name: 'Home', path: '/' },
    { name: 'Shop', path: '/shop' },
    ...(primaryCategory ? [{ name: primaryCategory.name_en, path: `/category/${primaryCategory.slug}` }] : []),
    { name: product.name_en, path: `/product/${product.slug}` },
  ] : [];

  const productJsonLd = product ? {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name_en,
    description: (product.description_html || product.description_en || product.name_en).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500),
    ...(productImages[0] && { image: productImages.map(i => i.image_url) }),
    ...(product.sku && { sku: product.sku }),
    brand: product.brand?.slug
      ? {
          '@type': 'Brand',
          '@id': `${getPublicOrigin()}/brand/${product.brand.slug}#brand`,
          name: product.brand.name,
          url: `${getPublicOrigin()}/brand/${product.brand.slug}`,
        }
      : { '@type': 'Brand', name: product.brand?.name || 'Zabely' },
    url: `${getPublicOrigin()}/product/${product.slug}`,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: 'BDT',
      itemCondition: 'https://schema.org/NewCondition',
      availability: totalStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: `${getPublicOrigin()}/product/${product.slug}`,
    },
    ...(ratingData && ratingData.reviewCount > 0 && {
      aggregateRating: { '@type': 'AggregateRating', ratingValue: ratingData.averageRating, reviewCount: ratingData.reviewCount },
    }),
  } : undefined;

  return (
    <Layout hideMobileNav>
      {product && (
        <>
          <SEOHead
            title={product.name_en}
            description={(product.description_html || product.description_en || product.name_en).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}
            canonicalPath={`/product/${product.slug}`}
            ogImage={productImages[0]?.image_url}
            ogType="product"
            jsonLd={productJsonLd}
          />
          <BreadcrumbSchema items={breadcrumbItems} />
        </>
      )}


      {/* Phones: no breadcrumb, so the photo, price and order bar fit the first screen. */}
      <div className="hidden bg-card border-b border-border md:block">
        <div className="container mx-auto px-4 py-3">
          <Breadcrumbs productName={name} categories={productCategories} />
        </div>
      </div>

      <div className="container mx-auto px-3 pt-2 pb-24 md:px-4 md:py-10">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-14">
          <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <ProductGallery
            images={productImages}
            videoUrl={product.video_url}
            productName={name}
            discountPercent={discountPercent}
            freeShipping={offers.freeShipping}
            limitedOffer={offers.limitedOffer}
            selectedVariantImage={selectedVariantImage}
            onOfferClick={handleBuyNow}
          />
          </div>

          <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1 lg:space-y-6">
            {/* One name: Bangla title, the English part as a small subtitle (desktop) */}
            <div>
              <h1 className="font-bangla text-lg font-bold leading-snug tracking-normal text-foreground line-clamp-2 break-words md:text-3xl md:line-clamp-none">{titleParts.main}</h1>
              {titleParts.sub && <p className="mt-1 hidden text-sm text-muted-foreground md:block md:text-base">{titleParts.sub}</p>}
              <div className={`mt-2 flex-wrap items-center gap-2 ${totalStock > 0 ? 'hidden md:flex' : 'flex'}`}>
                {ratingData && ratingData.reviewCount > 0 ? (
                  <a href="#reviews" className="flex items-center gap-1.5">
                    <StarRating rating={ratingData.averageRating} size="sm" />
                    <span className="text-sm text-muted-foreground">({ratingData.reviewCount})</span>
                  </a>
                ) : null}
                {totalStock > 0 ? (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-bangla text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">স্টকে আছে</span>
                ) : (
                  <span className="rounded-full bg-destructive/10 px-2.5 py-1 font-bangla text-xs font-semibold text-destructive">স্টকে নেই</span>
                )}
              </div>
            </div>

            <OfferBlock price={product.price} comparePrice={product.compare_price} discountPercent={offers.discountPercent}
              savings={offers.savings} offerEndsAt={offers.limitedOffer ? product.offer_ends_at : null}
              onOrder={canBuy ? handleBuyNow : undefined} />

            <TrustRow />

            {product.short_description && (
              <p className="font-bangla whitespace-pre-line text-base leading-[1.8] text-foreground md:text-[17px]">
                {product.short_description}
              </p>
            )}

            <div className="space-y-6">
            {/* Color Selection */}
            {hasColors && (
              <div className="space-y-3">
                <h2 className="font-semibold text-foreground text-sm">Select Color</h2>
                <div className="flex flex-wrap gap-3">
                  {availableColors.map((color) => {
                    const stock = getColorStock(color.name);
                    const isAvailable = stock > 0;
                    const isSelected = selectedColor === color.name;
                    const variantImg = getVariantImage(color.name);

                    return (
                      <button
                        key={color.id}
                        disabled={!isAvailable}
                        onClick={() => { setSelectedColor(color.name); setQuantity(1); }}
                        className={`relative flex flex-col items-center gap-1.5 transition-all duration-300 ${
                          !isAvailable ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:scale-105'
                        }`}
                      >
                        <div className={`w-16 h-16 md:w-20 md:h-20 rounded-xl overflow-hidden border-2 transition-all duration-300 ${
                          isSelected
                            ? 'border-primary ring-2 ring-primary/40 scale-110 shadow-lg'
                            : 'border-border hover:border-primary/40 hover:shadow-md'
                        }`}>
                          {variantImg ? (
                            <img
                              src={getOptimizedImageUrl(variantImg, 160)}
                              alt={color.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              decoding="async"
                              width={80}
                              height={80}
                            />
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center"
                              style={{ backgroundColor: color.hex_code }}
                            />
                          )}
                        </div>
                        <span className={`text-xs transition-all duration-300 ${isSelected ? 'text-primary font-bold' : 'text-muted-foreground font-medium'}`}>
                          {color.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity */}
            {canBuy && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-foreground text-sm">{t('product.quantity')}</h2>
                </div>
                <div className="flex items-center gap-1">
                  <Button aria-label="Decrease quantity" variant="outline" size="icon" className="h-11 w-11 rounded-xl" onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={quantity <= 1}>
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="text-lg font-bold w-14 text-center text-foreground">{quantity}</span>
                  <Button aria-label="Increase quantity" variant="outline" size="icon" className="h-11 w-11 rounded-xl" onClick={() => setQuantity(Math.min(selectedStock, quantity + 1))} disabled={quantity >= selectedStock}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {/* One clear action; the cart is secondary */}
            <div className="hidden md:grid grid-cols-[1fr_auto] gap-3">
              <Button
                size="lg"
                className="h-14 rounded-lg font-bangla text-lg font-bold"
                disabled={!canBuy || isAdding}
                data-order-source="inline"
                onClick={() => { trackOrderButton('inline'); handleBuyNow(); }}
              >
                {isAdding ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                এখনই অর্ডার করুন
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-14 rounded-lg font-bangla text-sm font-semibold"
                disabled={!canBuy || isAdding}
                onClick={handleAddToCart}
              >
                <ShoppingCart className="mr-2 h-4 w-4" />
                কার্টে রাখুন
              </Button>
              {footerSettings?.contact_phone && (
                <p className="col-span-2 flex items-center justify-center gap-1.5 font-bangla text-sm text-muted-foreground">
                  <Phone className="h-3.5 w-3.5 shrink-0" /> প্রশ্ন থাকলে কল করুন:
                  <a href={`tel:${footerSettings.contact_phone.replace(/[^0-9+]/g, '')}`} className="text-foreground underline underline-offset-4">{footerSettings.contact_phone}</a>
                </p>
              )}
            </div>

            {/* Share & WhatsApp */}
            <div className="flex items-center gap-3 flex-wrap">
              <Suspense fallback={<Skeleton className="h-10 w-32" />}>
                <ShareButtons productName={name} productUrl={productUrl} />
              </Suspense>
            </div>
            </div>
          </div>
        </div>

        {/* Below the first screen: benefits, size, reviews, questions, then the full description. */}
        <div className="mt-8 space-y-8 md:mt-14 md:space-y-12">
          <HighlightsSection highlights={product.highlights} />
          <SpecsSection specifications={specifications} />

          <LazyMount minHeight={0} rootMargin="600px">
            <Suspense fallback={null}>
              <ProductReviews productId={product.id} />
            </Suspense>
          </LazyMount>

          <FaqSection freeShipping={offers.freeShipping} faqs={product.faqs} />

          <Suspense fallback={<Skeleton className="h-48 w-full" />}>
            <ProductTabs description={description} descriptionHtml={product.description_html} sku={product.sku} specifications={[]} />
          </Suspense>
        </div>

        {primaryCategory && (
          <LazyMount minHeight={280} rootMargin="600px">
            <Suspense fallback={<Skeleton className="h-48 w-full mt-6" />}>
              <RelatedProducts productId={product.id} categoryIds={[primaryCategory.id]} />
            </Suspense>
          </LazyMount>
        )}
      </div>

      <MobileCTA
        price={product.price}
        comparePrice={product.compare_price}
        savings={offers.savings}
        freeShipping={offers.freeShipping}
        onBuyNow={handleBuyNow}
        onAddToCart={handleAddToCart}
        disabled={!canBuy}
        isAdding={isAdding}
      />

      <AlertDialog open={!!duplicatePrompt} onOpenChange={(o) => !o && setDuplicatePrompt(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>এই পণ্যটি আগেই যোগ করেছেন</AlertDialogTitle>
            <AlertDialogDescription>
              আপনার কার্টে এই পণ্যটি <strong>{duplicatePrompt?.existingQty?.toLocaleString('bn-BD')}টি</strong> আছে। এই সংখ্যাই অর্ডার করবেন, নাকি আরও যোগ করবেন?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel className="mt-0">ফিরে যান</AlertDialogCancel>
            <Button
              variant="outline"
              onClick={() => {
                setDuplicatePrompt(null);
                setCheckoutOpen(true);
              }}
            >
              অর্ডার করতে এগিয়ে যান
            </Button>
            <AlertDialogAction
              onClick={() => {
                const mode = duplicatePrompt?.mode;
                setDuplicatePrompt(null);
                lockClick();
                performAdd();
                if (mode === 'buy') setCheckoutOpen(true);
                else toast.success('পণ্যের সংখ্যা বাড়ানো হয়েছে');
              }}
            >
              আরও যোগ করুন
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default ProductDetail;
