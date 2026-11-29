import { useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePendingOrdersCount } from '@/hooks/usePendingOrdersCount';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Settings,
  LogOut,
  Image,
  Tags,
  Truck,
  Webhook,
  Warehouse,
  Menu as MenuIcon,
  Star,
  Layout,
  FileText,
  ChevronDown,
  ChevronRight,
  Palette,
  Building2,
  Home,
  CreditCard,
  MessageSquare,
  Calculator,
  Wallet,
  Receipt,
  ShieldCheck,
  Globe,
  Banknote,
  ScrollText,
  
  BarChart3,
  UsersRound,
  Shield,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

interface MobileAdminSidebarProps {
  onNavigate: () => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// MENU CONFIGURATION - Professional grouped structure
// ═══════════════════════════════════════════════════════════════════════════

// 📊 Main Operations
const storeMenuItems = [
  { title: 'Dashboard', url: '/admin', icon: LayoutDashboard, badge: false },
  { title: 'Orders', url: '/admin/orders', icon: ShoppingCart, badge: true },
  { title: 'Customers', url: '/admin/customers', icon: Users, badge: false },
];

// 📦 Product Management
const productMenuItems = [
  { title: 'Products', url: '/admin/products', icon: Package },
  { title: 'Categories', url: '/admin/categories', icon: Tags },
  { title: 'Brands', url: '/admin/brands', icon: Building2 },
  { title: 'Colors', url: '/admin/settings?tab=colors', icon: Palette },
  { title: 'Inventory', url: '/admin/inventory', icon: Warehouse },
  { title: 'Reviews', url: '/admin/reviews', icon: Star },
];

// 💰 Accounting
const accountingMenuItems = [
  { title: 'Overview', url: '/admin/accounting', icon: Calculator },
  { title: 'Income', url: '/admin/income', icon: Wallet },
  { title: 'Expenses', url: '/admin/expenses', icon: Receipt },
  { title: 'Reports', url: '/admin/reports', icon: BarChart3 },
];

// 📝 Content Management
const contentMenuItems = [
  { title: 'Homepage', url: '/admin/content', icon: Layout },
  { title: 'Banners', url: '/admin/banners', icon: Image },
  { title: 'Static Pages', url: '/admin/pages', icon: FileText },
  { title: 'Menus', url: '/admin/menus', icon: MenuIcon },
];

// ⚙️ Settings Sub-items
const settingsSubItems = [
  { title: 'Site Info', url: '/admin/settings?tab=site-info', icon: Globe },
  { title: 'Branding', url: '/admin/settings?tab=branding', icon: Building2 },
  { title: 'Theme', url: '/admin/settings?tab=theme', icon: Palette },
  { title: 'Shipping', url: '/admin/settings?tab=shipping', icon: Truck },
  { title: 'Payment Gateway', url: '/admin/settings?tab=payment', icon: CreditCard },
  { title: 'Advance Payment', url: '/admin/settings?tab=advance-payment', icon: Banknote },
  { title: 'Order Limits', url: '/admin/settings?tab=order-limits', icon: Clock },
  { title: 'Couriers', url: '/admin/settings?tab=couriers', icon: Truck },
  { title: 'SMS Settings', url: '/admin/settings?tab=sms', icon: MessageSquare },
  { title: 'Fraud Check', url: '/admin/settings?tab=fraud-check', icon: ShieldCheck },
  { title: 'SMS Logs', url: '/admin/settings?tab=sms-logs', icon: ScrollText },
  { title: 'Webhook Logs', url: '/admin/settings?tab=webhook-logs', icon: Webhook },
  { title: 'Meta Tracking', url: '/admin/settings?tab=meta-tracking', icon: Globe },
];

const MobileAdminSidebar = ({ onNavigate }: MobileAdminSidebarProps) => {
  const { signOut, user, isAdmin, hasPermission, isSuperAdmin } = useAuth();
  const canViewAccounting = hasPermission('accounting.view');
  const canViewContent = hasPermission('content.view');
  const canViewSettings = hasPermission('settings.view');
  const canViewTeam = hasPermission('team.manage');
  const location = useLocation();
  const navigate = useNavigate();
  const { data: pendingCount = 0 } = usePendingOrdersCount();
  
  const isSettingsActive = settingsSubItems.some(item => {
    const basePath = item.url.split('?')[0];
    return location.pathname === basePath || 
           location.pathname.startsWith('/admin/couriers') ||
           location.pathname.startsWith('/admin/sms-logs') ||
           location.pathname.startsWith('/admin/webhook-logs');
  });
  
  const [settingsOpen, setSettingsOpen] = useState(isSettingsActive);

  const isActive = (url: string, exact = false) => {
    const basePath = url.split('?')[0];
    const urlParams = new URLSearchParams(url.split('?')[1] || '');
    const currentParams = new URLSearchParams(location.search);
    
    // For settings sub-items with tab parameter
    if (basePath === '/admin/settings' && urlParams.has('tab')) {
      return location.pathname === '/admin/settings' && 
             currentParams.get('tab') === urlParams.get('tab');
    }
    
    if (exact) {
      return location.pathname === basePath;
    }
    return location.pathname === basePath || location.pathname.startsWith(basePath + '/');
  };

  const handleSettingsToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSettingsOpen(!settingsOpen);
  };

  const handleNavigation = () => {
    // Small delay to ensure navigation completes before closing
    setTimeout(() => {
      onNavigate();
    }, 50);
  };

  const handleSignOut = async () => {
    onNavigate();
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="p-4 border-b">
        <h2 className="font-semibold text-lg">Admin Panel</h2>
        <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-4">
          {/* Quick Links */}
          <div className="px-2">
            <Link 
              to="/" 
              onClick={onNavigate}
              className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <Home className="h-4 w-4" />
              View Store
            </Link>
          </div>

          {/* 📊 Store Section */}
          <div>
            <p className="px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              Store
            </p>
            <div className="space-y-1">
              {storeMenuItems.map((item) => (
                <Link
                  key={item.title}
                  to={item.url}
                  onClick={handleNavigation}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                    isActive(item.url, item.url === '/admin')
                      ? "bg-primary text-primary-foreground font-medium"
                      : "hover:bg-accent"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  <span className="flex-1">{item.title}</span>
                  {item.badge && pendingCount > 0 && (
                    <Badge 
                      variant="destructive" 
                      className="h-5 min-w-5 px-1.5 text-xs font-semibold"
                    >
                      {pendingCount > 99 ? '99+' : pendingCount}
                    </Badge>
                  )}
                </Link>
              ))}
            </div>
          </div>

          {/* 📦 Products Section */}
          <div>
            <p className="px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
              Products
            </p>
            <div className="space-y-1">
              {productMenuItems.map((item) => (
                <Link
                  key={item.title}
                  to={item.url}
                  onClick={handleNavigation}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                    isActive(item.url)
                      ? "bg-primary text-primary-foreground font-medium"
                      : "hover:bg-accent"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.title}
                </Link>
              ))}
            </div>
          </div>

          {/* 💰 Accounting Section */}
          {canViewAccounting && (
            <div>
              <p className="px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                Accounting
              </p>
              <div className="space-y-1">
                {accountingMenuItems.map((item) => (
                  <Link
                    key={item.title}
                    to={item.url}
                    onClick={handleNavigation}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                      isActive(item.url)
                        ? "bg-primary text-primary-foreground font-medium"
                        : "hover:bg-accent"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.title}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* 📝 Content Section */}
          {canViewContent && (
            <div>
              <p className="px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                Content
              </p>
              <div className="space-y-1">
                {contentMenuItems.map((item) => (
                  <Link
                    key={item.title}
                    to={item.url}
                    onClick={handleNavigation}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                      isActive(item.url)
                        ? "bg-primary text-primary-foreground font-medium"
                        : "hover:bg-accent"
                    )}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.title}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Settings Section with Collapsible */}
          {canViewSettings && (
            <div>
              <p className="px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                Configuration
              </p>
              <Collapsible open={settingsOpen} onOpenChange={setSettingsOpen}>
                <CollapsibleTrigger asChild>
                  <button
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors w-full",
                      isSettingsActive ? "bg-accent" : "hover:bg-accent"
                    )}
                  >
                    <Settings className="h-4 w-4" />
                    <span className="flex-1 text-left">Settings</span>
                    {settingsOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0">
                  <div className="ml-4 mt-1 space-y-1 border-l pl-3">
                    {settingsSubItems.map((item) => (
                      <Link
                        key={item.title}
                        to={item.url}
                        onClick={handleNavigation}
                        className={cn(
                          "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                          isActive(item.url, item.url === '/admin/settings')
                            ? "bg-primary text-primary-foreground font-medium"
                            : "hover:bg-accent text-muted-foreground"
                        )}
                      >
                        <item.icon className="h-3.5 w-3.5" />
                        {item.title}
                      </Link>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          )}

          {/* 👥 Team Section */}
          {canViewTeam && (
            <div>
              <p className="px-2 text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                Team
              </p>
              <div className="space-y-1">
                <Link
                  to="/admin/team"
                  onClick={handleNavigation}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                    isActive('/admin/team')
                      ? "bg-primary text-primary-foreground font-medium"
                      : "hover:bg-accent"
                  )}
                >
                  <UsersRound className="h-4 w-4" />
                  Members
                </Link>
                <Link
                  to="/admin/roles"
                  onClick={handleNavigation}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors",
                    isActive('/admin/roles')
                      ? "bg-primary text-primary-foreground font-medium"
                      : "hover:bg-accent"
                  )}
                >
                  <Shield className="h-4 w-4" />
                  Roles & Permissions
                </Link>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer */}
      <div className="p-4 border-t">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSignOut}
          className="w-full justify-start gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );
};

export default MobileAdminSidebar;
