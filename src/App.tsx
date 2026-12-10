import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';
import { AuthModal } from './components/auth/AuthModal';
import { AdminDashboard, AdminTab } from './components/dashboards/AdminDashboard';
import {
  ManagerTab,
  PropertyManagerDashboard,
} from './components/dashboards/PropertyManagerDashboard';
import { TenantDashboard, TenantTab } from './components/dashboards/TenantDashboard';
import { ToastStack } from './components/ui/Primitives';
import { FIREBASE_RULES_CONSOLE_URL, FIRESTORE_RULES_SNIPPET } from './lib/firebase';
import { RealEstateProvider, useRealEstate } from './store/realEstateStore';
import { UserRole } from './types/realestate';

function WorkspaceShell() {
  const {
    authReady,
    isAuthenticated,
    currentUser,
    activeWorkspaceRole,
    properties,
    messages,
    notifications,
    settings,
    toasts,
    firestoreNotice,
    retryFirestoreSync,
    dismissFirestoreNotice,
    dismissToast,
    notifyToast,
    openAuthModal,
    signOutUser,
    switchCurrentUserRole,
  } = useRealEstate();

  const [adminTab, setAdminTab] = useState<AdminTab>('users');
  const [managerTab, setManagerTab] = useState<ManagerTab>('listings');
  const [tenantTab, setTenantTab] = useState<TenantTab>('search');

  const [openAddUserSignal, setOpenAddUserSignal] = useState(0);
  const [openNewListingSignal, setOpenNewListingSignal] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);

  const roleLabels: {
    role: UserRole;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { role: 'ADMIN', label: 'Admin', icon: Shield },
    { role: 'PROPERTY_MANAGER', label: 'Manager', icon: Building2 },
    { role: 'TENANT', label: 'Tenant', icon: Home },
  ];

  const activeRole: UserRole = activeWorkspaceRole;
  const accountRole: UserRole = currentUser?.role ?? 'TENANT';
  const brandName =
    !settings.platformName || settings.platformName === 'Keystone Estates'
      ? 'KeystoneEstates'
      : settings.platformName;
  const availableWorkspaceRoles = roleLabels.filter(({ role }) => {
    if (accountRole === 'ADMIN') return true;
    if (accountRole === 'PROPERTY_MANAGER') return role === 'PROPERTY_MANAGER' || role === 'TENANT';
    return false;
  });

  const pendingListingsCount = useMemo(
    () => properties.filter((p) => p.status === 'PENDING').length,
    [properties]
  );

  const unreadManagerMsgs = useMemo(
    () =>
      currentUser
        ? messages.filter((m) => m.receiverId === currentUser.id && !m.isRead).length
        : 0,
    [messages, currentUser]
  );

  const unreadTenantNotifs = useMemo(
    () =>
      currentUser
        ? notifications.filter((n) => n.userId === currentUser.id && !n.isRead).length
        : 0,
    [notifications, currentUser]
  );

  const navItems = useMemo(() => {
    if (activeRole === 'ADMIN') {
      return [
        { id: 'users', label: 'Users', icon: Users },
        {
          id: 'listings',
          label: 'Listings',
          icon: Building2,
          count: pendingListingsCount > 0 ? pendingListingsCount : undefined,
        },
        { id: 'activity', label: 'Activity', icon: Activity },
        { id: 'reports', label: 'Reports', icon: BarChart3 },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];
    }
    if (activeRole === 'PROPERTY_MANAGER') {
      return [
        { id: 'listings', label: 'Listings', icon: Building2 },
        { id: 'applications', label: 'Bookings', icon: ClipboardList },
        { id: 'agreements', label: 'Agreements', icon: FileText },
        {
          id: 'messages',
          label: 'Messages',
          icon: MessageSquare,
          count: unreadManagerMsgs > 0 ? unreadManagerMsgs : undefined,
        },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      ];
    }
    return [
      { id: 'search', label: 'Browse', icon: Search },
      { id: 'applications', label: 'Bookings', icon: ClipboardList },
      { id: 'agreements', label: 'Agreements', icon: FileText },
      { id: 'profile', label: 'Profile', icon: User },
      {
        id: 'notifications',
        label: 'Alerts',
        icon: Bell,
        count: unreadTenantNotifs > 0 ? unreadTenantNotifs : undefined,
      },
      { id: 'messages', label: 'Messages', icon: MessageSquare },
    ];
  }, [activeRole, pendingListingsCount, unreadManagerMsgs, unreadTenantNotifs]);

  const activeTabId =
    activeRole === 'ADMIN'
      ? adminTab
      : activeRole === 'PROPERTY_MANAGER'
      ? managerTab
      : tenantTab;

  const selectTab = (id: string) => {
    if (activeRole === 'ADMIN') setAdminTab(id as AdminTab);
    else if (activeRole === 'PROPERTY_MANAGER') setManagerTab(id as ManagerTab);
    else setTenantTab(id as TenantTab);
    setMobileNavOpen(false);
  };

  const handlePrimaryHeaderAction = () => {
    if (!isAuthenticated) {
      openAuthModal('signin');
      return;
    }
    if (activeRole === 'ADMIN') {
      setAdminTab('users');
      setOpenAddUserSignal((n) => n + 1);
    } else if (activeRole === 'PROPERTY_MANAGER') {
      setManagerTab('listings');
      setOpenNewListingSignal((n) => n + 1);
    } else {
      setTenantTab('search');
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      notifyToast('Firestore security rules copied to clipboard.');
      window.setTimeout(() => setCopiedRules(false), 3000);
    } catch {
      notifyToast('Open firestore.rules in the project files to copy.', 'info');
    }
  };

  const handleRetrySync = async () => {
    setRetryingSync(true);
    try {
      await retryFirestoreSync();
    } finally {
      setRetryingSync(false);
    }
  };

  const primaryActionLabel = !isAuthenticated
    ? 'Sign In'
    : activeRole === 'ADMIN'
    ? 'Add User'
    : activeRole === 'PROPERTY_MANAGER'
    ? 'New Listing'
    : 'Browse Rentals';

  const headerNavItems = navItems.slice(0, 5);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Connecting to Keystone Estates...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-15 flex items-center justify-between gap-8">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle workspace navigation"
            className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectTab(navItems[0].id);
            }}
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/download_06030aa2.jpeg"
              alt="KeystoneEstates logo"
              className="w-9 h-9 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
            />
            <span>{brandName}</span>
          </a>
        </div>

        <nav
          aria-label="Primary dashboard navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          {headerNavItems.map((item) => {
            const isActive = activeTabId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'text-slate-900 border-teal-700'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handlePrimaryHeaderAction}
            className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {primaryActionLabel}
          </button>
        </div>
      </header>

      {settings.maintenanceBannerEnabled && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-2.5 text-xs text-amber-900 text-center font-medium">
          System Notice: {settings.maintenanceBannerMessage}
        </div>
      )}

      {firestoreNotice && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <div className="flex items-start sm:items-center gap-2.5 max-w-3xl">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5 sm:mt-0" />
            <span>{firestoreNotice}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyRules}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
            >
              {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedRules ? 'Copied Rules' : 'Copy Firestore Rules'}</span>
            </button>
            <a
              href={FIREBASE_RULES_CONSOLE_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
            >
              <span>Open Firebase Rules</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              disabled={retryingSync}
              onClick={handleRetrySync}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`} />
              <span>Retry Sync</span>
            </button>
            <button
              type="button"
              onClick={dismissFirestoreNotice}
              aria-label="Dismiss notice"
              className="p-1 text-amber-800 hover:bg-amber-100 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        <aside
          className={`${
            mobileNavOpen ? 'fixed inset-y-0 left-0 z-40 pt-16 bg-white shadow-xl' : 'hidden'
          } lg:static lg:block w-64 shrink-0 border-r border-slate-200 bg-white flex flex-col justify-between`}
        >
          <div className="p-4 space-y-6">
            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">Role Workspace</div>
              {availableWorkspaceRoles.length > 0 ? (
                <div
                  className={`grid ${
                    availableWorkspaceRoles.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                  } gap-1 p-1 bg-slate-100 rounded-lg`}
                >
                  {availableWorkspaceRoles.map(({ role, label }) => {
                    const active = activeRole === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => switchCurrentUserRole(role)}
                        className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-3 py-2 bg-slate-100 rounded-lg text-xs font-medium text-slate-800 capitalize">
                  {activeRole.replace('_', ' ').toLowerCase()} Workspace
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-medium text-slate-500 mb-2">Dashboard Sections</div>
              <nav className="space-y-1" aria-label="Sidebar navigation">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTabId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.count !== undefined && (
                        <span
                          className={`text-xs font-mono tabular-nums ${
                            active ? 'text-teal-300' : 'text-teal-700 font-semibold'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 space-y-3">
            {isAuthenticated && currentUser ? (
              <>
                <div className="text-xs">
                  <div className="font-semibold text-slate-900 truncate">{currentUser.name}</div>
                  <div className="text-slate-500 truncate">{currentUser.email}</div>
                </div>
                <button
                  type="button"
                  onClick={signOutUser}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-slate-500">
                  Sign in or create an account to book properties and save your profile.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    className="py-2 px-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup')}
                    className="py-2 px-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Sign Up
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        )}

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src="/assets/aistudio/download_06030aa2.jpeg"
                alt="KeystoneEstates"
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs text-slate-500 flex items-center gap-2">
                  <span className="font-semibold text-slate-700">{brandName}</span>
                  <span aria-hidden="true">/</span>
                  <span className="capitalize">
                    {activeRole.replace('_', ' ').toLowerCase()} Workspace
                  </span>
                  <span aria-hidden="true">/</span>
                  <span className="text-slate-800 font-medium capitalize">{activeTabId}</span>
                </div>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                  {activeRole === 'ADMIN'
                    ? 'System Administration'
                    : activeRole === 'PROPERTY_MANAGER'
                    ? 'Property Manager Portal'
                    : `${brandName} — Rental Portal`}
                </h1>
              </div>
            </div>

            <div className="text-xs text-slate-500 text-right">
              {isAuthenticated && currentUser ? (
                <>
                  Signed in as <span className="font-medium text-slate-900">{currentUser.name}</span>
                  <div>{currentUser.email}</div>
                </>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin')}
                    className="font-medium text-teal-700 hover:underline"
                  >
                    Sign In
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup')}
                    className="font-medium text-slate-700 hover:underline"
                  >
                    Create Account
                  </button>
                </div>
              )}
            </div>
          </div>

          {activeRole === 'ADMIN' && isAuthenticated && (
            <AdminDashboard
              activeTab={adminTab}
              onTabChange={setAdminTab}
              openAddUserSignal={openAddUserSignal}
            />
          )}

          {activeRole === 'PROPERTY_MANAGER' && isAuthenticated && (
            <PropertyManagerDashboard
              activeTab={managerTab}
              onTabChange={setManagerTab}
              openNewListingSignal={openNewListingSignal}
            />
          )}

          {activeRole === 'TENANT' && (
            <TenantDashboard activeTab={tenantTab} onTabChange={setTenantTab} />
          )}
        </main>
      </div>

      <AuthModal />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default function App() {
  return (
    <RealEstateProvider>
      <WorkspaceShell />
    </RealEstateProvider>
  );
}
