import {initializeApp} from 'firebase/app';
import {getAnalytics, isSupported} from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {doc, getDocFromServer, getFirestore} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAU75F_KAQ6JuvIUCRncI1Pky3Co-DYNeU',
  authDomain: 'taskflow-4c2f3.firebaseapp.com',
  projectId: 'taskflow-4c2f3',
  storageBucket: 'taskflow-4c2f3.firebasestorage.app',
  messagingSenderId: '874767302078',
  appId: '1:874767302078:web:4488211fddb946bdf14def',
  measurementId: 'G-WLGKEY3514',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const analyticsPromise = isSupported()
  .then((ok) => (ok ? getAnalytics(app) : null))
  .catch(() => null);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): string {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code || '')
      : '';
  const msg = errInfo.error;
  if (/permission-denied/i.test(code) || /permission-denied|insufficient permissions/i.test(msg)) {
    return 'የዳታቤዝ ፈቃድ የለም። በ Firebase Console (taskflow-4c2f3) → Firestore Database → Rules ውስጥ የተዘመነውን ህግ ለጥፈው Publish ይጫኑ።';
  }
  if (/resource-exhausted/i.test(code) || /resource-exhausted/i.test(msg)) {
    return 'የዳታቤዝ የዕለት ገደብ ተሞልቷል፤ እባክዎ ትንሽ ቆይተው ይሞክሩ።';
  }
  if (/unavailable/i.test(code) || /offline|unavailable/i.test(msg)) {
    return 'ከዳታቤዝ ጋር መገናኘት አልተቻለም። የኢንተርኔት ግንኙነትዎን ያረጋግጡ።';
  }
  return `የዳታቤዝ ስህተት ተፈጥሯል፦ ${msg.slice(0, 90)}`;
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration or internet connection.');
      return false;
    }
    // permission-denied on test/connection confirms live server reachability
    return true;
  }
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutUser() {
  return signOut(auth);
}
