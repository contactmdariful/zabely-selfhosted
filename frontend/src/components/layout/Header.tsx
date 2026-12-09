import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Search, Menu, MapPin, User, X, ChevronRight, ChevronDown, Home, Flame, ShoppingBag, LayoutGrid, Compass, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSiteInfo } from '@/hooks/useSettings';
import { useHeaderMenu } from '@/hooks/useMenus';
import { useAnnouncementBar } from '@/hooks/useAnnouncementBar';
import { useCategoryTree } from '@/hooks/useCategoryTree';
import CartPopover from './CartPopover';
import { cn } from '@/lib/utils';
import logoFallback from '@/assets/logo.png';
import { getOptimizedImageUrl } from '@/lib/imageUtils';

const Header = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [expandedMobileCategory, setExpandedMobileCategory] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'categories' | 'menu'>('categories');
  const { t } = useLanguage();
  const { user, isAdmin, isStaff } = useAuth();
  const { data: siteInfo, isLoading: siteInfoLoading } = useSiteInfo();
  const { data: menuData } = useHeaderMenu();
  const { data: announcementConfig, isLoading: announcementLoading } = useAnnouncementBar();
  const { data: categoryTree } = useCategoryTree();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/shop?search=${encodeURIComponent(searchQuery)}`);
      setSearchQuery('');
      setMobileMenuOpen(false);
      setSearchOpen(false);
    }
  };

  const siteName = siteInfo?.name_en || 'Zabely.com';
  const logoUrl = siteInfo?.header_logo_url || siteInfo?.logo_url || logoFallback;
  const menuItems = menuData?.items || [];
  const hasCustomMenu = menuItems.length > 0;

  const defaultMenuItems = [
    { id: '1', title_en: 'Home', url: '/', icon: 'home' },
    { id: '2', title_en: 'Hot Deals', url: '/shop?featured=true', icon: 'flame' },
    { id: '3', title_en: 'Shop', url: '/shop' },
    { id: '4', title_en: 'About', url: '/about' },
    { id: '5', title_en: 'Contact', url: '/contact' },
  ];

  const navItems = hasCustomMenu ? menuItems : defaultMenuItems;

  const isNavActive = (url: string) => {
    if (url === '/') return location.pathname === '/';
    const [urlPath, urlSearch] = url.split('?');
    if (location.pathname !== urlPath && !location.pathname.startsWith(urlPath + '/')) return false;
    if (urlSearch) {
      const urlParams = new URLSearchParams(urlSearch);
      const currentParams = new URLSearchParams(location.search);
      for (const [key, value] of urlParams.entries()) {
        if (currentParams.get(key) !== value) return false;
      }
      return true;
    }
    return !location.search;
  };

  const getNavIcon = (item: any) => {
    const iconKey = item.icon || '';
    if (iconKey === 'home' || item.title_en === 'Home') return <Home className="h-4 w-4" />;
    if (iconKey === 'flame' || item.title_en === 'Hot Deals') return <Flame className="h-4 w-4" />;
    if (item.title_en === 'Track Order') return <MapPin className="h-4 w-4" />;
    return null;
  };

  return (
    <header className="sticky top-0 z-50 w-full">
      {/* ═══ Announcement — thin strip ═══ */}
      {!announcementLoading && announcementConfig?.is_active && announcementConfig?.text ? (
        <div className="bg-secondary text-secondary-foreground text-xs overflow-hidden">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-8">
            <div className="flex-1 overflow-hidden">
              <div className="whitespace-nowrap" style={{ animation: `scroll-left ${announcementConfig.scroll_speed ?? 8}s linear infinite` }}>
                <span className="inline-flex items-center gap-2">
                  <span>🚚</span>
                  <span className="font-medium tracking-wide text-white/80">{announcementConfig.text}</span>
                </span>
              </div>
            </div>
            <Link to="/track-order" className="hidden sm:flex items-center gap-1 text-xs text-white/60 hover:text-primary transition-colors ml-4 shrink-0">
              <MapPin className="h-3 w-3" />
              Track Order
            </Link>
          </div>
        </div>
      ) : null}

      {/* ═══ Main bar — single glassmorphism row ═══ */}
      <div className="glass-surface shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-11 sm:h-16 gap-1.5 sm:gap-4">
            {/* Mobile hamburger */}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              className="lg:hidden shrink-0 -ml-2 h-8 w-8"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-[18px] w-[18px]" /> : <Menu className="h-[18px] w-[18px]" />}
            </Button>

            {/* Logo */}
            <Link to="/" className="shrink-0">
              <img
                src={getOptimizedImageUrl(logoUrl, 180, 80)}
                srcSet={`${getOptimizedImageUrl(logoUrl, 180, 80)} 1x, ${getOptimizedImageUrl(logoUrl, 360, 80)} 2x`}
                alt={siteName}
                width={180}
                height={50}
                decoding="async"
                style={{ height: `${siteInfo?.header_logo_height || 36}px` }}
                className="w-auto max-w-[100px] lg:max-w-[180px] object-contain max-h-7 sm:max-h-none"
              />
            </Link>

            {/* Desktop nav — center */}
            <nav className="hidden lg:flex items-center gap-1 mx-auto">
              {/* Categories dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setCategoryDropdownOpen(true)}
                onMouseLeave={() => setCategoryDropdownOpen(false)}
              >
                <button className={cn(
                  "flex items-center gap-1.5 px-4 h-10 text-sm font-medium rounded-full transition-all",
                  categoryDropdownOpen
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-muted"
                )}>
                  <LayoutGrid className="h-4 w-4" />
                  Categories
                  <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", categoryDropdownOpen && "rotate-180")} />
                </button>

                {/* Mega dropdown */}
                {categoryDropdownOpen && (
                  <div className="absolute left-0 top-full pt-2 z-50">
                    <div className="w-[320px] bg-card border border-border/60 rounded-2xl shadow-2xl py-2 animate-in fade-in slide-in-from-top-2 duration-150">
                      {categoryTree?.map((cat) => (
                        <div key={cat.id} className="relative group/cat">
                          <Link
                            to={`/category/${cat.slug}`}
                            className="flex items-center justify-between px-4 py-2.5 text-sm text-foreground hover:bg-primary/5 hover:text-primary transition-colors rounded-lg mx-1"
                            onClick={() => setCategoryDropdownOpen(false)}
                          >
                            <div className="flex items-center gap-3">
                              {cat.image_url ? (
                                <img src={getOptimizedImageUrl(cat.image_url, 64)} alt={cat.name_en} className="h-8 w-8 rounded-xl object-cover border border-border/50" loading="lazy" decoding="async" width={32} height={32} />
                              ) : (
                                <span className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">{cat.name_en.charAt(0)}</span>
                              )}
                              <span className="font-medium">{cat.name_en}</span>
                            </div>
                            {cat.children.length > 0 && <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                          </Link>
                          {cat.children.length > 0 && (
                            <div className="hidden group-hover/cat:block absolute left-full top-0 min-w-[220px] bg-card border border-border rounded-2xl shadow-xl py-2 ml-1">
                              {cat.children.map((child) => (
                                <Link
                                  key={child.id}
                                  to={`/category/${child.slug}`}
                                  className="block px-4 py-2.5 text-sm text-foreground hover:bg-primary/5 hover:text-primary transition-colors rounded-lg mx-1"
                                  onClick={() => setCategoryDropdownOpen(false)}
                                >
                                  {child.name_en}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      <div className="border-t border-border mt-1 pt-1 mx-1">
                        <Link
                          to="/shop"
                          className="block px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/5 transition-colors rounded-lg"
                          onClick={() => setCategoryDropdownOpen(false)}
                        >
                          View All Products →
                        </Link>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Nav links */}
              {navItems.map((item) => {
                const active = isNavActive(item.url);
                const icon = getNavIcon(item);
                return (
                  <Link
                    key={item.id}
                    to={item.url}
                    className={cn(
                      "flex items-center gap-1.5 px-4 h-10 text-sm font-medium rounded-full transition-all relative",
                      active
                        ? "text-primary bg-primary/8"
                        : "text-foreground/70 hover:text-foreground hover:bg-muted"
                    )}
                  >
                    {icon}
                    {item.title_en}
                  </Link>
                );
              })}
            </nav>

            {/* Actions — right side */}
            <div className="flex items-center gap-1.5 ml-auto lg:ml-0 shrink-0">
              {/* Desktop search — icon trigger */}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 sm:h-10 sm:w-10 rounded-full"
                aria-label="Search"
                onClick={() => setSearchOpen(!searchOpen)}
              >
                <Search className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              </Button>

              {/* Phone (desktop) */}
              {siteInfo?.phone && (
                <a href={`tel:${siteInfo.phone}`} className="hidden xl:flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors px-2">
                  <Phone className="h-4 w-4" />
                  <span className="font-medium">{siteInfo.phone}</span>
                </a>
              )}

              {/* Account */}
              <Link
                to={user && !isAdmin && !isStaff ? "/my-orders" : "/customer/login"}
                aria-label={user && !isAdmin && !isStaff ? "My account" : "Login"}
                className="hidden lg:flex items-center gap-1.5 h-8 w-8 sm:h-10 sm:w-10 rounded-full justify-center text-foreground/70 hover:text-primary hover:bg-muted transition-all"
              >
                <User className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              </Link>

              {/* Cart */}
              <div className="flex items-center">
                <CartPopover />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Search overlay — slides down */}
      {searchOpen && (
        <div className="border-b border-border bg-background/95 backdrop-blur-xl animate-in slide-in-from-top-2 duration-200">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <form onSubmit={handleSearch} className="relative max-w-2xl mx-auto">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search for products, brands..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-12 pl-12 pr-4 rounded-2xl bg-muted/50 border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary text-base"
                autoFocus
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close search"
                className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
                onClick={() => setSearchOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* ═══ Mobile menu — full screen overlay ═══ */}
      {mobileMenuOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-[55] bg-foreground/40 backdrop-blur-sm animate-in fade-in duration-200"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="lg:hidden fixed inset-y-0 left-0 z-[60] w-[300px] bg-background animate-in slide-in-from-left duration-300 shadow-2xl flex flex-col">
            {/* Drawer header */}
            <div className="flex items-center justify-between h-16 px-4 border-b border-border">
              <img src={getOptimizedImageUrl(logoUrl, 240, 80)} alt={siteName} width={180} height={50} className="h-8 w-auto max-w-[120px] object-contain" loading="lazy" decoding="async" />
              <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Close menu" onClick={() => setMobileMenuOpen(false)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Mobile search */}
            <div className="p-3 border-b border-border">
              <form onSubmit={handleSearch} className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 h-10 rounded-xl"
                />
              </form>
            </div>

            {/* Tab switcher */}
            <div className="flex border-b border-border">
              <button
                className={cn("flex-1 py-2.5 text-sm font-semibold transition-colors",
                  mobileTab === 'categories' ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
                )}
                onClick={() => setMobileTab('categories')}
              >
                Categories
              </button>
              <button
                className={cn("flex-1 py-2.5 text-sm font-semibold transition-colors",
                  mobileTab === 'menu' ? "text-primary border-b-2 border-primary" : "text-muted-foreground"
                )}
                onClick={() => setMobileTab('menu')}
              >
                Menu
              </button>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {mobileTab === 'categories' ? (
                <div className="py-2">
                <Link
                  to="/shop"
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center">
                    <LayoutGrid className="h-4 w-4 text-primary" />
                  </span>
                  All Products
                  <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto" />
                </Link>

                {categoryTree?.map((cat) => (
                  <div key={cat.id}>
                    <button
                      className="flex items-center justify-between w-full px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors text-left"
                      onClick={() => {
                        if (cat.children.length > 0) {
                          setExpandedMobileCategory(expandedMobileCategory === cat.id ? null : cat.id);
                        } else {
                          navigate(`/category/${cat.slug}`);
                          setMobileMenuOpen(false);
                        }
                      }}
                    >
                      <div className="flex items-center gap-3">
                        {cat.image_url ? (
                          <img src={getOptimizedImageUrl(cat.image_url, 64)} alt={cat.name_en} className="h-8 w-8 rounded-xl object-cover border border-border/50" loading="lazy" decoding="async" width={32} height={32} />
                        ) : (
                          <span className="h-8 w-8 rounded-xl bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">{cat.name_en.charAt(0)}</span>
                        )}
                        <span>{cat.name_en}</span>
                      </div>
                      {cat.children.length > 0 ? (
                        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", expandedMobileCategory === cat.id && "rotate-180")} />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      )}
                    </button>
                    {expandedMobileCategory === cat.id && cat.children.length > 0 && (
                      <div className="bg-muted/30">
                        {cat.children.map((child) => (
                          <Link
                            key={child.id}
                            to={`/category/${child.slug}`}
                            className="block px-4 pl-14 py-2.5 text-sm text-muted-foreground hover:text-primary transition-colors"
                            onClick={() => setMobileMenuOpen(false)}
                          >
                            {child.name_en}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                </div>
              ) : (
                <div className="py-2">
                {navItems.map((item) => {
                  const active = isNavActive(item.url);
                  const icon = getNavIcon(item);
                  return (
                    <Link
                      key={item.id}
                      to={item.url}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 text-sm font-medium transition-all",
                        active ? "text-primary bg-primary/5" : "hover:bg-muted/50"
                      )}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      {icon ? (
                        <span className="h-8 w-8 rounded-xl bg-muted flex items-center justify-center">{icon}</span>
                      ) : (
                        <span className="h-8 w-8 rounded-xl bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">{item.title_en.charAt(0)}</span>
                      )}
                      <span>{item.title_en}</span>
                    </Link>
                  );
                })}
                <div className="my-2 mx-4 border-t border-border" />
                <Link
                  to="/track-order"
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span className="h-8 w-8 rounded-xl bg-muted flex items-center justify-center">
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                  </span>
                  Track Order
                </Link>
                <Link
                  to={user && !isAdmin && !isStaff ? "/my-orders" : "/customer/login"}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span className="h-8 w-8 rounded-xl bg-muted flex items-center justify-center">
                    <User className="h-4 w-4 text-muted-foreground" />
                  </span>
                  {user && !isAdmin && !isStaff ? 'My Account' : 'Login'}
                </Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  );
};

export default Header;
