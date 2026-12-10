import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  FIREBASE_PROJECT_ID,
  SOLE_ADMIN_EMAIL,
  auth,
  db,
  formatFirebaseAuthError,
  googleProvider,
  isPermissionDeniedError,
  isSoleAdminEmail,
} from '../lib/firebase';
import {
  ActivityLog,
  AgreementStatus,
  ApplicationStatus,
  Message,
  Notification,
  Property,
  PropertyStatus,
  RentalAgreement,
  RentalApplication,
  SystemSettings,
  UserAccount,
  UserRole,
} from '../types/realestate';
import { INITIAL_STATE } from './seedData';

interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'error';
  text: string;
}

interface FallbackCache {
  profile?: UserAccount;
  users: UserAccount[];
  properties: Property[];
  applications: RentalApplication[];
  agreements: RentalAgreement[];
  messages: Message[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
  settings: SystemSettings;
}

function getCacheKey(uid: string): string {
  return `keystone_fb_cache_${uid}`;
}

export function canAccessWorkspaceRole(accountRole: UserRole, targetRole: UserRole): boolean {
  if (accountRole === 'ADMIN') return true;
  if (accountRole === 'PROPERTY_MANAGER') {
    return targetRole === 'PROPERTY_MANAGER' || targetRole === 'TENANT';
  }
  return targetRole === 'TENANT';
}

function getAccessDeniedMessage(accountRole: UserRole, targetRole: UserRole): string {
  if (accountRole === 'PROPERTY_MANAGER' && targetRole === 'ADMIN') {
    return 'Access denied: Manager accounts cannot log in as Admin.';
  }
  if (accountRole === 'TENANT') {
    return 'Access denied: Tenant accounts cannot log in as Manager or Admin.';
  }
  return 'Access denied for this workspace.';
}

function normalizeUserAccount(user: UserAccount): UserAccount {
  const email = (user.email || '').trim().toLowerCase();
  const role: UserRole =
    user.role === 'ADMIN' || user.role === 'PROPERTY_MANAGER' || user.role === 'TENANT'
      ? user.role
      : isSoleAdminEmail(email)
      ? 'ADMIN'
      : 'TENANT';
  const name =
    isSoleAdminEmail(email) && (!user.name || user.name === 'Member' || user.name === 'rajatyadav0401')
      ? 'Rajat Yadav'
      : user.name;
  return { ...user, email, role, name };
}

function mergeUsersByEmail(
  seedUsers: UserAccount[],
  liveUsers: UserAccount[],
  current?: UserAccount | null
): UserAccount[] {
  const byEmail = new Map<string, UserAccount>();
  const addUser = (raw: UserAccount) => {
    const normalized = normalizeUserAccount(raw);
    const key = normalized.email || normalized.id;
    byEmail.set(key, normalized);
  };
  for (const u of seedUsers) addUser(u);
  for (const u of liveUsers) addUser(u);
  if (current) addUser(current);
  return Array.from(byEmail.values());
}

function readCache(uid: string): FallbackCache {
  try {
    const raw = localStorage.getItem(getCacheKey(uid));
    if (raw) {
      const parsed = JSON.parse(raw) as FallbackCache;
      return {
        ...parsed,
        profile: parsed.profile ? normalizeUserAccount(parsed.profile) : undefined,
        users: mergeUsersByEmail(INITIAL_STATE.users, parsed.users || [], parsed.profile),
      };
    }
  } catch {
    // Ignore storage read issues
  }
  return {
    users: INITIAL_STATE.users,
    properties: [],
    applications: [],
    agreements: [],
    messages: [],
    notifications: [],
    activityLogs: [],
    settings: INITIAL_STATE.settings,
  };
}

function writeCache(uid: string, patch: Partial<FallbackCache>) {
  try {
    const current = readCache(uid);
    localStorage.setItem(getCacheKey(uid), JSON.stringify({ ...current, ...patch }));
  } catch {
    // Ignore storage write issues
  }
}

interface RealEstateContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  isAuthenticated: boolean;
  currentUser: UserAccount | null;
  activeWorkspaceRole: UserRole;
  users: UserAccount[];
  properties: Property[];
  applications: RentalApplication[];
  agreements: RentalAgreement[];
  messages: Message[];
  notifications: Notification[];
  activityLogs: ActivityLog[];
  settings: SystemSettings;
  toasts: ToastMessage[];
  firestoreNotice: string | null;
  firestoreBlocked: boolean;
  retryFirestoreSync: () => Promise<void>;
  dismissFirestoreNotice: () => void;
  dismissToast: (id: string) => void;
  notifyToast: (text: string, type?: 'success' | 'info' | 'error') => void;

  // Auth modal & actions
  authModalOpen: boolean;
  authModalMode: 'signin' | 'signup';
  authPromptReason: string | null;
  openAuthModal: (mode?: 'signin' | 'signup', reason?: string) => void;
  closeAuthModal: () => void;
  signInWithEmail: (
    email: string,
    password: string,
    intendedRole?: 'AUTO' | UserRole
  ) => Promise<string | null>;
  signUpWithEmail: (input: {
    name: string;
    email: string;
    password: string;
    phone: string;
    role: UserRole;
  }) => Promise<string | null>;
  signInWithGoogle: (
    defaultRole?: UserRole,
    intendedRole?: 'AUTO' | UserRole
  ) => Promise<string | null>;
  signOutUser: () => Promise<void>;
  switchCurrentUserRole: (role: UserRole) => Promise<void>;

  // Admin actions
  createUser: (input: Pick<UserAccount, 'name' | 'email' | 'role' | 'phone'>) => Promise<boolean>;
  updateUser: (
    userId: string,
    updates: Partial<Pick<UserAccount, 'name' | 'email' | 'role' | 'status' | 'phone'>>
  ) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  reviewPropertyListing: (
    propertyId: string,
    status: 'APPROVED' | 'REJECTED',
    adminNote?: string
  ) => Promise<void>;
  updateSystemSettings: (updates: Partial<SystemSettings>) => Promise<void>;
  clearActivityLogs: () => Promise<void>;

  // Property Manager actions
  createProperty: (
    input: Omit<
      Property,
      'id' | 'managerId' | 'status' | 'viewsCount' | 'inquiriesCount' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<Property | null>;
  updateProperty: (
    propertyId: string,
    updates: Partial<
      Pick<
        Property,
        | 'title'
        | 'address'
        | 'city'
        | 'neighborhood'
        | 'propertyType'
        | 'bedrooms'
        | 'bathrooms'
        | 'sqft'
        | 'monthlyRent'
        | 'description'
        | 'amenities'
        | 'imageUrl'
      >
    >
  ) => Promise<void>;
  deleteProperty: (propertyId: string) => Promise<void>;
  updateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    managerNote?: string
  ) => Promise<void>;
  createAgreement: (input: {
    propertyId: string;
    tenantId: string;
    applicationId?: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    securityDeposit: number;
    terms: string;
    sendImmediately: boolean;
  }) => Promise<RentalAgreement | null>;
  updateAgreementStatus: (agreementId: string, status: AgreementStatus) => Promise<void>;

  // Tenant / Booking actions
  recordPropertyView: (propertyId: string) => void;
  submitApplication: (input: {
    propertyId: string;
    moveInDate: string;
    leaseTermMonths: number;
    monthlyIncome: number;
    occupants: number;
    message: string;
  }) => Promise<boolean>;
  withdrawApplication: (applicationId: string) => Promise<void>;
  signAgreement: (agreementId: string) => Promise<void>;
  requestAgreementAction: (
    agreementId: string,
    action: 'RENEWAL_REQUESTED' | 'TERMINATED'
  ) => Promise<void>;
  updateTenantProfile: (
    updates: Partial<
      Pick<
        UserAccount,
        | 'name'
        | 'email'
        | 'phone'
        | 'occupation'
        | 'annualIncome'
        | 'emergencyContact'
        | 'rentalHistory'
      >
    >
  ) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  // Shared messaging
  sendMessage: (input: { receiverId: string; propertyId?: string; content: string }) => Promise<void>;
  markConversationRead: (partnerId: string) => Promise<void>;
}

const RealEstateContext = createContext<RealEstateContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, val]) => val !== undefined)
  ) as T;
}

const RULES_NOTICE_TEXT = `Cloud Firestore rules on project "${FIREBASE_PROJECT_ID}" are currently blocking client reads/writes. Copy the rules and publish them in Firebase Console → Firestore Database → Rules, then click Retry Sync.`;

export function RealEstateProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeWorkspaceRole, setActiveWorkspaceRole] = useState<UserRole>('TENANT');

  const [users, setUsers] = useState<UserAccount[]>(INITIAL_STATE.users);
  const [firestoreProperties, setFirestoreProperties] = useState<Property[]>([]);
  const [applications, setApplications] = useState<RentalApplication[]>([]);
  const [extraTenantApplications, setExtraTenantApplications] = useState<RentalApplication[]>([]);
  const [agreements, setAgreements] = useState<RentalAgreement[]>([]);
  const [extraTenantAgreements, setExtraTenantAgreements] = useState<RentalAgreement[]>([]);
  const [sentMessages, setSentMessages] = useState<Message[]>([]);
  const [receivedMessages, setReceivedMessages] = useState<Message[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_STATE.settings);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [firestoreNotice, setFirestoreNotice] = useState<string | null>(null);
  const [firestoreBlocked, setFirestoreBlocked] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);

  const notifyToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const dismissFirestoreNotice = () => setFirestoreNotice(null);

  const activateFallbackMode = (uid: string, userObj?: UserAccount) => {
    setFirestoreBlocked(true);
    setFirestoreNotice(RULES_NOTICE_TEXT);
    const cached = readCache(uid);
    if (userObj) {
      writeCache(uid, { profile: userObj });
    }
    setFirestoreProperties(cached.properties);
    setApplications(cached.applications);
    setExtraTenantApplications([]);
    setAgreements(cached.agreements);
    setExtraTenantAgreements([]);
    setSentMessages(cached.messages.filter((m) => m.senderId === uid));
    setReceivedMessages(cached.messages.filter((m) => m.receiverId === uid));
    setNotifications(cached.notifications);
    setActivityLogs(cached.activityLogs);
    setUsers(
      mergeUsersByEmail(
        INITIAL_STATE.users,
        cached.users.length > 0 ? cached.users : INITIAL_STATE.users,
        userObj ?? cached.profile
      )
    );
    if (cached.settings) setSettings(cached.settings);
  };

  const handleFirestoreError = (error: unknown, uid?: string) => {
    if (isPermissionDeniedError(error)) {
      if (uid) activateFallbackMode(uid, currentUser ?? undefined);
      else {
        setFirestoreBlocked(true);
        setFirestoreNotice(RULES_NOTICE_TEXT);
      }
      return;
    }
    notifyToast('Unable to sync with Firestore. Saved locally for now.', 'error');
  };

  const openAuthModal = (mode: 'signin' | 'signup' = 'signin', reason?: string) => {
    setAuthModalMode(mode);
    setAuthPromptReason(reason ?? null);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
    setAuthPromptReason(null);
  };

  // Load public catalog properties + global settings quietly on boot
  useEffect(() => {
    let active = true;
    async function loadPublicCatalog() {
      try {
        const snap = await getDocs(query(collection(db, 'properties'), limit(100)));
        if (active) {
          setFirestoreProperties(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Property, 'id'>) }))
          );
        }
      } catch {
        // Fallback to curated catalog if Firestore rules are locked
      }
      try {
        const settingsSnap = await getDoc(doc(db, 'settings', 'global'));
        if (active && settingsSnap.exists()) {
          setSettings(settingsSnap.data() as SystemSettings);
        }
      } catch {
        // Use default settings
      }
    }
    loadPublicCatalog();
    return () => {
      active = false;
    };
  }, []);

  const properties = useMemo(() => {
    const byId = new Map<string, Property>();
    for (const p of INITIAL_STATE.properties) {
      byId.set(p.id, p);
    }
    for (const p of firestoreProperties) {
      byId.set(p.id, p);
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [firestoreProperties]);

  const messages = useMemo(() => {
    const map = new Map<string, Message>();
    for (const m of sentMessages) map.set(m.id, m);
    for (const m of receivedMessages) map.set(m.id, m);
    return Array.from(map.values()).sort(
      (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime()
    );
  }, [sentMessages, receivedMessages]);

  const allApplications = useMemo(() => {
    const map = new Map<string, RentalApplication>();
    for (const a of extraTenantApplications) map.set(a.id, a);
    for (const a of applications) map.set(a.id, a);
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [applications, extraTenantApplications]);

  const allAgreements = useMemo(() => {
    const map = new Map<string, RentalAgreement>();
    for (const ag of extraTenantAgreements) map.set(ag.id, ag);
    for (const ag of agreements) map.set(ag.id, ag);
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [agreements, extraTenantAgreements]);

  // Auth State Listener + Safe Profile Hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setCurrentUser(null);
        setActiveWorkspaceRole('TENANT');
        setUsers(INITIAL_STATE.users);
        setApplications([]);
        setExtraTenantApplications([]);
        setAgreements([]);
        setExtraTenantAgreements([]);
        setSentMessages([]);
        setReceivedMessages([]);
        setNotifications([]);
        setActivityLogs([]);
        setFirestoreBlocked(false);
        setFirestoreNotice(null);
        setAuthReady(true);
        return;
      }

      const emailLower = (user.email || '').trim().toLowerCase();
      const cached = readCache(user.uid);
      const baseFallback: UserAccount = normalizeUserAccount(
        cached.profile ?? {
          id: user.uid,
          name: isSoleAdminEmail(emailLower)
            ? user.displayName || 'Rajat Yadav'
            : user.displayName || emailLower.split('@')[0] || 'Member',
          email: emailLower,
          role: isSoleAdminEmail(emailLower) ? 'ADMIN' : 'TENANT',
          status: 'Active',
          phone: user.phoneNumber || '',
          rentalHistory: [],
          createdAt: new Date().toISOString(),
        }
      );

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const rawData = { ...(snap.data() as UserAccount), id: user.uid };
          const normalized = normalizeUserAccount(rawData);
          setCurrentUser(normalized);
          setActiveWorkspaceRole((prev) =>
            canAccessWorkspaceRole(normalized.role, prev) ? prev : normalized.role
          );
          writeCache(user.uid, { profile: normalized });
        } else {
          await setDoc(userRef, stripUndefined(baseFallback));
          setCurrentUser(baseFallback);
          setActiveWorkspaceRole(baseFallback.role);
          writeCache(user.uid, { profile: baseFallback });
        }
        setFirestoreBlocked(false);
        setFirestoreNotice(null);
      } catch (err) {
        setCurrentUser(baseFallback);
        setActiveWorkspaceRole(baseFallback.role);
        if (isPermissionDeniedError(err)) {
          activateFallbackMode(user.uid, baseFallback);
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  // Retry Firestore Sync once user updates Firebase Console Rules
  const retryFirestoreSync = async () => {
    if (!firebaseUser || !currentUser) return;
    try {
      const userRef = doc(db, 'users', firebaseUser.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        const normalized = normalizeUserAccount(currentUser);
        await setDoc(userRef, stripUndefined(normalized));
        setCurrentUser(normalized);
        setActiveWorkspaceRole(normalized.role);
      } else {
        const prof = normalizeUserAccount({ ...(snap.data() as UserAccount), id: firebaseUser.uid });
        setCurrentUser(prof);
        setActiveWorkspaceRole(prof.role);
      }
      // Push any cached bookings created while Firestore was locked
      const cached = readCache(firebaseUser.uid);
      for (const bkg of cached.applications) {
        await setDoc(doc(db, 'bookings', bkg.id), stripUndefined(bkg));
      }
      for (const prop of cached.properties) {
        await setDoc(doc(db, 'properties', prop.id), stripUndefined(prop));
      }
      setFirestoreBlocked(false);
      setFirestoreNotice(null);
      notifyToast('Connected to Cloud Firestore and synced your records.');
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        setFirestoreNotice(RULES_NOTICE_TEXT);
        notifyToast('Firestore rules are still blocking access. Publish rules in Firebase Console first.', 'error');
      } else {
        notifyToast('Could not connect to Firestore yet.', 'error');
      }
    }
  };

  // Authenticated Firestore Subscriptions (ONLY when Firestore is NOT permission-blocked)
  const currentUid = currentUser?.id ?? null;
  const currentRole = currentUser?.role ?? null;

  useEffect(() => {
    if (!authReady || !currentUid || !currentRole || firestoreBlocked) return;

    const unsubscribers: Array<() => void> = [];

    const onListenerError = (err: unknown) => {
      if (isPermissionDeniedError(err)) {
        activateFallbackMode(currentUid, currentUser ?? undefined);
      }
    };

    unsubscribers.push(
      onSnapshot(
        doc(db, 'users', currentUid),
        (snap) => {
          if (snap.exists()) {
            const prof = normalizeUserAccount({ ...(snap.data() as UserAccount), id: currentUid });
            setCurrentUser(prof);
            writeCache(currentUid, { profile: prof });
          }
        },
        onListenerError
      )
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'properties'), limit(100)),
        (snap) => {
          setFirestoreProperties(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Property, 'id'>) }))
          );
        },
        onListenerError
      )
    );

    const bookingsQuery =
      currentRole === 'ADMIN'
        ? query(collection(db, 'bookings'), limit(100))
        : currentRole === 'PROPERTY_MANAGER'
        ? query(collection(db, 'bookings'), where('managerId', '==', currentUid), limit(100))
        : query(collection(db, 'bookings'), where('tenantId', '==', currentUid), limit(100));

    unsubscribers.push(
      onSnapshot(
        bookingsQuery,
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<RentalApplication, 'id'>) }))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setApplications(items);
        },
        onListenerError
      )
    );

    if (currentRole === 'PROPERTY_MANAGER') {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'bookings'), where('tenantId', '==', currentUid), limit(100)),
          (snap) => {
            setExtraTenantApplications(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RentalApplication, 'id'>) }))
            );
          },
          onListenerError
        )
      );
    } else {
      setExtraTenantApplications([]);
    }

    const agreementsQuery =
      currentRole === 'ADMIN'
        ? query(collection(db, 'agreements'), limit(100))
        : currentRole === 'PROPERTY_MANAGER'
        ? query(collection(db, 'agreements'), where('managerId', '==', currentUid), limit(100))
        : query(collection(db, 'agreements'), where('tenantId', '==', currentUid), limit(100));

    unsubscribers.push(
      onSnapshot(
        agreementsQuery,
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<RentalAgreement, 'id'>) }))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setAgreements(items);
        },
        onListenerError
      )
    );

    if (currentRole === 'PROPERTY_MANAGER') {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'agreements'), where('tenantId', '==', currentUid), limit(100)),
          (snap) => {
            setExtraTenantAgreements(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RentalAgreement, 'id'>) }))
            );
          },
          onListenerError
        )
      );
    } else {
      setExtraTenantAgreements([]);
    }

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'messages'), where('senderId', '==', currentUid), limit(100)),
        (snap) => {
          setSentMessages(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Message, 'id'>) }))
          );
        },
        onListenerError
      )
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'messages'), where('receiverId', '==', currentUid), limit(100)),
        (snap) => {
          setReceivedMessages(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Message, 'id'>) }))
          );
        },
        onListenerError
      )
    );

    unsubscribers.push(
      onSnapshot(
        query(collection(db, 'notifications'), where('userId', '==', currentUid), limit(50)),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Notification, 'id'>) }))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setNotifications(items);
        },
        onListenerError
      )
    );

    if (currentRole === 'ADMIN' || currentRole === 'PROPERTY_MANAGER') {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            const rawDbUsers = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<UserAccount, 'id'>),
            }));
            const merged = mergeUsersByEmail(INITIAL_STATE.users, rawDbUsers, currentUser);
            setUsers(merged);
            writeCache(currentUid, { users: merged });
          },
          onListenerError
        )
      );
    }

    if (currentRole === 'ADMIN') {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'activityLogs'), limit(100)),
          (snap) => {
            const items = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }))
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            setActivityLogs(items);
          },
          onListenerError
        )
      );
    }

    return () => {
      for (const unsub of unsubscribers) unsub();
    };
  }, [authReady, currentUid, currentRole, firestoreBlocked]);

  const writeActivity = async (
    actor: UserAccount,
    category: ActivityLog['category'],
    action: string,
    detail: string
  ) => {
    const entry: ActivityLog = {
      id: makeId('act'),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      category,
      action,
      detail,
      timestamp: new Date().toISOString(),
    };
    if (firestoreBlocked) {
      const next = [entry, ...activityLogs];
      setActivityLogs(next);
      writeCache(actor.id, { activityLogs: next });
      return;
    }
    try {
      await setDoc(doc(db, 'activityLogs', entry.id), entry);
    } catch {
      // Non-blocking audit entry
    }
  };

  const writeNotification = async (
    userId: string,
    category: Notification['category'],
    title: string,
    message: string,
    targetTab?: string
  ) => {
    const notif: Notification = {
      id: makeId('notif'),
      userId,
      category,
      title,
      message,
      targetTab,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    if (firestoreBlocked) {
      if (currentUser?.id === userId) {
        const next = [notif, ...notifications];
        setNotifications(next);
        writeCache(userId, { notifications: next });
      }
      return;
    }
    try {
      await setDoc(doc(db, 'notifications', notif.id), stripUndefined(notif));
    } catch {
      // Non-blocking notification
    }
  };

  // Auth Methods
  const signInWithEmail = async (
    email: string,
    password: string,
    intendedRole: 'AUTO' | UserRole = 'AUTO'
  ): Promise<string | null> => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const emailLower = (cred.user.email || email).trim().toLowerCase();
      let resolvedProfile: UserAccount | null = null;
      let blockedByRules = false;

      try {
        const userSnap = await getDoc(doc(db, 'users', cred.user.uid));
        if (userSnap.exists()) {
          resolvedProfile = normalizeUserAccount({
            ...(userSnap.data() as UserAccount),
            id: cred.user.uid,
          });
        }
      } catch (fsErr) {
        if (isPermissionDeniedError(fsErr)) {
          blockedByRules = true;
          const cached = readCache(cred.user.uid);
          resolvedProfile = normalizeUserAccount(
            cached.profile ?? {
              id: cred.user.uid,
              name: isSoleAdminEmail(emailLower)
                ? cred.user.displayName || 'Rajat Yadav'
                : cred.user.displayName || emailLower.split('@')[0] || 'Member',
              email: emailLower,
              role: isSoleAdminEmail(emailLower) ? 'ADMIN' : 'TENANT',
              status: 'Active',
              phone: '',
              rentalHistory: [],
              createdAt: new Date().toISOString(),
            }
          );
        }
      }

      if (resolvedProfile && intendedRole !== 'AUTO' && !canAccessWorkspaceRole(resolvedProfile.role, intendedRole)) {
        await signOut(auth);
        return getAccessDeniedMessage(resolvedProfile.role, intendedRole);
      }

      if (resolvedProfile) {
        const targetWorkspace = intendedRole === 'AUTO' ? resolvedProfile.role : intendedRole;
        setCurrentUser(resolvedProfile);
        setActiveWorkspaceRole(targetWorkspace);
        writeCache(cred.user.uid, { profile: resolvedProfile });
        if (blockedByRules) {
          activateFallbackMode(cred.user.uid, resolvedProfile);
        }
      }

      closeAuthModal();
      notifyToast(`Welcome back, ${cred.user.displayName || cred.user.email}.`);
      return null;
    } catch (err) {
      return formatFirebaseAuthError(err);
    }
  };

  const signUpWithEmail = async (input: {
    name: string;
    email: string;
    password: string;
    phone: string;
    role: UserRole;
  }): Promise<string | null> => {
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        input.email.trim(),
        input.password
      );
      const emailLower = input.email.trim().toLowerCase();
      const finalName = isSoleAdminEmail(emailLower)
        ? input.name.trim() || 'Rajat Yadav'
        : input.name.trim();
      await updateProfile(cred.user, { displayName: finalName });

      const newProfile: UserAccount = {
        id: cred.user.uid,
        name: finalName,
        email: emailLower,
        role: input.role,
        status: 'Active',
        phone: input.phone.trim() || '',
        rentalHistory: [],
        createdAt: new Date().toISOString(),
      };

      writeCache(cred.user.uid, { profile: newProfile });
      setCurrentUser(newProfile);
      setActiveWorkspaceRole(newProfile.role);

      try {
        await setDoc(doc(db, 'users', cred.user.uid), stripUndefined(newProfile));
        await writeActivity(
          newProfile,
          'USERS',
          'Registered User Account',
          `${newProfile.name} (${newProfile.email}) signed up as ${newProfile.role}`
        );
      } catch (fsErr) {
        if (isPermissionDeniedError(fsErr)) {
          activateFallbackMode(cred.user.uid, newProfile);
        }
      }

      closeAuthModal();
      notifyToast(`Account created for ${newProfile.name}.`);
      return null;
    } catch (err) {
      return formatFirebaseAuthError(err);
    }
  };

  const signInWithGoogle = async (
    defaultRole: UserRole = 'TENANT',
    intendedRole: 'AUTO' | UserRole = 'AUTO'
  ): Promise<string | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const emailLower = (cred.user.email || '').trim().toLowerCase();
      const fallback: UserAccount = normalizeUserAccount({
        id: cred.user.uid,
        name: isSoleAdminEmail(emailLower)
          ? cred.user.displayName || 'Rajat Yadav'
          : cred.user.displayName || emailLower.split('@')[0] || 'Google User',
        email: emailLower,
        role: isSoleAdminEmail(emailLower) ? 'ADMIN' : defaultRole,
        status: 'Active',
        phone: cred.user.phoneNumber || '',
        rentalHistory: [],
        createdAt: new Date().toISOString(),
      });

      let resolvedProfile: UserAccount = fallback;
      let blockedByRules = false;

      try {
        const userRef = doc(db, 'users', cred.user.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, stripUndefined(fallback));
          resolvedProfile = fallback;
        } else {
          resolvedProfile = normalizeUserAccount({
            ...(snap.data() as UserAccount),
            id: cred.user.uid,
          });
        }
      } catch (fsErr) {
        const cached = readCache(cred.user.uid);
        resolvedProfile = normalizeUserAccount(cached.profile ?? fallback);
        if (isPermissionDeniedError(fsErr)) {
          blockedByRules = true;
        }
      }

      if (intendedRole !== 'AUTO' && !canAccessWorkspaceRole(resolvedProfile.role, intendedRole)) {
        await signOut(auth);
        return getAccessDeniedMessage(resolvedProfile.role, intendedRole);
      }

      const targetWorkspace = intendedRole === 'AUTO' ? resolvedProfile.role : intendedRole;
      setCurrentUser(resolvedProfile);
      setActiveWorkspaceRole(targetWorkspace);
      writeCache(cred.user.uid, { profile: resolvedProfile });
      if (blockedByRules) {
        activateFallbackMode(cred.user.uid, resolvedProfile);
      }

      closeAuthModal();
      notifyToast(`Signed in as ${cred.user.displayName || cred.user.email}.`);
      return null;
    } catch (err) {
      return formatFirebaseAuthError(err);
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
    setActiveWorkspaceRole('TENANT');
    notifyToast('Signed out of your account.', 'info');
  };

  const switchCurrentUserRole = async (role: UserRole) => {
    if (!currentUser) {
      openAuthModal('signin', 'Sign in to switch between workspace dashboards.');
      return;
    }
    if (!canAccessWorkspaceRole(currentUser.role, role)) {
      notifyToast(getAccessDeniedMessage(currentUser.role, role), 'error');
      return;
    }
    setActiveWorkspaceRole(role);
    notifyToast(`Switched to ${role.replace('_', ' ').toLowerCase()} workspace.`, 'info');
  };

  // Admin Operations
  const createUser = async (
    input: Pick<UserAccount, 'name' | 'email' | 'role' | 'phone'>
  ): Promise<boolean> => {
    if (!currentUser || currentUser.role !== 'ADMIN') return false;
    const normalizedEmail = input.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      notifyToast('An account with that email address already exists.', 'error');
      return false;
    }
    const newUser: UserAccount = {
      id: makeId('usr'),
      name: input.name.trim(),
      email: normalizedEmail,
      role: input.role,
      phone: input.phone.trim() || '+1 (555) 010-0000',
      status: 'Active',
      rentalHistory: [],
      createdAt: new Date().toISOString(),
    };
    const nextUsers = [newUser, ...users];
    setUsers(nextUsers);
    writeCache(currentUser.id, { users: nextUsers });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'users', newUser.id), stripUndefined(newUser));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    await writeActivity(
      currentUser,
      'USERS',
      'Created User Account',
      `Added ${newUser.name} (${newUser.email}) as ${newUser.role}`
    );
    notifyToast(`User ${newUser.name} created.`);
    return true;
  };

  const updateUser = async (
    userId: string,
    updates: Partial<Pick<UserAccount, 'name' | 'email' | 'role' | 'status' | 'phone'>>
  ) => {
    if (!currentUser || currentUser.role !== 'ADMIN') return;
    const nextUsers = users.map((u) => (u.id === userId ? { ...u, ...updates } : u));
    setUsers(nextUsers);
    writeCache(currentUser.id, { users: nextUsers });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'users', userId), stripUndefined(updates));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('User account updated.');
  };

  const deleteUser = async (userId: string) => {
    if (!currentUser || currentUser.role !== 'ADMIN' || userId === currentUser.id) return;
    const nextUsers = users.filter((u) => u.id !== userId);
    setUsers(nextUsers);
    writeCache(currentUser.id, { users: nextUsers });
    if (!firestoreBlocked) {
      try {
        await deleteDoc(doc(db, 'users', userId));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('User account deleted.');
  };

  const reviewPropertyListing = async (
    propertyId: string,
    status: 'APPROVED' | 'REJECTED',
    adminNote?: string
  ) => {
    if (!currentUser) return;
    const property = properties.find((p) => p.id === propertyId);
    if (!property) return;
    const updated: Property = {
      ...property,
      status,
      adminNote: adminNote?.trim() || property.adminNote,
      updatedAt: new Date().toISOString(),
    };
    const nextProps = [updated, ...firestoreProperties.filter((p) => p.id !== propertyId)];
    setFirestoreProperties(nextProps);
    writeCache(currentUser.id, { properties: nextProps });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'properties', propertyId), stripUndefined(updated));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    await writeNotification(
      property.managerId,
      'LISTING',
      status === 'APPROVED' ? 'Property Listing Approved' : 'Property Listing Rejected',
      `${property.title} was ${status.toLowerCase()} by ${currentUser.name}.`,
      'listings'
    );
    notifyToast(`${property.title} ${status.toLowerCase()}.`);
  };

  const updateSystemSettings = async (updates: Partial<SystemSettings>) => {
    if (!currentUser) return;
    const nextSettings: SystemSettings = {
      ...settings,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    setSettings(nextSettings);
    writeCache(currentUser.id, { settings: nextSettings });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'settings', 'global'), nextSettings);
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('System settings saved.');
  };

  const clearActivityLogs = async () => {
    if (!currentUser) return;
    const prev = activityLogs;
    setActivityLogs([]);
    writeCache(currentUser.id, { activityLogs: [] });
    if (!firestoreBlocked) {
      try {
        await Promise.all(prev.map((l) => deleteDoc(doc(db, 'activityLogs', l.id))));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('Activity log cleared.', 'info');
  };

  // Property Manager Operations
  const createProperty = async (
    input: Omit<
      Property,
      'id' | 'managerId' | 'status' | 'viewsCount' | 'inquiriesCount' | 'createdAt' | 'updatedAt'
    >
  ): Promise<Property | null> => {
    if (!currentUser) {
      openAuthModal('signin', 'Sign in as a Property Manager to list properties.');
      return null;
    }
    const now = new Date().toISOString();
    const initialStatus: PropertyStatus = settings.autoApproveListings ? 'APPROVED' : 'PENDING';
    const newProp: Property = {
      ...input,
      id: makeId('prop'),
      managerId: currentUser.id,
      managerName: currentUser.name,
      status: initialStatus,
      viewsCount: 0,
      inquiriesCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    const nextProps = [newProp, ...firestoreProperties];
    setFirestoreProperties(nextProps);
    writeCache(currentUser.id, { properties: nextProps });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'properties', newProp.id), stripUndefined(newProp));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    await writeActivity(
      currentUser,
      'LISTINGS',
      'Created Property Listing',
      `${newProp.title} (${newProp.city}) · ${initialStatus}`
    );
    notifyToast(
      initialStatus === 'APPROVED'
        ? `${newProp.title} published immediately.`
        : `${newProp.title} submitted for admin approval.`
    );
    return newProp;
  };

  const updateProperty = async (
    propertyId: string,
    updates: Partial<
      Pick<
        Property,
        | 'title'
        | 'address'
        | 'city'
        | 'neighborhood'
        | 'propertyType'
        | 'bedrooms'
        | 'bathrooms'
        | 'sqft'
        | 'monthlyRent'
        | 'description'
        | 'amenities'
        | 'imageUrl'
      >
    >
  ) => {
    const existing = properties.find((p) => p.id === propertyId);
    if (!existing || !currentUser) return;
    const updated: Property = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    const nextProps = [updated, ...firestoreProperties.filter((p) => p.id !== propertyId)];
    setFirestoreProperties(nextProps);
    writeCache(currentUser.id, { properties: nextProps });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'properties', propertyId), stripUndefined(updated));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast(`Property "${updated.title}" updated.`);
  };

  const deleteProperty = async (propertyId: string) => {
    if (!currentUser) return;
    const nextProps = firestoreProperties.filter((p) => p.id !== propertyId);
    setFirestoreProperties(nextProps);
    writeCache(currentUser.id, { properties: nextProps });
    if (!firestoreBlocked) {
      try {
        await deleteDoc(doc(db, 'properties', propertyId));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('Property listing removed.');
  };

  const updateApplicationStatus = async (
    applicationId: string,
    status: ApplicationStatus,
    managerNote?: string
  ) => {
    if (!currentUser) return;
    const app = applications.find((a) => a.id === applicationId);
    if (!app) return;
    const now = new Date().toISOString();
    const nextApps = applications.map((a) =>
      a.id === applicationId ? { ...a, status, managerNote, updatedAt: now } : a
    );
    setApplications(nextApps);
    writeCache(currentUser.id, { applications: nextApps });
    if (!firestoreBlocked) {
      try {
        await updateDoc(
          doc(db, 'bookings', applicationId),
          stripUndefined({ status, managerNote, updatedAt: now })
        );
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    await writeNotification(
      app.tenantId,
      'APPLICATION',
      `Booking Status: ${status.replace('_', ' ')}`,
      `Your booking for ${app.propertyTitle ?? 'the residence'} is now ${status.replace('_', ' ')}.`,
      'applications'
    );
    notifyToast(`Booking updated to ${status.replace('_', ' ')}.`);
  };

  const createAgreement = async (input: {
    propertyId: string;
    tenantId: string;
    applicationId?: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    securityDeposit: number;
    terms: string;
    sendImmediately: boolean;
  }): Promise<RentalAgreement | null> => {
    if (!currentUser) return null;
    const now = new Date().toISOString();
    const prop = properties.find((p) => p.id === input.propertyId);
    const tenant = users.find((u) => u.id === input.tenantId);
    const fee = Math.round((input.monthlyRent * settings.platformFeePercent) / 100);
    const status: AgreementStatus = input.sendImmediately ? 'PENDING_SIGNATURE' : 'DRAFT';

    const agreement: RentalAgreement = {
      id: makeId('agr'),
      propertyId: input.propertyId,
      propertyTitle: prop?.title,
      tenantId: input.tenantId,
      tenantName: tenant?.name,
      managerId: currentUser.id,
      managerName: currentUser.name,
      applicationId: input.applicationId,
      startDate: input.startDate,
      endDate: input.endDate,
      monthlyRent: input.monthlyRent,
      securityDeposit: input.securityDeposit,
      platformFeeAmount: fee,
      terms: input.terms,
      status,
      createdAt: now,
      updatedAt: now,
    };

    const nextAgr = [agreement, ...agreements];
    setAgreements(nextAgr);
    writeCache(currentUser.id, { agreements: nextAgr });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'agreements', agreement.id), stripUndefined(agreement));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    if (input.sendImmediately) {
      await writeNotification(
        input.tenantId,
        'AGREEMENT',
        'Rental Agreement Ready for Signature',
        `${currentUser.name} sent a lease agreement for ${prop?.title ?? 'your booking'}.`,
        'agreements'
      );
    }
    notifyToast(input.sendImmediately ? 'Agreement sent to tenant.' : 'Agreement saved as draft.');
    return agreement;
  };

  const updateAgreementStatus = async (agreementId: string, status: AgreementStatus) => {
    if (!currentUser) return;
    const agr = agreements.find((a) => a.id === agreementId);
    if (!agr) return;
    const now = new Date().toISOString();
    const nextAgr = agreements.map((a) =>
      a.id === agreementId ? { ...a, status, updatedAt: now } : a
    );
    setAgreements(nextAgr);
    writeCache(currentUser.id, { agreements: nextAgr });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'agreements', agreementId), { status, updatedAt: now });
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast(`Agreement status updated to ${status.replace('_', ' ')}.`);
  };

  // Tenant / Booking Operations
  const recordPropertyView = (propertyId: string) => {
    if (firestoreBlocked) return;
    const target = firestoreProperties.find((p) => p.id === propertyId);
    if (target) {
      updateDoc(doc(db, 'properties', propertyId), {
        viewsCount: target.viewsCount + 1,
      }).catch(() => {});
    }
  };

  const submitApplication = async (input: {
    propertyId: string;
    moveInDate: string;
    leaseTermMonths: number;
    monthlyIncome: number;
    occupants: number;
    message: string;
  }): Promise<boolean> => {
    if (!currentUser || !auth.currentUser) {
      openAuthModal('signin', 'Please sign in or create an account before booking a property.');
      return false;
    }

    const prop = properties.find((p) => p.id === input.propertyId);
    if (!prop) return false;

    const activeApps = allApplications.filter(
      (a) =>
        a.tenantId === currentUser.id &&
        (a.status === 'PENDING' || a.status === 'UNDER_REVIEW')
    );
    if (activeApps.length >= settings.maxActiveApplicationsPerTenant) {
      notifyToast(
        `Maximum of ${settings.maxActiveApplicationsPerTenant} active bookings reached.`,
        'error'
      );
      return false;
    }

    const alreadyApplied = allApplications.some(
      (a) =>
        a.propertyId === input.propertyId &&
        a.tenantId === currentUser.id &&
        a.status !== 'WITHDRAWN' &&
        a.status !== 'REJECTED'
    );
    if (alreadyApplied) {
      notifyToast('You already have an active booking for this property.', 'info');
      return false;
    }

    const now = new Date().toISOString();
    const booking: RentalApplication = {
      id: makeId('bkg'),
      propertyId: input.propertyId,
      propertyTitle: prop.title,
      propertyAddress: `${prop.address}, ${prop.city}`,
      monthlyRent: prop.monthlyRent,
      tenantId: currentUser.id,
      tenantName: currentUser.name,
      tenantEmail: currentUser.email,
      managerId: prop.managerId,
      moveInDate: input.moveInDate,
      leaseTermMonths: input.leaseTermMonths,
      monthlyIncome: input.monthlyIncome,
      occupants: input.occupants,
      message: input.message,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    const nextApps = [booking, ...applications];
    setApplications(nextApps);
    writeCache(currentUser.id, { applications: nextApps });

    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'bookings', booking.id), stripUndefined(booking));
        await writeNotification(
          prop.managerId,
          'APPLICATION',
          'New Property Booking Received',
          `${currentUser.name} submitted a booking for ${prop.title} (move-in ${input.moveInDate}).`,
          'applications'
        );
        await writeActivity(
          currentUser,
          'APPLICATIONS',
          'Submitted Property Booking',
          `${currentUser.name} booked ${prop.title} ($${prop.monthlyRent.toLocaleString()}/mo)`
        );
        notifyToast(`Booking saved to Firebase for ${prop.title}.`);
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
        notifyToast(`Booking saved locally for ${prop.title} (publish Firestore rules to sync).`, 'info');
      }
    } else {
      notifyToast(`Booking saved locally for ${prop.title}. Publish Firestore rules to sync to cloud.`, 'info');
    }
    return true;
  };

  const withdrawApplication = async (applicationId: string) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const nextApps = applications.map((a) =>
      a.id === applicationId ? { ...a, status: 'WITHDRAWN' as ApplicationStatus, updatedAt: now } : a
    );
    setApplications(nextApps);
    setExtraTenantApplications((prev) =>
      prev.map((a) =>
        a.id === applicationId ? { ...a, status: 'WITHDRAWN' as ApplicationStatus, updatedAt: now } : a
      )
    );
    writeCache(currentUser.id, { applications: nextApps });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'bookings', applicationId), {
          status: 'WITHDRAWN',
          updatedAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('Booking withdrawn.', 'info');
  };

  const signAgreement = async (agreementId: string) => {
    if (!currentUser) return;
    const agr = allAgreements.find((a) => a.id === agreementId);
    if (!agr) return;
    const now = new Date().toISOString();
    const nextAgr = agreements.map((a) =>
      a.id === agreementId
        ? { ...a, status: 'ACTIVE' as AgreementStatus, tenantSignedAt: now, updatedAt: now }
        : a
    );
    setAgreements(nextAgr);
    setExtraTenantAgreements((prev) =>
      prev.map((a) =>
        a.id === agreementId
          ? { ...a, status: 'ACTIVE' as AgreementStatus, tenantSignedAt: now, updatedAt: now }
          : a
      )
    );
    writeCache(currentUser.id, { agreements: nextAgr });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'agreements', agreementId), {
          status: 'ACTIVE',
          tenantSignedAt: now,
          updatedAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('Rental agreement countersigned and now active.');
  };

  const requestAgreementAction = async (
    agreementId: string,
    action: 'RENEWAL_REQUESTED' | 'TERMINATED'
  ) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const nextAgr = agreements.map((a) =>
      a.id === agreementId ? { ...a, status: action, updatedAt: now } : a
    );
    setAgreements(nextAgr);
    setExtraTenantAgreements((prev) =>
      prev.map((a) => (a.id === agreementId ? { ...a, status: action, updatedAt: now } : a))
    );
    writeCache(currentUser.id, { agreements: nextAgr });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'agreements', agreementId), {
          status: action,
          updatedAt: now,
        });
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast(
      action === 'RENEWAL_REQUESTED' ? 'Renewal request sent.' : 'Lease termination recorded.'
    );
  };

  const updateTenantProfile = async (
    updates: Partial<
      Pick<
        UserAccount,
        | 'name'
        | 'email'
        | 'phone'
        | 'occupation'
        | 'annualIncome'
        | 'emergencyContact'
        | 'rentalHistory'
      >
    >
  ) => {
    if (!currentUser) {
      openAuthModal('signin', 'Sign in to manage your personal profile.');
      return;
    }
    const updated = { ...currentUser, ...updates };
    setCurrentUser(updated);
    writeCache(currentUser.id, { profile: updated });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'users', currentUser.id), stripUndefined(updates));
        notifyToast('Profile and rental history saved to Firestore.');
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    } else {
      notifyToast('Profile saved locally. Publish Firestore rules to sync to cloud.', 'info');
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    if (!currentUser) return;
    const nextNotifs = notifications.map((n) =>
      n.id === notificationId ? { ...n, isRead: true } : n
    );
    setNotifications(nextNotifs);
    writeCache(currentUser.id, { notifications: nextNotifs });
    if (!firestoreBlocked) {
      try {
        await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
  };

  const markAllNotificationsRead = async () => {
    if (!currentUser) return;
    const unread = notifications.filter((n) => !n.isRead);
    const nextNotifs = notifications.map((n) => ({ ...n, isRead: true }));
    setNotifications(nextNotifs);
    writeCache(currentUser.id, { notifications: nextNotifs });
    if (!firestoreBlocked) {
      try {
        await Promise.all(
          unread.map((n) => updateDoc(doc(db, 'notifications', n.id), { isRead: true }))
        );
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('All notifications marked as read.', 'info');
  };

  const sendMessage = async (input: {
    receiverId: string;
    propertyId?: string;
    content: string;
  }) => {
    if (!currentUser) {
      openAuthModal('signin', 'Sign in to send messages.');
      return;
    }
    const trimmed = input.content.trim();
    if (!trimmed) return;
    const msg: Message = {
      id: makeId('msg'),
      senderId: currentUser.id,
      senderName: currentUser.name,
      receiverId: input.receiverId,
      propertyId: input.propertyId,
      content: trimmed,
      isRead: false,
      sentAt: new Date().toISOString(),
    };
    const nextSent = [...sentMessages, msg];
    setSentMessages(nextSent);
    writeCache(currentUser.id, { messages: [...nextSent, ...receivedMessages] });
    if (!firestoreBlocked) {
      try {
        await setDoc(doc(db, 'messages', msg.id), stripUndefined(msg));
      } catch (err) {
        handleFirestoreError(err, currentUser.id);
      }
    }
    notifyToast('Message sent.');
  };

  const markConversationRead = async (partnerId: string) => {
    if (!currentUser || firestoreBlocked) return;
    const unread = receivedMessages.filter(
      (m) => m.senderId === partnerId && m.receiverId === currentUser.id && !m.isRead
    );
    for (const m of unread) {
      updateDoc(doc(db, 'messages', m.id), { isRead: true }).catch(() => {});
    }
  };

  return (
    <RealEstateContext.Provider
      value={{
        authReady,
        firebaseUser,
        isAuthenticated: Boolean(firebaseUser && currentUser),
        currentUser,
        activeWorkspaceRole,
        users,
        properties,
        applications: allApplications,
        agreements: allAgreements,
        messages,
        notifications,
        activityLogs,
        settings,
        toasts,
        firestoreNotice,
        firestoreBlocked,
        retryFirestoreSync,
        dismissFirestoreNotice,
        dismissToast,
        notifyToast,
        authModalOpen,
        authModalMode,
        authPromptReason,
        openAuthModal,
        closeAuthModal,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOutUser,
        switchCurrentUserRole,
        createUser,
        updateUser,
        deleteUser,
        reviewPropertyListing,
        updateSystemSettings,
        clearActivityLogs,
        createProperty,
        updateProperty,
        deleteProperty,
        updateApplicationStatus,
        createAgreement,
        updateAgreementStatus,
        recordPropertyView,
        submitApplication,
        withdrawApplication,
        signAgreement,
        requestAgreementAction,
        updateTenantProfile,
        markNotificationRead,
        markAllNotificationsRead,
        sendMessage,
        markConversationRead,
      }}
    >
      {children}
    </RealEstateContext.Provider>
  );
}

export function useRealEstate() {
  const ctx = useContext(RealEstateContext);
  if (!ctx) {
    throw new Error('useRealEstate must be used within RealEstateProvider');
  }
  return ctx;
}
