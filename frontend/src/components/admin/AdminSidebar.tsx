import { useState } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { NavLink } from '@/components/NavLink';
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
  Bell,
  Store,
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
  ClipboardList,
  Clock,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';

// ═══════════════════════════════════════════════════════════════════════════
// MENU CONFIGURATION - Professional grouped structure
// ═══════════════════════════════════════════════════════════════════════════

// 📊 Main Operations - Daily tasks
const storeMenuItems = [
  { title: 'Dashboard', titleBn: 'ড্যাশবোর্ড', url: '/admin', icon: LayoutDashboard, badge: false },
  { title: 'Orders', titleBn: 'অর্ডার', url: '/admin/orders', icon: ShoppingCart, badge: true },
  { title: 'Customers', titleBn: 'কাস্টমার', url: '/admin/customers', icon: Users, badge: false },
];

// 📦 Product Management
const productMenuItems = [
  { title: 'Products', titleBn: 'প্রডাক্ট', url: '/admin/products', icon: Package },
  { title: 'Categories', titleBn: 'ক্যাটাগরি', url: '/admin/categories', icon: Tags },
  { title: 'Brands', titleBn: 'ব্র্যান্ড', url: '/admin/brands', icon: Building2 },
  { title: 'Colors', titleBn: 'কালার', url: '/admin/settings?tab=colors', icon: Palette },
  { title: 'Inventory', titleBn: 'ইনভেন্টরি', url: '/admin/inventory', icon: Warehouse },
  { title: 'Reviews', titleBn: 'রিভিউ', url: '/admin/reviews', icon: Star },
];

// 💰 Accounting
const accountingMenuItems = [
  { title: 'Overview', titleBn: 'সারসংক্ষেপ', url: '/admin/accounting', icon: Calculator },
  { title: 'Income', titleBn: 'আয়', url: '/admin/income', icon: Wallet },
  { title: 'Expenses', titleBn: 'ব্যয়', url: '/admin/expenses', icon: Receipt },
  { title: 'Reports', titleBn: 'রিপোর্ট', url: '/admin/reports', icon: BarChart3 },
];

// 📝 Content Management
const contentMenuItems = [
  { title: 'Homepage', titleBn: 'হোমপেজ', url: '/admin/content', icon: Layout },
  { title: 'Footer', titleBn: 'ফুটার', url: '/admin/content?tab=footer', icon: FileText },
  { title: 'Banners', titleBn: 'ব্যানার', url: '/admin/banners', icon: Image },
  { title: 'Static Pages', titleBn: 'স্ট্যাটিক পেজ', url: '/admin/pages', icon: FileText },
  { title: 'Menus', titleBn: 'মেনু', url: '/admin/menus', icon: MenuIcon },
];

// ⚙️ Settings Sub-items - Grouped by function
const settingsSubItems = [
  // Store Settings
  { title: 'Site Info', url: '/admin/settings?tab=site-info', icon: Globe, group: 'store' },
  { title: 'Branding', url: '/admin/settings?tab=branding', icon: Building2, group: 'store' },
  { title: 'Theme', url: '/admin/settings?tab=theme', icon: Palette, group: 'store' },
  // Payment & Shipping
  { title: 'Shipping', url: '/admin/settings?tab=shipping', icon: Truck, group: 'payment' },
  { title: 'Payment Gateway', url: '/admin/settings?tab=payment', icon: CreditCard, group: 'payment' },
  { title: 'Advance Payment', url: '/admin/settings?tab=advance-payment', icon: Banknote, group: 'payment' },
  { title: 'Order Limits', url: '/admin/settings?tab=order-limits', icon: Clock, group: 'payment' },
  // Integrations
  { title: 'Couriers', url: '/admin/settings?tab=couriers', icon: Truck, group: 'integration' },
  { title: 'SMS Settings', url: '/admin/settings?tab=sms', icon: MessageSquare, group: 'integration' },
  { title: 'Admin Notifications', url: '/admin/settings?tab=admin-notifications', icon: MessageSquare, group: 'integration' },
  { title: 'Fraud Check', url: '/admin/settings?tab=fraud-check', icon: ShieldCheck, group: 'integration' },
  // Security
  { title: 'Blocked Entries', url: '/admin/settings?tab=blocked-entries', icon: Shield, group: 'integration' },
  // Logs
  { title: 'SMS Logs', url: '/admin/settings?tab=sms-logs', icon: ScrollText, group: 'logs' },
  { title: 'Webhook Logs', url: '/admin/settings?tab=webhook-logs', icon: Webhook, group: 'logs' },
  // Tracking
  { title: 'Meta Tracking', url: '/admin/settings?tab=meta-tracking', icon: Globe, group: 'integration' },
];

const AdminSidebar = () => {
  const { signOut, user, isAdmin, hasPermission, isSuperAdmin } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const location = useLocation();
  const navigate = useNavigate();
  const { data: pendingCount = 0 } = usePendingOrdersCount();
  
  const canViewAccounting = hasPermission('accounting.view');
  const canViewContent = hasPermission('content.view');
  const canViewSettings = hasPermission('settings.view');
  const canViewTeam = hasPermission('team.manage');
  
  // Helper to check if a settings sub-item is active
  const isSubItemActive = (url: string) => {
    const basePath = url.split('?')[0];
    const urlParams = new URLSearchParams(url.split('?')[1] || '');
    const currentParams = new URLSearchParams(location.search);
    
    // For settings sub-items with tab parameter
    if (basePath === '/admin/settings' && urlParams.has('tab')) {
      return location.pathname === '/admin/settings' && 
             currentParams.get('tab') === urlParams.get('tab');
    }
    
    // For other pages like couriers, sms-logs, webhook-logs
    return location.pathname === basePath || location.pathname.startsWith(basePath + '/');
  };
  
  // Check if any settings submenu is active
  const isSettingsActive = settingsSubItems.some(item => isSubItemActive(item.url));
  
  const [settingsOpen, setSettingsOpen] = useState(isSettingsActive);

  return (
    <Sidebar collapsible="icon" className="border-r">
      {/* Logo/Brand Header */}
      <SidebarHeader className="border-b p-4">
        <div className="flex items-center gap-3">
          <div className={cn(
            "flex items-center justify-center rounded-lg bg-primary text-primary-foreground",
            collapsed ? "h-8 w-8" : "h-10 w-10"
          )}>
            <Store className={collapsed ? "h-4 w-4" : "h-5 w-5"} />
          </div>
          {!collapsed && (
            <div className="flex flex-col">
              <span className="font-semibold text-sm">Admin Panel</span>
              <span className="text-xs text-muted-foreground">Manage your store</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        {/* 📊 Store Operations */}
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground px-2 py-2">
            {!collapsed && 'Store'}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {storeMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.url === '/admin'}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                        "hover:bg-accent hover:text-accent-foreground",
                        "group"
                      )}
                      activeClassName="bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                    >
                      <item.icon className="h-4 w-4 shrink-0" />
                      {!collapsed && (
                        <span className="flex-1">{item.title}</span>
                      )}
                      {item.badge && pendingCount > 0 && (
                        <Badge 
                          variant="destructive" 
                          className={cn(
                            "h-5 min-w-5 px-1.5 text-xs font-semibold",
                            collapsed && "absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px]"
                          )}
                        >
                          {pendingCount > 99 ? '99+' : pendingCount}
                        </Badge>
                      )}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* 📦 Products */}
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground px-2 py-2">
            {!collapsed && 'Products'}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {productMenuItems.map((item) => {
                const hasTabParam = item.url.includes('?tab=');
                const active = hasTabParam
                  ? isSubItemActive(item.url)
                  : location.pathname === item.url || location.pathname.startsWith(item.url + '/');

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <Link
                        to={item.url}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                          "hover:bg-accent hover:text-accent-foreground",
                          active && "bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* 💰 Accounting */}
        {canViewAccounting && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground px-2 py-2">
              {!collapsed && 'Accounting'}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {accountingMenuItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <NavLink
                        to={item.url}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                          "hover:bg-accent hover:text-accent-foreground"
                        )}
                        activeClassName="bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* 📝 Content */}
        {canViewContent && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground px-2 py-2">
              {!collapsed && 'Content'}
            </SidebarGroupLabel>
            <SidebarGroupContent>
            <SidebarMenu>
              {contentMenuItems.map((item) => {
                const hasTabParam = item.url.includes('?tab=');
                const active = hasTabParam
                  ? isSubItemActive(item.url)
                  : location.pathname === item.url || location.pathname.startsWith(item.url + '/');

                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild>
                      <Link
                        to={item.url}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                          "hover:bg-accent hover:text-accent-foreground",
                          active && "bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                        )}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        {!collapsed && <span>{item.title}</span>}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* ⚙️ Settings with Submenu */}
        {canViewSettings && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground px-2 py-2">
              {!collapsed && 'Settings'}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <Collapsible
                  open={settingsOpen}
                  onOpenChange={setSettingsOpen}
                  className="group/collapsible"
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger asChild>
                      <SidebarMenuButton 
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all w-full",
                          "hover:bg-accent hover:text-accent-foreground",
                          isSettingsActive && "bg-accent/50"
                        )}
                      >
                        <Settings className="h-4 w-4 shrink-0" />
                        {!collapsed && (
                          <>
                            <span className="flex-1 text-left">All Settings</span>
                            {settingsOpen ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                          </>
                        )}
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                    
                    {!collapsed && (
                      <CollapsibleContent className="animate-accordion-down">
                        <SidebarMenuSub className="ml-4 mt-1 border-l pl-2">
                          {settingsSubItems.map((item) => (
                            <SidebarMenuSubItem key={item.title}>
                              <SidebarMenuSubButton asChild>
                                <Link
                                  to={item.url}
                                  className={cn(
                                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                                    "hover:bg-accent hover:text-accent-foreground",
                                    isSubItemActive(item.url)
                                      ? "bg-primary/10 text-primary font-medium"
                                      : "text-muted-foreground"
                                  )}
                                >
                                  <item.icon className="h-3.5 w-3.5 shrink-0" />
                                  <span>{item.title}</span>
                                </Link>
                              </SidebarMenuSubButton>
                            </SidebarMenuSubItem>
                          ))}
                        </SidebarMenuSub>
                      </CollapsibleContent>
                    )}
                  </SidebarMenuItem>
                </Collapsible>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {/* 👥 Team Management */}
        {canViewTeam && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-xs uppercase tracking-wider text-muted-foreground px-2 py-2">
              {!collapsed && 'Team'}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to="/admin/team"
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                        "hover:bg-accent hover:text-accent-foreground"
                      )}
                      activeClassName="bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                    >
                      <UsersRound className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>Members</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to="/admin/roles"
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                        "hover:bg-accent hover:text-accent-foreground"
                      )}
                      activeClassName="bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                    >
                      <Shield className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>Roles & Permissions</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to="/admin/activity-log"
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                        "hover:bg-accent hover:text-accent-foreground"
                      )}
                      activeClassName="bg-primary text-primary-foreground font-medium hover:bg-primary hover:text-primary-foreground"
                    >
                      <ClipboardList className="h-4 w-4 shrink-0" />
                      {!collapsed && <span>Activity Log</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

      </SidebarContent>

      <SidebarFooter className="border-t p-3">
        <Button
          variant="ghost"
          size={collapsed ? 'icon' : 'sm'}
          onClick={async () => {
            await signOut();
            navigate('/admin/login', { replace: true });
          }}
          className={cn(
            "w-full gap-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10",
            !collapsed && "justify-start"
          )}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && 'Sign Out'}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
};

export default AdminSidebar;
