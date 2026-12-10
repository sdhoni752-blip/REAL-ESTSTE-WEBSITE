import React, { useMemo, useState } from 'react';
import { FileText, MessageSquare, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useRealEstate } from '../../store/realEstateStore';
import { PROPERTY_IMAGE_PRESETS } from '../../store/seedData';
import {
  ApplicationStatus,
  Property,
  PropertyType,
  RentalApplication,
} from '../../types/realestate';
import { MessagingView } from '../shared/MessagingView';
import { BarComparisonChart, PortfolioBreakdownChart } from '../ui/Charts';
import {
  EmptyState,
  MetricBlock,
  Modal,
  PropertyImage,
  StatusText,
  formatCurrency,
  formatDateShort,
} from '../ui/Primitives';

export type ManagerTab = 'listings' | 'agreements' | 'messages' | 'applications' | 'analytics';

export function PropertyManagerDashboard({
  activeTab,
  onTabChange,
  openNewListingSignal,
}: {
  activeTab: ManagerTab;
  onTabChange: (tab: ManagerTab) => void;
  openNewListingSignal: number;
}) {
  const {
    users,
    properties,
    applications,
    agreements,
    settings,
    currentUser,
    createProperty,
    updateProperty,
    deleteProperty,
    updateApplicationStatus,
    createAgreement,
    updateAgreementStatus,
  } = useRealEstate();

  const isAdmin = currentUser?.role === 'ADMIN';

  const myProperties = useMemo(
    () =>
      currentUser
        ? isAdmin
          ? properties
          : properties.filter((p) => p.managerId === currentUser.id)
        : [],
    [properties, currentUser, isAdmin]
  );

  const myApplications = useMemo(
    () =>
      currentUser
        ? isAdmin
          ? applications
          : applications.filter((a) => a.managerId === currentUser.id)
        : [],
    [applications, currentUser, isAdmin]
  );

  const myAgreements = useMemo(
    () =>
      currentUser
        ? isAdmin
          ? agreements
          : agreements.filter((ag) => ag.managerId === currentUser.id)
        : [],
    [agreements, currentUser, isAdmin]
  );

  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [deletePropTarget, setDeletePropTarget] = useState<Property | null>(null);

  const [propTitle, setPropTitle] = useState('');
  const [propAddress, setPropAddress] = useState('');
  const [propCity, setPropCity] = useState('');
  const [propNeighborhood, setPropNeighborhood] = useState('');
  const [propType, setPropType] = useState<PropertyType>('Apartment');
  const [propBeds, setPropBeds] = useState(2);
  const [propBaths, setPropBaths] = useState(2);
  const [propSqft, setPropSqft] = useState(1250);
  const [propRent, setPropRent] = useState(4200);
  const [propDesc, setPropDesc] = useState('');
  const [propAmenities, setPropAmenities] = useState('In-Unit Laundry, Central Climate');
  const [propImage, setPropImage] = useState(PROPERTY_IMAGE_PRESETS[0].url);

  const [listingSearch, setListingSearch] = useState('');
  const [appFilter, setAppFilter] = useState<'ALL' | ApplicationStatus>('ALL');
  const [inspectApp, setInspectApp] = useState<RentalApplication | null>(null);
  const [managerNote, setManagerNote] = useState('');
  const [messagePartnerId, setMessagePartnerId] = useState<string | null>(null);

  const [agreementModalOpen, setAgreementModalOpen] = useState(false);
  const [agrPropertyId, setAgrPropertyId] = useState('');
  const [agrTenantId, setAgrTenantId] = useState('');
  const [agrApplicationId, setAgrApplicationId] = useState<string | undefined>(undefined);
  const [agrStartDate, setAgrStartDate] = useState('2027-01-15');
  const [agrEndDate, setAgrEndDate] = useState('2028-01-14');
  const [agrMonthlyRent, setAgrMonthlyRent] = useState(4500);
  const [agrDeposit, setAgrDeposit] = useState(4500);
  const [agrTerms, setAgrTerms] = useState(
    '12-month fixed residential lease. Rent due on the 1st of each calendar month. Tenant maintains renters insurance and utilities; property manager covers structural and HVAC maintenance.'
  );
  const [agrSendImmediately, setAgrSendImmediately] = useState(true);

  React.useEffect(() => {
    if (openNewListingSignal > 0) {
      openCreateProperty();
    }
  }, [openNewListingSignal]);

  const openCreateProperty = () => {
    setEditingProperty(null);
    setPropTitle('');
    setPropAddress('');
    setPropCity('New York, NY');
    setPropNeighborhood('');
    setPropType('Apartment');
    setPropBeds(2);
    setPropBaths(2);
    setPropSqft(1250);
    setPropRent(4200);
    setPropDesc('');
    setPropAmenities('In-Unit Laundry, Elevator, Climate Control');
    setPropImage(PROPERTY_IMAGE_PRESETS[0].url);
    setPropertyModalOpen(true);
  };

  const openEditProperty = (prop: Property) => {
    setEditingProperty(prop);
    setPropTitle(prop.title);
    setPropAddress(prop.address);
    setPropCity(prop.city);
    setPropNeighborhood(prop.neighborhood);
    setPropType(prop.propertyType);
    setPropBeds(prop.bedrooms);
    setPropBaths(prop.bathrooms);
    setPropSqft(prop.sqft);
    setPropRent(prop.monthlyRent);
    setPropDesc(prop.description);
    setPropAmenities(prop.amenities.join(', '));
    setPropImage(prop.imageUrl);
    setPropertyModalOpen(true);
  };

  const handleSaveProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propTitle.trim() || !propAddress.trim()) return;
    const amenitiesList = propAmenities
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingProperty) {
      await updateProperty(editingProperty.id, {
        title: propTitle.trim(),
        address: propAddress.trim(),
        city: propCity.trim(),
        neighborhood: propNeighborhood.trim() || 'Downtown',
        propertyType: propType,
        bedrooms: Number(propBeds) || 1,
        bathrooms: Number(propBaths) || 1,
        sqft: Number(propSqft) || 800,
        monthlyRent: Number(propRent) || 2000,
        description: propDesc.trim(),
        amenities: amenitiesList,
        imageUrl: propImage,
      });
    } else {
      await createProperty({
        title: propTitle.trim(),
        address: propAddress.trim(),
        city: propCity.trim(),
        neighborhood: propNeighborhood.trim() || 'Downtown',
        propertyType: propType,
        bedrooms: Number(propBeds) || 1,
        bathrooms: Number(propBaths) || 1,
        sqft: Number(propSqft) || 800,
        monthlyRent: Number(propRent) || 2000,
        description: propDesc.trim(),
        amenities: amenitiesList,
        imageUrl: propImage,
      });
    }
    setPropertyModalOpen(false);
  };

  const openAgreementDraftModal = (opts?: {
    propertyId?: string;
    tenantId?: string;
    applicationId?: string;
    rent?: number;
  }) => {
    const defaultProp =
      (opts?.propertyId && myProperties.find((p) => p.id === opts.propertyId)) || myProperties[0];
    const tenants = users.filter((u) => u.role === 'TENANT');
    const rent = opts?.rent ?? defaultProp?.monthlyRent ?? 4000;

    setAgrPropertyId(defaultProp?.id ?? '');
    setAgrTenantId(opts?.tenantId ?? tenants[0]?.id ?? '');
    setAgrApplicationId(opts?.applicationId);
    setAgrMonthlyRent(rent);
    setAgrDeposit(rent * settings.defaultDepositMonths);
    setAgrSendImmediately(true);
    setAgreementModalOpen(true);
  };

  const handleSaveAgreement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agrPropertyId || !agrTenantId) return;
    await createAgreement({
      propertyId: agrPropertyId,
      tenantId: agrTenantId,
      applicationId: agrApplicationId,
      startDate: agrStartDate,
      endDate: agrEndDate,
      monthlyRent: Number(agrMonthlyRent) || 0,
      securityDeposit: Number(agrDeposit) || 0,
      terms: agrTerms.trim(),
      sendImmediately: agrSendImmediately,
    });
    setAgreementModalOpen(false);
  };

  const filteredMyProperties = useMemo(() => {
    if (!listingSearch.trim()) return myProperties;
    const q = listingSearch.toLowerCase();
    return myProperties.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
    );
  }, [myProperties, listingSearch]);

  const filteredApplications = useMemo(() => {
    if (appFilter === 'ALL') return myApplications;
    return myApplications.filter((a) => a.status === appFilter);
  }, [myApplications, appFilter]);

  const activeLeases = myAgreements.filter((a) => a.status === 'ACTIVE');
  const contractedRent = activeLeases.reduce((s, a) => s + a.monthlyRent, 0);
  const totalViews = myProperties.reduce((s, p) => s + p.viewsCount, 0);
  const pendingAppsCount = myApplications.filter(
    (a) => a.status === 'PENDING' || a.status === 'UNDER_REVIEW'
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricBlock
          label="My Managed Properties"
          value={myProperties.length}
          subtext={`${myProperties.filter((p) => p.status === 'APPROVED').length} published · ${
            myProperties.filter((p) => p.status === 'PENDING').length
          } pending review`}
        />
        <MetricBlock
          label="Open Bookings"
          value={pendingAppsCount}
          subtext={`${myApplications.length} total bookings`}
        />
        <MetricBlock
          label="Active Rental Agreements"
          value={activeLeases.length}
          subtext={`${formatCurrency(contractedRent)}/mo portfolio rent`}
        />
        <MetricBlock
          label="Listing Engagement"
          value={totalViews.toLocaleString()}
          subtext={`${myProperties.reduce((s, p) => s + p.inquiriesCount, 0)} tenant inquiries`}
        />
      </div>

      {activeTab === 'listings' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Property Listings</h2>
              <p className="text-sm text-slate-500">
                Create, edit, and monitor properties in your managed portfolio.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateProperty}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Listing</span>
            </button>
          </div>

          {myProperties.length === 0 ? (
            <EmptyState
              title="No properties listed yet"
              description="Publish your first rental property to Firestore to begin receiving tenant bookings."
              actionLabel="Create First Listing"
              onAction={openCreateProperty}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={listingSearch}
                    onChange={(e) => setListingSearch(e.target.value)}
                    placeholder="Filter your properties..."
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {filteredMyProperties.length} listings
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Property</th>
                      <th className="py-3 px-4">Specs</th>
                      <th className="py-3 px-4 text-right">Monthly Rent</th>
                      <th className="py-3 px-4 text-right">Views</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredMyProperties.map((prop) => (
                      <tr key={prop.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 rounded overflow-hidden border border-slate-200 shrink-0">
                              <PropertyImage src={prop.imageUrl} alt={prop.title} title={prop.title} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 truncate max-w-[230px]">
                                {prop.title}
                              </div>
                              <div className="text-xs text-slate-500 truncate max-w-[230px]">
                                {prop.address} · {prop.city}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                          {prop.bedrooms} Bd · {prop.bathrooms} Ba · {prop.sqft.toLocaleString()} sf
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatCurrency(prop.monthlyRent)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {prop.viewsCount}
                        </td>
                        <td className="py-3 px-4">
                          <StatusText status={prop.status} />
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProperty(prop)}
                              aria-label={`Edit ${prop.title}`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletePropTarget(prop)}
                              aria-label={`Delete ${prop.title}`}
                              className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'agreements' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Rental Agreements</h2>
              <p className="text-sm text-slate-500">
                Draft leases, issue agreements for tenant signature, and manage renewals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openAgreementDraftModal()}
              disabled={myProperties.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Draft Agreement</span>
            </button>
          </div>

          {myAgreements.length === 0 ? (
            <EmptyState
              title="No rental agreements yet"
              description="Draft a lease agreement for an approved tenant booking or one of your properties."
              actionLabel={myProperties.length > 0 ? 'Draft First Agreement' : undefined}
              onAction={myProperties.length > 0 ? () => openAgreementDraftModal() : undefined}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {myAgreements.map((agr) => {
                const prop = properties.find((p) => p.id === agr.propertyId);
                const tenant = users.find((u) => u.id === agr.tenantId);
                return (
                  <div
                    key={agr.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-base font-semibold text-slate-900">
                          {agr.propertyTitle ?? prop?.title ?? 'Property'}
                        </h3>
                        <StatusText status={agr.status} />
                      </div>
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 tabular-nums">
                        <span>Tenant: {agr.tenantName ?? tenant?.name ?? 'Tenant'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Term: {formatDateShort(agr.startDate)} – {formatDateShort(agr.endDate)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-slate-900">
                          {formatCurrency(agr.monthlyRent)}/mo
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Deposit: {formatCurrency(agr.securityDeposit)}</span>
                      </div>
                      <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                        {agr.terms}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {agr.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => updateAgreementStatus(agr.id, 'PENDING_SIGNATURE')}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Send to Tenant
                        </button>
                      )}
                      {agr.status === 'RENEWAL_REQUESTED' && (
                        <button
                          type="button"
                          onClick={() => updateAgreementStatus(agr.id, 'ACTIVE')}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Approve Renewal
                        </button>
                      )}
                      {agr.status !== 'TERMINATED' && (
                        <button
                          type="button"
                          onClick={() => updateAgreementStatus(agr.id, 'TERMINATED')}
                          className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Terminate
                        </button>
                      )}
                      {tenant && (
                        <button
                          type="button"
                          onClick={() => {
                            setMessagePartnerId(tenant.id);
                            onTabChange('messages');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Message Tenant</span>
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

      {activeTab === 'messages' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Tenant Communication</h2>
            <p className="text-sm text-slate-500">
              Send messages to tenants, coordinate tours, and review conversation history.
            </p>
          </div>
          <MessagingView partnerRoleFilter="TENANT" initialPartnerId={messagePartnerId} />
        </section>
      )}

      {activeTab === 'applications' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Booking & Application Queue</h2>
              <p className="text-sm text-slate-500">
                Evaluate incoming tenant bookings stored in Firestore and approve leases.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                ['ALL', 'PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'WITHDRAWN'] as const
              ).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setAppFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    appFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st.replace('_', ' ').toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {filteredApplications.length === 0 ? (
            <EmptyState
              title="No bookings in this queue"
              description="Bookings submitted by tenants for your properties will appear here."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Applicant</th>
                      <th className="py-3 px-4">Property</th>
                      <th className="py-3 px-4">Move-In & Term</th>
                      <th className="py-3 px-4 text-right">Monthly Income</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredApplications.map((app) => {
                      const prop = properties.find((p) => p.id === app.propertyId);
                      const tenant = users.find((u) => u.id === app.tenantId);
                      const existingAgreement = agreements.find(
                        (ag) => ag.applicationId === app.id
                      );
                      return (
                        <tr key={app.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">
                              {app.tenantName ?? tenant?.name ?? 'Tenant'}
                            </div>
                            <div className="text-xs text-slate-500">
                              {app.tenantEmail ?? tenant?.email}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-800">
                              {app.propertyTitle ?? prop?.title}
                            </div>
                            <div className="text-xs text-slate-500">
                              {formatCurrency(app.monthlyRent ?? prop?.monthlyRent ?? 0)}/mo
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatDateShort(app.moveInDate)} · {app.leaseTermMonths} mos
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                            {formatCurrency(app.monthlyIncome)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusText status={app.status} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setInspectApp(app);
                                  setManagerNote(app.managerNote ?? '');
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                              >
                                Review
                              </button>
                              {app.status === 'APPROVED' && !existingAgreement && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openAgreementDraftModal({
                                      propertyId: app.propertyId,
                                      tenantId: app.tenantId,
                                      applicationId: app.id,
                                      rent: prop?.monthlyRent ?? app.monthlyRent,
                                    })
                                  }
                                  className="px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors"
                                >
                                  Draft Lease
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'analytics' && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Listing Analytics</h2>
            <p className="text-sm text-slate-500">
              Performance metrics across property views, tenant inquiries, and bookings.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BarComparisonChart
              title="Property Views vs. Inquiries"
              subtitle="Engagement performance across your managed properties"
              primaryLabel="Listing Views"
              secondaryLabel="Tenant Inquiries (x10 scale)"
              data={(myProperties.length > 0 ? myProperties : properties.slice(0, 5))
                .slice(0, 6)
                .map((p) => ({
                  label: p.neighborhood || p.title.split(' ')[0],
                  value: p.viewsCount,
                  secondaryValue: p.inquiriesCount * 10,
                }))}
            />

            <PortfolioBreakdownChart
              title="Managed Portfolio Status"
              subtitle="Availability and approval breakdown for your listings"
              segments={[
                {
                  label: 'Approved & Available',
                  count: myProperties.filter((p) => p.status === 'APPROVED').length,
                  colorClass: 'bg-emerald-600',
                  strokeColor: '#059669',
                },
                {
                  label: 'Leased / Rented',
                  count: myProperties.filter((p) => p.status === 'RENTED').length,
                  colorClass: 'bg-teal-700',
                  strokeColor: '#0F766E',
                },
                {
                  label: 'Pending Admin Approval',
                  count: myProperties.filter((p) => p.status === 'PENDING').length,
                  colorClass: 'bg-amber-600',
                  strokeColor: '#D97706',
                },
                {
                  label: 'Rejected',
                  count: myProperties.filter((p) => p.status === 'REJECTED').length,
                  colorClass: 'bg-red-600',
                  strokeColor: '#DC2626',
                },
              ]}
            />
          </div>
        </section>
      )}

      {/* Create / Edit Property Modal */}
      <Modal
        open={propertyModalOpen}
        onClose={() => setPropertyModalOpen(false)}
        title={editingProperty ? 'Update Property Listing' : 'Create New Property Listing'}
        subtitle={
          settings.autoApproveListings
            ? 'Auto-approve is enabled: listings publish immediately.'
            : 'New listings are saved to Firestore and submitted for admin approval.'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveProperty} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prop-title" className="block text-sm font-medium text-slate-700">
                Listing Title
              </label>
              <input
                id="prop-title"
                type="text"
                required
                value={propTitle}
                onChange={(e) => setPropTitle(e.target.value)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div>
              <label htmlFor="prop-address" className="block text-sm font-medium text-slate-700">
                Street Address
              </label>
              <input
                id="prop-address"
                type="text"
                required
                value={propAddress}
                onChange={(e) => setPropAddress(e.target.value)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prop-city" className="block text-sm font-medium text-slate-700">
                  City / State
                </label>
                <input
                  id="prop-city"
                  type="text"
                  required
                  value={propCity}
                  onChange={(e) => setPropCity(e.target.value)}
                  className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label htmlFor="prop-nb" className="block text-sm font-medium text-slate-700">
                  Neighborhood
                </label>
                <input
                  id="prop-nb"
                  type="text"
                  value={propNeighborhood}
                  onChange={(e) => setPropNeighborhood(e.target.value)}
                  className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prop-type" className="block text-sm font-medium text-slate-700">
                Property Type
              </label>
              <select
                id="prop-type"
                value={propType}
                onChange={(e) => setPropType(e.target.value as PropertyType)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="Apartment">Apartment</option>
                <option value="Loft">Loft</option>
                <option value="Townhouse">Townhouse</option>
                <option value="Penthouse">Penthouse</option>
                <option value="Studio">Studio</option>
              </select>
            </div>

            <div>
              <label htmlFor="prop-rent" className="block text-sm font-medium text-slate-700">
                Monthly Rent (USD)
              </label>
              <input
                id="prop-rent"
                type="number"
                required
                min={300}
                value={propRent}
                onChange={(e) => setPropRent(Number(e.target.value))}
                className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 sm:col-span-2">
              <div>
                <label htmlFor="prop-beds" className="block text-sm font-medium text-slate-700">
                  Bedrooms
                </label>
                <input
                  id="prop-beds"
                  type="number"
                  min={0}
                  value={propBeds}
                  onChange={(e) => setPropBeds(Number(e.target.value))}
                  className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label htmlFor="prop-baths" className="block text-sm font-medium text-slate-700">
                  Bathrooms
                </label>
                <input
                  id="prop-baths"
                  type="number"
                  step="0.5"
                  min={1}
                  value={propBaths}
                  onChange={(e) => setPropBaths(Number(e.target.value))}
                  className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label htmlFor="prop-sqft" className="block text-sm font-medium text-slate-700">
                  Area (sq ft)
                </label>
                <input
                  id="prop-sqft"
                  type="number"
                  min={200}
                  value={propSqft}
                  onChange={(e) => setPropSqft(Number(e.target.value))}
                  className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prop-img" className="block text-sm font-medium text-slate-700">
                Architectural Photography Preset
              </label>
              <select
                id="prop-img"
                value={propImage}
                onChange={(e) => setPropImage(e.target.value)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {PROPERTY_IMAGE_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prop-amenities" className="block text-sm font-medium text-slate-700">
                Amenities (comma-separated)
              </label>
              <input
                id="prop-amenities"
                type="text"
                value={propAmenities}
                onChange={(e) => setPropAmenities(e.target.value)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prop-desc" className="block text-sm font-medium text-slate-700">
                Property Description
              </label>
              <textarea
                id="prop-desc"
                rows={3}
                required
                value={propDesc}
                onChange={(e) => setPropDesc(e.target.value)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPropertyModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              {editingProperty ? 'Save Listing Changes' : 'Publish Listing'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Listing Modal */}
      <Modal
        open={Boolean(deletePropTarget)}
        onClose={() => setDeletePropTarget(null)}
        title="Remove Property Listing"
        maxWidth="max-w-md"
      >
        {deletePropTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Remove <strong>{deletePropTarget.title}</strong> from your listings?
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletePropTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteProperty(deletePropTarget.id);
                  setDeletePropTarget(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg"
              >
                Remove Listing
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Inspect Application Modal */}
      <Modal
        open={Boolean(inspectApp)}
        onClose={() => setInspectApp(null)}
        title="Booking Evaluation"
        subtitle="Verify applicant financial details and rental history."
        maxWidth="max-w-xl"
      >
        {inspectApp && (() => {
          const tenant = users.find((u) => u.id === inspectApp.tenantId);
          const prop = properties.find((p) => p.id === inspectApp.propertyId);
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Applicant</div>
                  <div className="font-semibold text-slate-900">
                    {inspectApp.tenantName ?? tenant?.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {inspectApp.tenantEmail ?? tenant?.email}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Property Booked</div>
                  <div className="font-semibold text-slate-900">
                    {inspectApp.propertyTitle ?? prop?.title}
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {formatCurrency(inspectApp.monthlyRent ?? prop?.monthlyRent ?? 0)}/mo
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Declared Monthly Income</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatCurrency(inspectApp.monthlyIncome)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Move-In & Occupants</div>
                  <div className="font-medium text-slate-900 tabular-nums">
                    {formatDateShort(inspectApp.moveInDate)} · {inspectApp.occupants} occupant(s)
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 mb-1">Applicant Statement</div>
                <p className="text-sm text-slate-700 leading-relaxed">{inspectApp.message}</p>
              </div>

              <div>
                <label htmlFor="mgr-app-note" className="block text-sm font-medium text-slate-700">
                  Manager Decision Note
                </label>
                <textarea
                  id="mgr-app-note"
                  rows={2}
                  value={managerNote}
                  onChange={(e) => setManagerNote(e.target.value)}
                  className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={async () => {
                    await updateApplicationStatus(inspectApp.id, 'REJECTED', managerNote);
                    setInspectApp(null);
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await updateApplicationStatus(inspectApp.id, 'UNDER_REVIEW', managerNote);
                    setInspectApp(null);
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Mark Under Review
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await updateApplicationStatus(inspectApp.id, 'APPROVED', managerNote);
                    setInspectApp(null);
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  Approve Booking
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Draft Agreement Modal */}
      <Modal
        open={agreementModalOpen}
        onClose={() => setAgreementModalOpen(false)}
        title="Draft Rental Agreement"
        subtitle={`Platform fee (${settings.platformFeePercent}%) calculated automatically.`}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveAgreement} className="space-y-4">
          <div>
            <label htmlFor="agr-prop" className="block text-sm font-medium text-slate-700">
              Property
            </label>
            <select
              id="agr-prop"
              value={agrPropertyId}
              onChange={(e) => {
                const pid = e.target.value;
                setAgrPropertyId(pid);
                const found = myProperties.find((p) => p.id === pid);
                if (found) {
                  setAgrMonthlyRent(found.monthlyRent);
                  setAgrDeposit(found.monthlyRent * settings.defaultDepositMonths);
                }
              }}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {myProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({formatCurrency(p.monthlyRent)}/mo)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="agr-tenant" className="block text-sm font-medium text-slate-700">
              Tenant
            </label>
            <select
              id="agr-tenant"
              value={agrTenantId}
              onChange={(e) => setAgrTenantId(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {users
                .filter((u) => u.role === 'TENANT' || u.id === agrTenantId || (isAdmin && u.id === currentUser?.id))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.email})
                  </option>
                ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="agr-start" className="block text-sm font-medium text-slate-700">
                Lease Start Date
              </label>
              <input
                id="agr-start"
                type="date"
                required
                value={agrStartDate}
                onChange={(e) => setAgrStartDate(e.target.value)}
                className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div>
              <label htmlFor="agr-end" className="block text-sm font-medium text-slate-700">
                Lease End Date
              </label>
              <input
                id="agr-end"
                type="date"
                required
                value={agrEndDate}
                onChange={(e) => setAgrEndDate(e.target.value)}
                className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="agr-rent" className="block text-sm font-medium text-slate-700">
                Monthly Rent (USD)
              </label>
              <input
                id="agr-rent"
                type="number"
                required
                value={agrMonthlyRent}
                onChange={(e) => setAgrMonthlyRent(Number(e.target.value))}
                className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div>
              <label htmlFor="agr-dep" className="block text-sm font-medium text-slate-700">
                Security Deposit (USD)
              </label>
              <input
                id="agr-dep"
                type="number"
                required
                value={agrDeposit}
                onChange={(e) => setAgrDeposit(Number(e.target.value))}
                className="mt-1 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div>
            <label htmlFor="agr-terms" className="block text-sm font-medium text-slate-700">
              Agreement Clauses & Terms
            </label>
            <textarea
              id="agr-terms"
              rows={3}
              required
              value={agrTerms}
              onChange={(e) => setAgrTerms(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={agrSendImmediately}
              onChange={(e) => setAgrSendImmediately(e.target.checked)}
              className="h-4 w-4 accent-teal-700 rounded"
            />
            <span>Issue immediately to tenant for electronic signature</span>
          </label>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setAgreementModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              {agrSendImmediately ? 'Send Agreement' : 'Save Draft'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
