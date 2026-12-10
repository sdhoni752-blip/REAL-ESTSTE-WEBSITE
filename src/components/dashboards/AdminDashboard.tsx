import React, { useMemo, useState } from 'react';
import { Check, Download, Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useRealEstate } from '../../store/realEstateStore';
import { Property, UserAccount, UserRole } from '../../types/realestate';
import { BarComparisonChart, PortfolioBreakdownChart } from '../ui/Charts';
import {
  MetricBlock,
  Modal,
  PropertyImage,
  StatusText,
  formatCurrency,
  formatDateShort,
  formatDateTime,
} from '../ui/Primitives';

export type AdminTab = 'users' | 'listings' | 'settings' | 'activity' | 'reports';

export function AdminDashboard({
  activeTab,
  onTabChange,
  openAddUserSignal,
}: {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  openAddUserSignal: number;
}) {
  const {
    users,
    properties,
    applications,
    agreements,
    activityLogs,
    settings,
    currentUser,
    createUser,
    updateUser,
    deleteUser,
    reviewPropertyListing,
    updateSystemSettings,
    clearActivityLogs,
    notifyToast,
  } = useRealEstate();

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);

  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('TENANT');
  const [formStatus, setFormStatus] = useState<'Active' | 'Suspended'>('Active');

  const [listingFilter, setListingFilter] = useState<
    'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'RENTED'
  >('ALL');
  const [listingSearch, setListingSearch] = useState('');
  const [reviewingProperty, setReviewingProperty] = useState<Property | null>(null);
  const [adminNote, setAdminNote] = useState('');

  const [activityCategory, setActivityCategory] = useState<string>('ALL');
  const [activitySearch, setActivitySearch] = useState('');
  const [settingsForm, setSettingsForm] = useState(settings);

  React.useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  React.useEffect(() => {
    if (openAddUserSignal > 0) {
      openCreateUser();
    }
  }, [openAddUserSignal]);

  const openCreateUser = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormPhone('');
    setFormRole('TENANT');
    setFormStatus('Active');
    setUserModalOpen(true);
  };

  const openEditUser = (user: UserAccount) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPhone(user.phone);
    setFormRole(user.role);
    setFormStatus(user.status);
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formEmail.trim()) return;
    if (editingUser) {
      await updateUser(editingUser.id, {
        name: formName.trim(),
        email: formEmail.trim().toLowerCase(),
        phone: formPhone.trim(),
        role: formRole,
        status: formStatus,
      });
      setUserModalOpen(false);
    } else {
      const ok = await createUser({
        name: formName,
        email: formEmail,
        phone: formPhone,
        role: formRole,
      });
      if (ok) setUserModalOpen(false);
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, userSearch]);

  const filteredProperties = useMemo(() => {
    return properties.filter((p) => {
      if (listingFilter !== 'ALL' && p.status !== listingFilter) return false;
      if (listingSearch.trim()) {
        const q = listingSearch.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [properties, listingFilter, listingSearch]);

  const filteredLogs = useMemo(() => {
    return activityLogs.filter((log) => {
      if (activityCategory !== 'ALL' && log.category !== activityCategory) return false;
      if (activitySearch.trim()) {
        const q = activitySearch.toLowerCase();
        return (
          log.actorName.toLowerCase().includes(q) ||
          log.action.toLowerCase().includes(q) ||
          log.detail.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activityLogs, activityCategory, activitySearch]);

  const pendingListingsCount = properties.filter((p) => p.status === 'PENDING').length;
  const activeAgreements = agreements.filter((a) => a.status === 'ACTIVE');
  const monthlyPortfolioRent = activeAgreements.reduce((s, a) => s + a.monthlyRent, 0);

  const exportActivityCsv = () => {
    const header = 'Timestamp,Actor,Role,Category,Action,Detail\n';
    const rows = filteredLogs
      .map(
        (l) =>
          `"${l.timestamp}","${l.actorName.replace(/"/g, '""')}","${l.actorRole}","${l.category}","${l.action.replace(/"/g, '""')}","${l.detail.replace(/"/g, '""')}"`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `keystone-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notifyToast('Activity report exported to CSV.');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricBlock
          label="Total Registered Users"
          value={users.length}
          subtext={`${users.filter((u) => u.role === 'PROPERTY_MANAGER').length} managers · ${
            users.filter((u) => u.role === 'TENANT').length
          } tenants`}
        />
        <MetricBlock
          label="Managed Properties"
          value={properties.length}
          subtext={`${pendingListingsCount} awaiting approval`}
        />
        <MetricBlock
          label="Active Rental Leases"
          value={activeAgreements.length}
          subtext={`${formatCurrency(monthlyPortfolioRent)}/mo contracted`}
        />
        <MetricBlock
          label="Firestore Bookings"
          value={applications.length}
          subtext={`${
            applications.filter((a) => a.status === 'PENDING' || a.status === 'UNDER_REVIEW').length
          } in active review`}
        />
      </div>

      {activeTab === 'users' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">User Management</h2>
              <p className="text-sm text-slate-500">
                Manage registered Firebase user accounts, roles, and account statuses.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateUser}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add User</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(
                  [
                    { key: 'ALL', label: 'All Roles' },
                    { key: 'ADMIN', label: 'Admins' },
                    { key: 'PROPERTY_MANAGER', label: 'Managers' },
                    { key: 'TENANT', label: 'Tenants' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setRoleFilter(item.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      roleFilter === item.key
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No user accounts match the current filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Phone</th>
                      <th className="py-3 px-4">Account Status</th>
                      <th className="py-3 px-4">Joined</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredUsers.map((user) => (
                      <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{user.name}</div>
                          <div className="text-xs text-slate-500">{user.email}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 capitalize whitespace-nowrap">
                          {user.role.replace('_', ' ').toLowerCase()}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-mono text-xs tabular-nums whitespace-nowrap">
                          {user.phone || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <StatusText status={user.status} />
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatDateShort(user.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditUser(user)}
                              aria-label={`Edit ${user.name}`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={user.id === currentUser?.id}
                              onClick={() => setDeleteTarget(user)}
                              aria-label={`Delete ${user.name}`}
                              className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed rounded-md transition-colors"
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
            )}
          </div>
        </section>
      )}

      {activeTab === 'listings' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Property Listing Management</h2>
            <p className="text-sm text-slate-500">
              Review, approve, or reject property listings submitted by property managers.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={listingSearch}
                  onChange={(e) => setListingSearch(e.target.value)}
                  placeholder="Search title, address, or city..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {(['ALL', 'PENDING', 'APPROVED', 'REJECTED', 'RENTED'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setListingFilter(status)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      listingFilter === status
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            {filteredProperties.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No property listings match the selected criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Property</th>
                      <th className="py-3 px-4">Manager</th>
                      <th className="py-3 px-4 text-right">Monthly Rent</th>
                      <th className="py-3 px-4">Approval Status</th>
                      <th className="py-3 px-4">Updated</th>
                      <th className="py-3 px-4 text-right">Review Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredProperties.map((prop) => {
                      const manager = users.find((u) => u.id === prop.managerId);
                      return (
                        <tr key={prop.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-9 rounded overflow-hidden border border-slate-200 shrink-0">
                                <PropertyImage
                                  src={prop.imageUrl}
                                  alt={prop.title}
                                  title={prop.title}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="font-medium text-slate-900 truncate max-w-[240px]">
                                  {prop.title}
                                </div>
                                <div className="text-xs text-slate-500 truncate max-w-[240px]">
                                  {prop.address} · {prop.city}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {prop.managerName || manager?.name || 'Manager'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                            {formatCurrency(prop.monthlyRent)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusText status={prop.status} />
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {formatDateShort(prop.updatedAt)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewingProperty(prop);
                                  setAdminNote(prop.adminNote ?? '');
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Inspect</span>
                              </button>
                              {prop.status !== 'APPROVED' && prop.status !== 'RENTED' && (
                                <button
                                  type="button"
                                  onClick={() => reviewPropertyListing(prop.id, 'APPROVED')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Approve</span>
                                </button>
                              )}
                              {prop.status !== 'REJECTED' && prop.status !== 'RENTED' && (
                                <button
                                  type="button"
                                  onClick={() => reviewPropertyListing(prop.id, 'REJECTED')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors whitespace-nowrap"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Reject</span>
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
            )}
          </div>
        </section>
      )}

      {activeTab === 'settings' && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">System Settings</h2>
            <p className="text-sm text-slate-500">
              Configure platform-wide leasing rules, approval workflows, and tenant policies.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateSystemSettings(settingsForm);
            }}
            className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200"
          >
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="sys-platform-name" className="block text-sm font-medium text-slate-800">
                  Platform Display Name
                </label>
                <input
                  id="sys-platform-name"
                  type="text"
                  value={settingsForm.platformName}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, platformName: e.target.value }))
                  }
                  className="mt-1.5 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label htmlFor="sys-support-email" className="block text-sm font-medium text-slate-800">
                  Operations Support Email
                </label>
                <input
                  id="sys-support-email"
                  type="email"
                  value={settingsForm.supportEmail}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, supportEmail: e.target.value }))
                  }
                  className="mt-1.5 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label htmlFor="sys-fee-percent" className="block text-sm font-medium text-slate-800">
                  Platform Management Fee (%)
                </label>
                <input
                  id="sys-fee-percent"
                  type="number"
                  step="0.25"
                  min="0"
                  max="20"
                  value={settingsForm.platformFeePercent}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      platformFeePercent: Number(e.target.value) || 0,
                    }))
                  }
                  className="mt-1.5 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label htmlFor="sys-deposit-months" className="block text-sm font-medium text-slate-800">
                  Default Security Deposit (Months of Rent)
                </label>
                <input
                  id="sys-deposit-months"
                  type="number"
                  min="0"
                  max="6"
                  value={settingsForm.defaultDepositMonths}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      defaultDepositMonths: Number(e.target.value) || 0,
                    }))
                  }
                  className="mt-1.5 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label htmlFor="sys-max-apps" className="block text-sm font-medium text-slate-800">
                  Max Active Bookings per Tenant
                </label>
                <input
                  id="sys-max-apps"
                  type="number"
                  min="1"
                  max="20"
                  value={settingsForm.maxActiveApplicationsPerTenant}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({
                      ...prev,
                      maxActiveApplicationsPerTenant: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="mt-1.5 w-full text-sm font-mono tabular-nums border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
            </div>

            <div className="p-6 space-y-5">
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900">
                    Auto-Approve Property Manager Listings
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    When enabled, newly created listings publish immediately without manual review.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.autoApproveListings}
                  onChange={(e) =>
                    setSettingsForm((prev) => ({ ...prev, autoApproveListings: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 accent-teal-700 rounded"
                />
              </label>

              <div className="space-y-2">
                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-slate-900">
                      Show System Maintenance Notice Banner
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Displays a quiet system-wide advisory banner to all active workspaces.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.maintenanceBannerEnabled}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        maintenanceBannerEnabled: e.target.checked,
                      }))
                    }
                    className="mt-1 h-4 w-4 accent-teal-700 rounded"
                  />
                </label>
                {settingsForm.maintenanceBannerEnabled && (
                  <input
                    type="text"
                    value={settingsForm.maintenanceBannerMessage}
                    onChange={(e) =>
                      setSettingsForm((prev) => ({
                        ...prev,
                        maintenanceBannerMessage: e.target.value,
                      }))
                    }
                    placeholder="Enter maintenance notice text..."
                    className="w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                )}
              </div>
            </div>

            <div className="px-6 py-4 bg-slate-50/70 flex flex-wrap items-center justify-between gap-4">
              <span className="text-xs text-slate-500 tabular-nums">
                Last updated {formatDateTime(settings.updatedAt)}
              </span>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Save Settings
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === 'activity' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Activity Monitoring</h2>
              <p className="text-sm text-slate-500">
                Real-time Firestore audit stream of sign-ups, bookings, listings, and agreements.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportActivityCsv}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={clearActivityLogs}
                className="px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-red-700 bg-white border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Clear History
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  placeholder="Filter activity by actor or event..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
                {['ALL', 'USERS', 'LISTINGS', 'APPLICATIONS', 'AGREEMENTS', 'SETTINGS'].map(
                  (cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActivityCategory(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        activityCategory === cat
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Events' : cat.charAt(0) + cat.slice(1).toLowerCase()}
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No activity events recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold text-slate-900">{log.action}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-700">{log.actorName}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-xs text-slate-500 capitalize">
                          {log.actorRole.replace('_', ' ').toLowerCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{log.detail}</p>
                    </div>
                    <div className="text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                      {formatDateTime(log.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'reports' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Performance Reports</h2>
              <p className="text-sm text-slate-500">
                Portfolio utilization, listing approval ratios, and manager conversion performance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onTabChange('listings')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Review Listings Queue
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BarComparisonChart
              title="Monthly Platform Leasing Volume"
              subtitle="Contracted monthly rent vs. active booking pipeline (USD)"
              primaryLabel="Active Leases"
              secondaryLabel="Pending Bookings"
              valuePrefix="$"
              data={[
                { label: 'Jul', value: 12400, secondaryValue: 5200 },
                { label: 'Aug', value: 14100, secondaryValue: 6400 },
                { label: 'Sep', value: 15800, secondaryValue: 7100 },
                { label: 'Oct', value: 17200, secondaryValue: 8900 },
                { label: 'Nov', value: 16000, secondaryValue: 11200 },
                {
                  label: 'Dec',
                  value: monthlyPortfolioRent,
                  secondaryValue: applications
                    .filter((a) => a.status === 'PENDING' || a.status === 'UNDER_REVIEW')
                    .reduce((sum, a) => {
                      const p = properties.find((prop) => prop.id === a.propertyId);
                      return sum + (p?.monthlyRent ?? a.monthlyRent ?? 0);
                    }, 0),
                },
              ]}
            />

            <PortfolioBreakdownChart
              title="Listing Inventory by Status"
              subtitle="Live distribution across approval and occupancy stages"
              segments={[
                {
                  label: 'Approved & Available',
                  count: properties.filter((p) => p.status === 'APPROVED').length,
                  colorClass: 'bg-emerald-600',
                  strokeColor: '#059669',
                },
                {
                  label: 'Rented (Active Lease)',
                  count: properties.filter((p) => p.status === 'RENTED').length,
                  colorClass: 'bg-teal-700',
                  strokeColor: '#0F766E',
                },
                {
                  label: 'Pending Admin Review',
                  count: properties.filter((p) => p.status === 'PENDING').length,
                  colorClass: 'bg-amber-600',
                  strokeColor: '#D97706',
                },
                {
                  label: 'Rejected',
                  count: properties.filter((p) => p.status === 'REJECTED').length,
                  colorClass: 'bg-red-600',
                  strokeColor: '#DC2626',
                },
              ]}
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Property Manager Performance Summary
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Property Manager</th>
                    <th className="py-3 px-4 text-right">Listings</th>
                    <th className="py-3 px-4 text-right">Total Views</th>
                    <th className="py-3 px-4 text-right">Bookings</th>
                    <th className="py-3 px-4 text-right">Active Leases</th>
                    <th className="py-3 px-4 text-right">Contracted Rent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {users
                    .filter((u) => u.role === 'PROPERTY_MANAGER')
                    .map((mgr) => {
                      const mgrProps = properties.filter((p) => p.managerId === mgr.id);
                      const mgrApps = applications.filter((a) => a.managerId === mgr.id);
                      const mgrLeases = agreements.filter(
                        (ag) => ag.managerId === mgr.id && ag.status === 'ACTIVE'
                      );
                      const totalViews = mgrProps.reduce((s, p) => s + p.viewsCount, 0);
                      const rentSum = mgrLeases.reduce((s, l) => s + l.monthlyRent, 0);
                      return (
                        <tr key={mgr.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{mgr.name}</div>
                            <div className="text-xs text-slate-500">{mgr.email}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {mgrProps.length}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {totalViews.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {mgrApps.length}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {mgrLeases.length}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                            {formatCurrency(rentSum)}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      <Modal
        open={userModalOpen}
        onClose={() => setUserModalOpen(false)}
        title={editingUser ? 'Edit User Account' : 'Create New User Account'}
        subtitle="Manage account credentials and system role assignment."
      >
        <form onSubmit={handleSaveUser} className="space-y-4">
          <div>
            <label htmlFor="usr-name" className="block text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="usr-name"
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <div>
            <label htmlFor="usr-email" className="block text-sm font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="usr-email"
              type="email"
              required
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-role" className="block text-sm font-medium text-slate-700">
                Role
              </label>
              <select
                id="usr-role"
                value={formRole}
                onChange={(e) => setFormRole(e.target.value as UserRole)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="TENANT">Tenant</option>
                <option value="PROPERTY_MANAGER">Property Manager</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="usr-phone" className="block text-sm font-medium text-slate-700">
                Phone Number
              </label>
              <input
                id="usr-phone"
                type="text"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>
          {editingUser && (
            <div>
              <label htmlFor="usr-status" className="block text-sm font-medium text-slate-700">
                Account Status
              </label>
              <select
                id="usr-status"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as 'Active' | 'Suspended')}
                className="mt-1 w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                <option value="Active">Active</option>
                <option value="Suspended">Suspended</option>
              </select>
            </div>
          )}
          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              {editingUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete User Account"
        subtitle="This action immediately revokes access for this user."
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Are you sure you want to remove <strong>{deleteTarget.name}</strong> ({deleteTarget.email})?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteUser(deleteTarget.id);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg transition-colors"
              >
                Delete Account
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(reviewingProperty)}
        onClose={() => setReviewingProperty(null)}
        title="Listing Compliance Review"
        subtitle={reviewingProperty ? `${reviewingProperty.address} · ${reviewingProperty.city}` : ''}
        maxWidth="max-w-2xl"
      >
        {reviewingProperty && (
          <div className="space-y-5">
            <div className="aspect-[16/9] rounded-lg overflow-hidden border border-slate-200">
              <PropertyImage
                src={reviewingProperty.imageUrl}
                alt={reviewingProperty.title}
                title={reviewingProperty.title}
              />
            </div>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{reviewingProperty.title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  {reviewingProperty.propertyType} · {reviewingProperty.bedrooms} Bed ·{' '}
                  {reviewingProperty.bathrooms} Bath · {reviewingProperty.sqft.toLocaleString()} sq ft
                </p>
              </div>
              <div className="text-right">
                <div className="text-xl font-semibold font-mono tabular-nums text-slate-900">
                  {formatCurrency(reviewingProperty.monthlyRent)}/mo
                </div>
                <StatusText status={reviewingProperty.status} />
              </div>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{reviewingProperty.description}</p>

            <div>
              <label htmlFor="admin-review-note" className="block text-sm font-medium text-slate-700">
                Administrator Review Note (Optional)
              </label>
              <textarea
                id="admin-review-note"
                rows={2}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Add compliance feedback or approval notes..."
                className="mt-1.5 w-full text-sm border border-slate-200 rounded-lg px-3.5 py-2 focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setReviewingProperty(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Close
              </button>
              {reviewingProperty.status !== 'RENTED' && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      await reviewPropertyListing(reviewingProperty.id, 'REJECTED', adminNote);
                      setReviewingProperty(null);
                    }}
                    className="px-4 py-2 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                  >
                    Reject Listing
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await reviewPropertyListing(reviewingProperty.id, 'APPROVED', adminNote);
                      setReviewingProperty(null);
                    }}
                    className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                  >
                    Approve Listing
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
