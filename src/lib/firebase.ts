import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

let activeSignInPromise: Promise<UserCredential> | null = null;

export async function signInWithGoogle(): Promise<UserCredential> {
  if (activeSignInPromise) return activeSignInPromise;

  const attempt = async (): Promise<UserCredential> => {
    try {
      return await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
      // Fallback for strict desktop privacy / embedded iframe storage restrictions
      if (code === 'auth/web-storage-unsupported' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await setPersistence(auth, browserSessionPersistence);
        } catch {
          await setPersistence(auth, inMemoryPersistence);
        }
        return await signInWithPopup(auth, googleProvider);
      }
      throw err;
    }
  };

  activeSignInPromise = attempt().finally(() => {
    activeSignInPromise = null;
  });

  return activeSignInPromise;
}

export function formatAuthError(error: unknown, lang: 'he' | 'en'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  if (code === 'auth/popup-blocked') {
    return lang === 'he'
      ? 'הדפדפן חסם את חלון ההתחברות של Google (Pop-up). אשר חלונות קופצים בשורת הכתובת למעלה ונסה שוב.'
      : 'Your browser blocked the Google sign-in pop-up. Allow pop-ups in the address bar and try again.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return lang === 'he'
      ? isInIframe
        ? 'חלון ההתחברות נסגר לפני השלמת הכניסה. אם הדפדפן במחשב חוסם עוגיות בחלון מוטמע, פתח את האפליקציה בלשונית נפרדת.'
        : 'חלון ההתחברות נסגר לפני השלמת הכניסה. נסה שוב ובחר את חשבון Google שלך.'
      : isInIframe
        ? 'Sign-in window closed before completing. If your desktop browser blocks embedded cookies, open the app in its own tab.'
        : 'Sign-in pop-up was closed before finishing. Try again and select your Google account.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return lang === 'he'
      ? 'נפתחה בקשת התחברות כפולה. לחץ פעם אחת על הכפתור והמתן לחלון Google.'
      : 'Another sign-in popup was already open. Click once and wait for the Google window.';
  }
  if (code === 'auth/unauthorized-domain') {
    return lang === 'he'
      ? `כתובת האתר (${typeof window !== 'undefined' ? window.location.hostname : ''}) אינה מורשית להתחברות ב-Firebase. פתח את האפליקציה דרך הקישור הראשי.`
      : `This domain (${typeof window !== 'undefined' ? window.location.hostname : ''}) is not authorized in Firebase Auth. Open the app via its main URL.`;
  }
  if (code === 'auth/operation-not-supported-in-this-environment' || code === 'auth/web-storage-unsupported') {
    return lang === 'he'
      ? 'הדפדפן במחשב חוסם עוגיות צד-שלישי בתוך חלון מוטמע. פתח את האפליקציה בלשונית רגילה או אפשר עוגיות.'
      : 'Your browser blocks third-party storage inside an embedded frame. Open the app in a regular tab or enable cookies.';
  }
  if (code === 'auth/network-request-failed') {
    return lang === 'he'
      ? 'שגיאת רשת בהתחברות ל-Google. בדוק את חיבור האינטרנט ונסה שוב.'
      : 'Network error while signing in with Google. Check your connection and retry.';
  }

  const msg = error instanceof Error ? error.message : String(error || '');
  return lang === 'he'
    ? `ההתחברות נכשלה (${code || msg || 'שגיאה לא ידועה'}). נסה לפתוח את האפליקציה בלשונית חדשה ולאפשר חלונות קופצים.`
    : `Sign-in failed (${code || msg || 'Unknown error'}). Try opening the app in a new tab and allowing pop-ups.`;
}

export async function signOutTrainer() {
  return signOut(auth);
}

testConnection();
