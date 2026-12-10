import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  FileCheck2,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useRealEstate } from '../../store/realEstateStore';
import { Property, PropertyType, RentalHistoryItem } from '../../types/realestate';
import { MessagingView } from '../shared/MessagingView';
import {
  EmptyState,
  MetricBlock,
  Modal,
  PropertyImage,
  StatusText,
  formatCurrency,
  formatDateShort,
  formatDateTime,
} from '../ui/Primitives';

export type TenantTab =
  | 'search'
  | 'applications'
  | 'agreements'
  | 'profile'
  | 'notifications'
  | 'messages';

export function TenantDashboard({
  activeTab,
  onTabChange,
}: {
  activeTab: TenantTab;
  onTabChange: (tab: TenantTab) => void;
}) {
  const {
    isAuthenticated,
    currentUser,
    users,
    properties,
    applications,
    agreements,
    notifications,
    openAuthModal,
    recordPropertyView,
    submitApplication,
    withdrawApplication,
    signAgreement,
    requestAgreementAction,
    updateTenantProfile,
    markNotificationRead,
    markAllNotificationsRead,
  } = useRealEstate();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | PropertyType>('ALL');
  const [minBeds, setMinBeds] = useState<number>(0);
  const [maxRent, setMaxRent] = useState<number>(12000);
  const [sortBy, setSortBy] = useState<'newest' | 'rent_asc' | 'rent_desc'>('newest');

  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [appMoveIn, setAppMoveIn] = useState('2027-02-01');
  const [appTerm, setAppTerm] = useState(12);
  const [appIncome, setAppIncome] = useState(12000);
  const [appOccupants, setAppOccupants] = useState(1);
  const [appMessage, setAppMessage] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  const [messagePartnerId, setMessagePartnerId] = useState<string | null>(null);
  const [notifFilter, setNotifFilter] = useState<'ALL' | 'UNREAD'>('ALL');

  const [profileName, setProfileName] = useState(currentUser?.name ?? '');
  const [profileEmail, setProfileEmail] = useState(currentUser?.email ?? '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone ?? '');
  const [profileOccupation, setProfileOccupation] = useState(currentUser?.occupation ?? '');
  const [profileIncome, setProfileIncome] = useState(currentUser?.annualIncome ?? 0);
  const [profileEmergency, setProfileEmergency] = useState(currentUser?.emergencyContact ?? '');
  const [rentalHistory, setRentalHistory] = useState<RentalHistoryItem[]>(
    currentUser?.rentalHistory ?? []
  );

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [histAddress, setHistAddress] = useState('');
  const [histLandlord, setHistLandlord] = useState('');
  const [histPeriod, setHistPeriod] = useState('');
  const [histRent, setHistRent] = useState(3200);
  const [histNotes, setHistNotes] = useState('');

  React.useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name);
      setProfileEmail(currentUser.email);
      setProfilePhone(currentUser.phone);
      setProfileOccupation(currentUser.occupation ?? '');
      setProfileIncome(currentUser.annualIncome ?? 0);
      setProfileEmergency(currentUser.emergencyContact ?? '');
      setRentalHistory(currentUser.rentalHistory ?? []);
      if (currentUser.annualIncome) {
        setAppIncome(Math.round(currentUser.annualIncome / 12));
      }
    }
  }, [currentUser]);

  const availableProperties = useMemo(() => {
    const filtered = properties.filter((p) => {
      if (p.status !== 'APPROVED') return false;
      if (typeFilter !== 'ALL' && p.propertyType !== typeFilter) return false;
      if (p.bedrooms < minBeds) return false;
      if (p.monthlyRent > maxRent) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q) ||
          p.neighborhood.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'rent_asc') return a.monthlyRent - b.monthlyRent;
      if (sortBy === 'rent_desc') return b.monthlyRent - a.monthlyRent;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [properties, typeFilter, minBeds, maxRent, searchQuery, sortBy]);

  const myApplications = useMemo(
    () => (currentUser ? applications.filter((a) => a.tenantId === currentUser.id) : []),
    [applications, currentUser]
  );

  const myAgreements = useMemo(
    () => (currentUser ? agreements.filter((ag) => ag.tenantId === currentUser.id) : []),
    [agreements, currentUser]
  );

  const myNotifications = useMemo(
    () => (currentUser ? notifications.filter((n) => n.userId === currentUser.id) : []),
    [notifications, currentUser]
  );

  const unreadNotifCount = myNotifications.filter((n) => !n.isRead).length;

  const openPropertyDetail = (prop: Property, openApply = false) => {
    recordPropertyView(prop.id);
    if (openApply && !isAuthenticated) {
      openAuthModal(
        'signin',
        `Sign in or create an account to book ${prop.title}.`
      );
      return;
    }
    setSelectedProperty(prop);
    setShowApplyForm(openApply);
    setAppMessage('');
  };

  const handleApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProperty) return;
    if (!isAuthenticated) {
      openAuthModal('signin', 'Please sign in or create an account before booking a property.');
      return;
    }
    setBookingSubmitting(true);
    try {
      const ok = await submitApplication({
        propertyId: selectedProperty.id,
        moveInDate: appMoveIn,
        leaseTermMonths: Number(appTerm) || 12,
        monthlyIncome: Number(appIncome) || 0,
        occupants: Number(appOccupants) || 1,
        message: appMessage.trim(),
      });
      if (ok) {
        setSelectedProperty(null);
        setShowApplyForm(false);
      }
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTenantProfile({
      name: profileName.trim(),
      email: profileEmail.trim(),
      phone: profilePhone.trim(),
      occupation: profileOccupation.trim(),
      annualIncome: Number(profileIncome) || 0,
      emergencyContact: profileEmergency.trim(),
      rentalHistory,
    });
  };

  const handleAddRentalHistory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!histAddress.trim() || !histLandlord.trim()) return;
    const nextItem: RentalHistoryItem = {
      id: `rh_${Date.now().toString(36)}`,
      address: histAddress.trim(),
      landlordName: histLandlord.trim(),
      period: histPeriod.trim() || '2024 – 2026',
      monthlyRent: Number(histRent) || 0,
      notes: histNotes.trim() || undefined,
    };
    const updated = [nextItem, ...rentalHistory];
    setRentalHistory(updated);
    await updateTenantProfile({ rentalHistory: updated });
    setHistAddress('');
    setHistLandlord('');
    setHistPeriod('');
    setHistNotes('');
    setHistoryModalOpen(false);
  };

  const handleRemoveRentalHistory = async (id: string) => {
    const updated = rentalHistory.filter((item) => item.id !== id);
    setRentalHistory(updated);
    await updateTenantProfile({ rentalHistory: updated });
  };

  const visibleNotifications = useMemo(() => {
    if (notifFilter === 'UNREAD') return myNotifications.filter((n) => !n.isRead);
    return myNotifications;
  }, [myNotifications, notifFilter]);

  const AuthGateCard = ({ sectionTitle }: { sectionTitle: string }) => (
    <div className="bg-white border border-slate-200 rounded-lg px-6 py-12 text-center">
      <Lock className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
      <h3 className="text-base font-semibold text-slate-900">Sign in to view {sectionTitle}</h3>
      <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
        Your profile, bookings, and rental agreements are securely stored in Firebase for your account.
      </p>
      <div className="mt-5 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => openAuthModal('signin')}
          className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => openAuthModal('signup')}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
        >
          Create Account
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricBlock
          label="Available Residences"
          value={properties.filter((p) => p.status === 'APPROVED').length}
          subtext="Verified rental listings"
        />
        <MetricBlock
          label="My Bookings"
          value={myApplications.length}
          subtext={
            isAuthenticated
              ? `${
                  myApplications.filter(
                    (a) => a.status === 'PENDING' || a.status === 'UNDER_REVIEW'
                  ).length
                } active in review`
              : 'Sign in to view bookings'
          }
        />
        <MetricBlock
          label="Rental Agreements"
          value={myAgreements.length}
          subtext={
            isAuthenticated
              ? `${myAgreements.filter((a) => a.status === 'PENDING_SIGNATURE').length} awaiting signature`
              : 'Sign in to view leases'
          }
        />
        <MetricBlock
          label="Unread Alerts"
          value={unreadNotifCount}
          subtext={isAuthenticated ? `${myNotifications.length} total alerts` : 'Account notifications'}
        />
      </div>

      {/* 1. PROPERTY SEARCH */}
      {activeTab === 'search' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Property Search</h2>
              <p className="text-sm text-slate-500">
                Explore verified rental properties, inspect floor specifications, and book online.
              </p>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              Showing {availableProperties.length} available residences
            </span>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label htmlFor="tenant-search" className="block text-xs font-medium text-slate-600 mb-1">
                Location or Keyword
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="tenant-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Neighborhood, city, or street..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenant-type" className="block text-xs font-medium text-slate-600 mb-1">
                Property Type
              </label>
              <select
                id="tenant-type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'ALL' | PropertyType)}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="ALL">All Types</option>
                <option value="Apartment">Apartment</option>
                <option value="Loft">Loft</option>
                <option value="Townhouse">Townhouse</option>
                <option value="Penthouse">Penthouse</option>
                <option value="Studio">Studio</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenant-beds" className="block text-xs font-medium text-slate-600 mb-1">
                Bedrooms
              </label>
              <select
                id="tenant-beds"
                value={minBeds}
                onChange={(e) => setMinBeds(Number(e.target.value))}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value={0}>Any Bedrooms</option>
                <option value={1}>1+ Bedrooms</option>
                <option value={2}>2+ Bedrooms</option>
                <option value={3}>3+ Bedrooms</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenant-max-rent" className="block text-xs font-medium text-slate-600 mb-1">
                Max Rent ({formatCurrency(maxRent)})
              </label>
              <input
                id="tenant-max-rent"
                type="range"
                min={2500}
                max={12000}
                step={250}
                value={maxRent}
                onChange={(e) => setMaxRent(Number(e.target.value))}
                className="w-full accent-teal-700 h-9"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="tenant-sort" className="block text-xs font-medium text-slate-600 mb-1">
                Sort Order
              </label>
              <select
                id="tenant-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'rent_asc' | 'rent_desc')}
                className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="newest">Newest Listed</option>
                <option value="rent_asc">Rent: Low to High</option>
                <option value="rent_desc">Rent: High to Low</option>
              </select>
            </div>
          </div>

          {availableProperties.length === 0 ? (
            <EmptyState
              title="No matching residences found"
              description="Adjust your maximum rent or bedroom filters to view available listings."
              actionLabel="Reset Filters"
              onAction={() => {
                setSearchQuery('');
                setTypeFilter('ALL');
                setMinBeds(0);
                setMaxRent(12000);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {availableProperties.map((prop) => {
                const manager = users.find((u) => u.id === prop.managerId);
                const hasApplied = myApplications.some(
                  (a) => a.propertyId === prop.id && a.status !== 'WITHDRAWN'
                );
                return (
                  <article
                    key={prop.id}
                    className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] overflow-hidden border-b border-slate-200 bg-slate-100">
                      <PropertyImage
                        src={prop.imageUrl}
                        alt={prop.title}
                        title={prop.title}
                        className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-200"
                      />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="text-base font-semibold text-slate-900 leading-snug">
                            {prop.title}
                          </h3>
                          <span className="text-base font-semibold font-mono tabular-nums text-slate-900 whitespace-nowrap shrink-0">
                            {formatCurrency(prop.monthlyRent)}
                            <span className="text-xs font-normal text-slate-500">/mo</span>
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate">
                            {prop.address}, {prop.neighborhood} · {prop.city}
                          </span>
                        </div>

                        <div className="mt-2.5 text-xs text-slate-600 tabular-nums">
                          {prop.propertyType} · {prop.bedrooms} Bed · {prop.bathrooms} Bath ·{' '}
                          {prop.sqft.toLocaleString()} sq ft
                        </div>

                        <p className="mt-2.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                          {prop.description}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500 truncate">
                          Listed by {prop.managerName || manager?.name || 'Manager'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openPropertyDetail(prop, false)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            disabled={hasApplied}
                            onClick={() => openPropertyDetail(prop, true)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-600 rounded-md transition-colors whitespace-nowrap"
                          >
                            {hasApplied ? 'Booked' : 'Book Rental'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. MY BOOKINGS / APPLICATIONS */}
      {activeTab === 'applications' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">My Bookings & Applications</h2>
              <p className="text-sm text-slate-500">
                Track all rental bookings saved to your Firebase account.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange('search')}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Browse Properties
            </button>
          </div>

          {!isAuthenticated ? (
            <AuthGateCard sectionTitle="Your Bookings" />
          ) : myApplications.length === 0 ? (
            <EmptyState
              title="No bookings submitted yet"
              description="Search available residences and book a rental property to track your application status here."
              actionLabel="Explore Rentals"
              onAction={() => onTabChange('search')}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {myApplications.map((app) => {
                const prop = properties.find((p) => p.id === app.propertyId);
                const manager = users.find((u) => u.id === app.managerId);
                return (
                  <div
                    key={app.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      {prop && (
                        <div className="w-20 h-16 rounded-md overflow-hidden border border-slate-200 shrink-0 hidden sm:block">
                          <PropertyImage src={prop.imageUrl} alt={prop.title} title={prop.title} />
                        </div>
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-base font-semibold text-slate-900">
                            {app.propertyTitle ?? prop?.title ?? 'Property'}
                          </h3>
                          <StatusText status={app.status} />
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums flex flex-wrap items-center gap-2">
                          <span>{app.propertyAddress ?? prop?.address}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-800">
                            {formatCurrency(app.monthlyRent ?? prop?.monthlyRent ?? 0)}/mo
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Desired Move-In: {formatDateShort(app.moveInDate)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{app.leaseTermMonths} month lease</span>
                        </div>
                        {app.managerNote && (
                          <p className="text-xs text-slate-700 pt-1">
                            Manager note: {app.managerNote}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {manager && (
                        <button
                          type="button"
                          onClick={() => {
                            setMessagePartnerId(manager.id);
                            onTabChange('messages');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Message Manager</span>
                        </button>
                      )}
                      {(app.status === 'PENDING' || app.status === 'UNDER_REVIEW') && (
                        <button
                          type="button"
                          onClick={() => withdrawApplication(app.id)}
                          className="px-3 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Withdraw
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. AGREEMENT MANAGEMENT */}
      {activeTab === 'agreements' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Agreement Management</h2>
            <p className="text-sm text-slate-500">
              Review lease terms, sign pending rental agreements, or request lease renewals.
            </p>
          </div>

          {!isAuthenticated ? (
            <AuthGateCard sectionTitle="Rental Agreements" />
          ) : myAgreements.length === 0 ? (
            <EmptyState
              title="No rental agreements assigned"
              description="Once a property manager approves your booking and issues a lease, it will appear here for signature."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {myAgreements.map((agr) => {
                const prop = properties.find((p) => p.id === agr.propertyId);
                const manager = users.find((u) => u.id === agr.managerId);
                return (
                  <div key={agr.id} className="p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <h3 className="text-lg font-semibold text-slate-900">
                            {agr.propertyTitle ?? prop?.title ?? 'Rental Property'}
                          </h3>
                          <StatusText status={agr.status} />
                        </div>
                        <div className="text-xs text-slate-500 mt-1 tabular-nums">
                          {prop?.address} · Managed by {agr.managerName ?? manager?.name ?? 'Manager'}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                          {formatCurrency(agr.monthlyRent)}/mo
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          Security Deposit: {formatCurrency(agr.securityDeposit)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-xs">
                      <div>
                        <div className="text-slate-500">Lease Period</div>
                        <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                          {formatDateShort(agr.startDate)} – {formatDateShort(agr.endDate)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Agreement ID</div>
                        <div className="font-mono text-slate-900 mt-0.5">{agr.id}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Signature Timestamp</div>
                        <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                          {agr.tenantSignedAt
                            ? formatDateTime(agr.tenantSignedAt)
                            : 'Awaiting tenant signature'}
                        </div>
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-slate-500 mb-1">Lease Terms</div>
                      <p className="text-sm text-slate-700 leading-relaxed">{agr.terms}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      {manager && (
                        <button
                          type="button"
                          onClick={() => {
                            setMessagePartnerId(manager.id);
                            onTabChange('messages');
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Contact Manager</span>
                        </button>
                      )}
                      {agr.status === 'PENDING_SIGNATURE' && (
                        <button
                          type="button"
                          onClick={() => signAgreement(agr.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>Sign & Accept Agreement</span>
                        </button>
                      )}
                      {agr.status === 'ACTIVE' && (
                        <>
                          <button
                            type="button"
                            onClick={() => requestAgreementAction(agr.id, 'RENEWAL_REQUESTED')}
                            className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
                          >
                            Request Renewal
                          </button>
                          <button
                            type="button"
                            onClick={() => requestAgreementAction(agr.id, 'TERMINATED')}
                            className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            Terminate Lease
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 4. PROFILE OVERVIEW */}
      {activeTab === 'profile' && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Profile & Rental History</h2>
            <p className="text-sm text-slate-500">
              Maintain your personal profile, employment income, and verified past residences in Firebase.
            </p>
          </div>

          {!isAuthenticated ? (
            <AuthGateCard sectionTitle="Your Profile" />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleProfileSave}
                className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-200">
                  Personal Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700">
                      Full Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-email" className="block text-sm font-medium text-slate-700">
                      Email Address
                    </label>
                    <input
                      id="prof-email"
                      type="email"
                      required
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-700">
                      Phone Number
                    </label>
                    <input
                      id="prof-phone"
                      type="text"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-occ" className="block text-sm font-medium text-slate-700">
                      Occupation
                    </label>
                    <input
                      id="prof-occ"
                      type="text"
                      value={profileOccupation}
                      onChange={(e) => setProfileOccupation(e.target.value)}
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-inc" className="block text-sm font-medium text-slate-700">
                      Annual Income (USD)
                    </label>
                    <input
                      id="prof-inc"
                      type="number"
                      value={profileIncome}
                      onChange={(e) => setProfileIncome(Number(e.target.value))}
                      className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                  <div>
                    <label htmlFor="prof-emg" className="block text-sm font-medium text-slate-700">
                      Emergency Contact
                    </label>
                    <input
                      id="prof-emg"
                      type="text"
                      value={profileEmergency}
                      onChange={(e) => setProfileEmergency(e.target.value)}
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                  >
                    Save Profile
                  </button>
                </div>
              </form>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <h3 className="text-base font-semibold text-slate-900">Rental History</h3>
                  <button
                    type="button"
                    onClick={() => setHistoryModalOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Residence</span>
                  </button>
                </div>

                {rentalHistory.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    No past residences recorded yet. Add your prior rental history to strengthen bookings.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {rentalHistory.map((item) => (
                      <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900">{item.address}</div>
                          <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {item.landlordName} · {item.period} · {formatCurrency(item.monthlyRent)}/mo
                          </div>
                          {item.notes && <p className="text-xs text-slate-600 mt-1">{item.notes}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveRentalHistory(item.id)}
                          aria-label={`Remove ${item.address}`}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 5. NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Notifications</h2>
              <p className="text-sm text-slate-500">
                Updates on bookings, lease agreements, and property manager replies.
              </p>
            </div>
            {isAuthenticated && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setNotifFilter('ALL')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      notifFilter === 'ALL'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All ({myNotifications.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifFilter('UNREAD')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      notifFilter === 'UNREAD'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Unread ({unreadNotifCount})
                  </button>
                </div>
                {unreadNotifCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark All Read</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {!isAuthenticated ? (
            <AuthGateCard sectionTitle="Notifications" />
          ) : visibleNotifications.length === 0 ? (
            <EmptyState
              title="You are all caught up"
              description="New notifications for booking updates, lease signatures, and messages will appear here."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {visibleNotifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    notif.isRead ? 'bg-white' : 'bg-teal-50/35'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Bell
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        notif.isRead ? 'text-slate-400' : 'text-teal-700'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{notif.title}</span>
                        <span className="text-xs text-slate-400">·</span>
                        <span className="text-xs text-slate-500 capitalize">
                          {notif.category.toLowerCase()}
                        </span>
                        {!notif.isRead && (
                          <span className="text-xs font-medium text-teal-700">· Unread</span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5">{notif.message}</p>
                      <div className="text-xs text-slate-400 mt-1 tabular-nums">
                        {formatDateTime(notif.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {notif.targetTab && (
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(notif.id);
                          onTabChange(notif.targetTab as TenantTab);
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                      >
                        Open
                      </button>
                    )}
                    {!notif.isRead && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(notif.id)}
                        aria-label="Mark notification read"
                        className="p-1.5 text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6. MESSAGES */}
      {activeTab === 'messages' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Manager Messages</h2>
            <p className="text-sm text-slate-500">
              Communicate directly with property managers regarding tours, bookings, and leases.
            </p>
          </div>
          {!isAuthenticated ? (
            <AuthGateCard sectionTitle="Messages" />
          ) : (
            <MessagingView partnerRoleFilter="PROPERTY_MANAGER" initialPartnerId={messagePartnerId} />
          )}
        </section>
      )}

      {/* Property Details & Booking Modal */}
      <Modal
        open={Boolean(selectedProperty)}
        onClose={() => {
          setSelectedProperty(null);
          setShowApplyForm(false);
        }}
        title={selectedProperty?.title ?? 'Property Details'}
        subtitle={
          selectedProperty
            ? `${selectedProperty.address}, ${selectedProperty.neighborhood} · ${selectedProperty.city}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {selectedProperty && (() => {
          const manager = users.find((u) => u.id === selectedProperty.managerId);
          return (
            <div className="space-y-5">
              <div className="aspect-[16/9] rounded-lg overflow-hidden border border-slate-200">
                <PropertyImage
                  src={selectedProperty.imageUrl}
                  alt={selectedProperty.title}
                  title={selectedProperty.title}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="text-sm text-slate-600 tabular-nums">
                  {selectedProperty.propertyType} · {selectedProperty.bedrooms} Bed ·{' '}
                  {selectedProperty.bathrooms} Bath · {selectedProperty.sqft.toLocaleString()} sq ft
                </div>
                <div className="text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {formatCurrency(selectedProperty.monthlyRent)}/mo
                </div>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {selectedProperty.description}
              </p>

              <div className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">Amenities: </span>
                {selectedProperty.amenities.join(' · ')}
              </div>

              {!showApplyForm ? (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500">
                    Managed by{' '}
                    <strong className="text-slate-800">
                      {selectedProperty.managerName || manager?.name || 'Manager'}
                    </strong>
                  </div>
                  <div className="flex items-center gap-2">
                    {manager && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isAuthenticated) {
                            openAuthModal('signin', 'Sign in to message this property manager.');
                            return;
                          }
                          setSelectedProperty(null);
                          setMessagePartnerId(manager.id);
                          onTabChange('messages');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Message Manager</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!isAuthenticated) {
                          openAuthModal(
                            'signin',
                            `Sign in or create an account before booking ${selectedProperty.title}.`
                          );
                          return;
                        }
                        setShowApplyForm(true);
                      }}
                      className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                    >
                      {isAuthenticated ? 'Book This Property' : 'Sign In to Book'}
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleApplySubmit}
                  className="pt-4 border-t border-slate-200 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-slate-900">
                      Property Booking Submission
                    </h4>
                    <span className="text-xs text-slate-500">
                      Booking as {currentUser?.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="app-movein" className="block text-xs font-medium text-slate-700">
                        Desired Move-In Date
                      </label>
                      <input
                        id="app-movein"
                        type="date"
                        required
                        value={appMoveIn}
                        onChange={(e) => setAppMoveIn(e.target.value)}
                        className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-term" className="block text-xs font-medium text-slate-700">
                        Lease Term (Months)
                      </label>
                      <select
                        id="app-term"
                        value={appTerm}
                        onChange={(e) => setAppTerm(Number(e.target.value))}
                        className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
                      >
                        <option value={6}>6 Months</option>
                        <option value={12}>12 Months</option>
                        <option value={24}>24 Months</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="app-income" className="block text-xs font-medium text-slate-700">
                        Gross Monthly Income (USD)
                      </label>
                      <input
                        id="app-income"
                        type="number"
                        required
                        min={500}
                        value={appIncome}
                        onChange={(e) => setAppIncome(Number(e.target.value))}
                        className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-occ" className="block text-xs font-medium text-slate-700">
                        Number of Occupants
                      </label>
                      <input
                        id="app-occ"
                        type="number"
                        min={1}
                        max={8}
                        value={appOccupants}
                        onChange={(e) => setAppOccupants(Number(e.target.value))}
                        className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="app-msg" className="block text-xs font-medium text-slate-700">
                      Booking Notes & Employment Details
                    </label>
                    <textarea
                      id="app-msg"
                      rows={3}
                      required
                      value={appMessage}
                      onChange={(e) => setAppMessage(e.target.value)}
                      placeholder="Introduce yourself, household details, and preferred move-in timeline..."
                      className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setShowApplyForm(false)}
                      className="px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={bookingSubmitting}
                      className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg"
                    >
                      {bookingSubmitting ? 'Saving Booking...' : 'Confirm Booking'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Add Rental History Modal */}
      <Modal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title="Add Prior Residence"
        subtitle="Include previous landlord reference details for rental bookings."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddRentalHistory} className="space-y-4">
          <div>
            <label htmlFor="rh-addr" className="block text-sm font-medium text-slate-700">
              Residence Address
            </label>
            <input
              id="rh-addr"
              type="text"
              required
              value={histAddress}
              onChange={(e) => setHistAddress(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <div>
            <label htmlFor="rh-ll" className="block text-sm font-medium text-slate-700">
              Landlord / Management Company
            </label>
            <input
              id="rh-ll"
              type="text"
              required
              value={histLandlord}
              onChange={(e) => setHistLandlord(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="rh-per" className="block text-sm font-medium text-slate-700">
                Residency Period
              </label>
              <input
                id="rh-per"
                type="text"
                value={histPeriod}
                onChange={(e) => setHistPeriod(e.target.value)}
                placeholder="Jan 2024 – Dec 2025"
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div>
              <label htmlFor="rh-rent" className="block text-sm font-medium text-slate-700">
                Monthly Rent (USD)
              </label>
              <input
                id="rh-rent"
                type="number"
                value={histRent}
                onChange={(e) => setHistRent(Number(e.target.value))}
                className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>
          <div>
            <label htmlFor="rh-notes" className="block text-sm font-medium text-slate-700">
              Notes (Optional)
            </label>
            <input
              id="rh-notes"
              type="text"
              value={histNotes}
              onChange={(e) => setHistNotes(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setHistoryModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Save Residence
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
