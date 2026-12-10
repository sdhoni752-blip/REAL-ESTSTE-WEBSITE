import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBgxTce_iEeV1FJqi_NOqShEpNxhofyaeM',
  authDomain: 'keystone-estates-e47db.firebaseapp.com',
  projectId: 'keystone-estates-e47db',
  storageBucket: 'keystone-estates-e47db.firebasestorage.app',
  messagingSenderId: '619951389411',
  appId: '1:619951389411:web:f1eaccdd08feb1d86763d6',
};

export const SOLE_ADMIN_EMAIL = 'rajatyadav0401@gmail.com';

export function isSoleAdminEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === SOLE_ADMIN_EMAIL;
}

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_RULES_CONSOLE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/rules`;

export const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    function isSignedIn() {
      return request.auth != null;
    }
    function hasUserDoc() {
      return isSignedIn() && exists(/databases/$(database)/documents/users/$(request.auth.uid));
    }
    function userRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }
    function isPrimaryAdminEmail() {
      return isSignedIn() &&
        ('email' in request.auth.token) &&
        request.auth.token.email.lower() == '${SOLE_ADMIN_EMAIL}';
    }
    function isAdmin() {
      return (hasUserDoc() && userRole() == 'ADMIN') || isPrimaryAdminEmail();
    }
    function isManager() {
      return hasUserDoc() && userRole() == 'PROPERTY_MANAGER';
    }
    match /users/{userId} {
      allow get: if isSignedIn() && (request.auth.uid == userId || isAdmin() || isManager());
      allow list: if isSignedIn() && (isAdmin() || isManager());
      allow create: if isSignedIn() && request.auth.uid == userId &&
        request.resource.data.role in ['TENANT', 'PROPERTY_MANAGER', 'ADMIN'];
      allow update: if isSignedIn() && (
        (request.auth.uid == userId && request.resource.data.role == resource.data.role) ||
        isAdmin()
      );
      allow delete: if isAdmin() && request.auth.uid != userId;
    }
    match /properties/{propertyId} {
      allow read: if true;
      allow create: if isSignedIn() && (isManager() || isAdmin());
      allow update: if isSignedIn() && (resource.data.managerId == request.auth.uid || isAdmin());
      allow delete: if isSignedIn() && (resource.data.managerId == request.auth.uid || isAdmin());
    }
    match /bookings/{bookingId} {
      allow read: if isSignedIn() && (resource.data.tenantId == request.auth.uid || resource.data.managerId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && request.resource.data.tenantId == request.auth.uid;
      allow update: if isSignedIn() && (resource.data.tenantId == request.auth.uid || resource.data.managerId == request.auth.uid || isAdmin());
      allow delete: if isAdmin();
    }
    match /agreements/{agreementId} {
      allow read: if isSignedIn() && (resource.data.tenantId == request.auth.uid || resource.data.managerId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && (isManager() || isAdmin());
      allow update: if isSignedIn() && (resource.data.tenantId == request.auth.uid || resource.data.managerId == request.auth.uid || isAdmin());
    }
    match /messages/{messageId} {
      allow read: if isSignedIn() && (resource.data.senderId == request.auth.uid || resource.data.receiverId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && request.resource.data.senderId == request.auth.uid;
      allow update: if isSignedIn() && resource.data.receiverId == request.auth.uid;
    }
    match /notifications/{notificationId} {
      allow read: if isSignedIn() && resource.data.userId == request.auth.uid;
      allow create: if isSignedIn();
      allow update: if isSignedIn() && resource.data.userId == request.auth.uid;
    }
    match /activityLogs/{logId} {
      allow read: if isAdmin();
      allow create: if isSignedIn();
      allow delete: if isAdmin();
    }
    match /settings/{settingId} {
      allow read: if true;
      allow write: if isAdmin();
    }
  }
}`;

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export function isPermissionDeniedError(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'permission-denied' ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission-denied')
  );
}

export function formatFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been suspended.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Invalid email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in your Firebase Console (Authentication → Sign-in method).';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completion.';
    case 'auth/unauthorized-domain':
      return 'This domain must be added to Authorized Domains in Firebase Console → Authentication → Settings.';
    default:
      return error instanceof Error ? error.message : 'Authentication failed. Please try again.';
  }
}
