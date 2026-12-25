import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  inMemoryPersistence,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  sendPasswordResetEmail,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// Configure storage persistence safely on boot (never await inside click handlers)
void setPersistence(auth, browserLocalPersistence).catch(() =>
  setPersistence(auth, browserSessionPersistence).catch(() =>
    setPersistence(auth, inMemoryPersistence).catch(() => undefined),
  ),
);

export const isTopLevelWindow = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.self === window.top;
  } catch {
    return false;
  }
};

export const isMobileBrowser = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|IEMobile|Opera Mini/i.test(navigator.userAgent);
};

export const isInAppBrowser = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|wv\)|Twitter|Snapchat|LinkedInApp/i.test(
    navigator.userAgent,
  );
};

export const signInWithGoogle = () => {
  // Call signInWithPopup synchronously inside the user tap so mobile browsers allow the popup
  return signInWithPopup(auth, googleAuthProvider).catch((err: unknown) => {
    const code = (err as { code?: string })?.code ?? '';
    if (
      (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
      isTopLevelWindow()
    ) {
      return signInWithRedirect(auth, googleAuthProvider).then(() => null);
    }
    throw err;
  });
};

export const signInWithGoogleRedirect = () => {
  return signInWithRedirect(auth, googleAuthProvider);
};

export const checkRedirectSignInResult = async () => {
  if (!isTopLevelWindow()) return null;
  return getRedirectResult(auth);
};

export const logOut = () => signOut(auth);
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email);

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
