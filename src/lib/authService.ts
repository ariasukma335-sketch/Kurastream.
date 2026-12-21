import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import {
  FIREBASE_OAUTH_CLIENT_ID,
  FIREBASE_PROJECT_ID,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';

interface NativeFirebaseAuthPlugin {
  signInWithGoogle: (opts?: {
    skipNativeAuth?: boolean;
    useCredentialManager?: boolean;
  }) => Promise<{
    credential?: {idToken?: string | null; accessToken?: string | null};
    result?: {idToken?: string | null};
  }>;
  signOut?: () => Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    FirebaseAuthentication?: NativeFirebaseAuthPlugin;
  };
}

interface GoogleGisId {
  initialize: (cfg: {
    client_id: string;
    callback: (res: {credential?: string}) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  prompt: (listener?: (notification: {
    isNotDisplayed?: () => boolean;
    isSkippedMoment?: () => boolean;
    isDismissedMoment?: () => boolean;
  }) => void) => void;
  cancel: () => void;
}

declare global {
  interface Window {
    Capacitor?: CapacitorGlobal;
    google?: {
      accounts?: {
        id?: GoogleGisId;
      };
    };
  }
}

function getNativeFirebaseAuth(): NativeFirebaseAuthPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = window.Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  return cap.Plugins?.FirebaseAuthentication ?? null;
}

export function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.Capacitor?.isNativePlatform?.());
}

export function isNativeGoogleSignInAvailable(): boolean {
  return Boolean(getNativeFirebaseAuth());
}

export class AuthErrorWithHelp extends Error {
  providerDisabled?: boolean;
  consoleUrl?: string;
  consoleLabel?: string;

  constructor(
    message: string,
    opts?: {providerDisabled?: boolean; unauthorizedDomain?: boolean},
  ) {
    super(message);
    this.name = 'AuthErrorWithHelp';
    this.providerDisabled = opts?.providerDisabled;
    if (opts?.providerDisabled) {
      this.consoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;
      this.consoleLabel = 'Buka Pengaturan Auth Firebase Console';
    } else if (opts?.unauthorizedDomain) {
      this.consoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;
      this.consoleLabel = 'Tambahkan Domain di Firebase Console';
    }
  }
}

export function normalizeUsername(raw: string): {
  display: string;
  lower: string;
  syntheticEmail: string;
} {
  const cleaned = raw.trim().replace(/^@+/, '');
  if (!/^[a-zA-Z0-9_.]{3,24}$/.test(cleaned)) {
    throw new AuthErrorWithHelp(
      'Username harus 3–24 karakter dan hanya boleh huruf, angka, underscore (_), atau titik (.).',
    );
  }
  const lower = cleaned.toLowerCase();
  return {
    display: cleaned,
    lower,
    syntheticEmail: `${lower}@users.kurastream.app`,
  };
}

export async function ensureUserProfileTransaction(
  user: User,
  options: {provider: 'google' | 'username'; username?: string},
): Promise<{memberId: string; isNew: boolean}> {
  const userRef = doc(db, 'users', user.uid);
  const counterRef = doc(db, 'counters', 'members');
  const unameLower = options.username?.toLowerCase();
  const unameRef = unameLower ? doc(db, 'usernames', unameLower) : null;

  let result: {memberId: string; isNew: boolean};
  try {
    result = await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (userSnap.exists()) {
        const existingData = userSnap.data();
        return {
          memberId: String(existingData.memberId || existingData.memberNumber || '1'),
          isNew: false,
        };
      }

      const counterSnap = await tx.get(counterRef);
      const unameSnap = unameRef ? await tx.get(unameRef) : null;

      if (unameSnap && unameSnap.exists() && unameSnap.data().uid !== user.uid) {
        throw new AuthErrorWithHelp('Username tersebut sudah digunakan akun lain.');
      }

      const assignedNumber = counterSnap.exists()
        ? Math.max(1, Number(counterSnap.data().lastId || 0) + 1)
        : 1;

      if (!counterSnap.exists()) {
        tx.set(counterRef, {
          lastId: 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(counterRef, {
          lastId: assignedNumber,
          updatedAt: serverTimestamp(),
        });
      }

      if (unameRef && options.username) {
        tx.set(unameRef, {
          uid: user.uid,
          username: options.username.slice(0, 24),
          memberNumber: assignedNumber,
          createdAt: serverTimestamp(),
        });
      }

      const displayName = (options.username || user.displayName || 'Otaku KuraStream')
        .trim()
        .slice(0, 50);

      const profileDoc: Record<string, unknown> = {
        uid: user.uid,
        memberNumber: assignedNumber,
        memberId: String(assignedNumber),
        name: displayName,
        provider: options.provider,
        watchSeconds: 0,
        isPremium: false,
        bannerId: 'shadow-monarch',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (options.username && unameLower) {
        profileDoc.username = options.username.slice(0, 24);
        profileDoc.usernameLower = unameLower.slice(0, 24);
      }

      tx.set(userRef, profileDoc);

      return {
        memberId: String(assignedNumber),
        isNew: true,
      };
    });
  } catch (error) {
    if (error instanceof AuthErrorWithHelp) {
      throw error;
    }
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
    throw error;
  }

  if (options.provider === 'google' && user.email) {
    setDoc(
      doc(db, 'users', user.uid, 'private', 'account'),
      {
        email: user.email,
        updatedAt: serverTimestamp(),
      },
      {merge: true},
    ).catch(() => {});
  }

  return result;
}

function mapFirebaseAuthError(error: unknown): AuthErrorWithHelp {
  if (error instanceof AuthErrorWithHelp) return error;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code)
      : '';

  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return new AuthErrorWithHelp(
      'Login Username/Password perlu diaktifkan dulu di Firebase Console (Authentication → Sign-in method → Email/Password). Atau gunakan Masuk dengan Google yang sudah aktif sekarang.',
      {providerDisabled: true},
    );
  }
  if (code === 'auth/email-already-in-use') {
    return new AuthErrorWithHelp(
      'Username tersebut sudah terdaftar. Silakan pindah ke tab Masuk atau gunakan username lain.',
    );
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new AuthErrorWithHelp('Username atau kata sandi tidak cocok.');
  }
  if (code === 'auth/weak-password') {
    return new AuthErrorWithHelp('Kata sandi minimal 6 karakter.');
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
    return new AuthErrorWithHelp(
      `Domain "${host}" belum diizinkan di Firebase Authentication (${FIREBASE_PROJECT_ID}). Tambahkan domain tersebut di Authentication → Settings → Authorized domains, lalu coba login lagi.`,
      {unauthorizedDomain: true},
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new AuthErrorWithHelp('Jendela login Google ditutup sebelum selesai.');
  }
  if (code === 'auth/popup-blocked') {
    return new AuthErrorWithHelp(
      'Popup login Google diblokir browser. Izinkan popup lalu coba lagi.',
    );
  }
  if (code === 'auth/network-request-failed') {
    return new AuthErrorWithHelp(
      'Koneksi ke server Google/Firebase gagal. Periksa internet atau nonaktifkan pemblokir iklan lalu coba lagi.',
    );
  }
  if (code === 'auth/web-storage-unsupported') {
    return new AuthErrorWithHelp(
      'Browser/WebView memblokir penyimpanan sesi yang dibutuhkan untuk login Google. Gunakan Chrome/Safari atau tab Username.',
    );
  }
  if (code === 'auth/too-many-requests') {
    return new AuthErrorWithHelp('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
  }
  return new AuthErrorWithHelp(
    error instanceof Error ? error.message : 'Gagal melakukan autentikasi.',
  );
}

export async function loginWithGoogleIdToken(
  idToken: string,
): Promise<{memberId: string; isNew: boolean}> {
  try {
    const credential = GoogleAuthProvider.credential(idToken);
    const cred = await signInWithCredential(auth, credential);
    return await ensureUserProfileTransaction(cred.user, {provider: 'google'});
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

function canUseFedcmOneTap(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self !== window.top) return false;
  } catch {
    return false;
  }
  const docAny = document as Document & {
    permissionsPolicy?: {allowsFeature?: (name: string) => boolean};
    featurePolicy?: {allowsFeature?: (name: string) => boolean};
  };
  const policy = docAny.permissionsPolicy || docAny.featurePolicy;
  if (policy?.allowsFeature) {
    try {
      if (!policy.allowsFeature('identity-credentials-get')) return false;
    } catch {
      // Ignore unsupported policy query
    }
  }
  return true;
}

export function startGoogleOneTap(
  onCredential: (idToken: string) => void,
): () => void {
  if (
    typeof window === 'undefined' ||
    isNativeGoogleSignInAvailable() ||
    !FIREBASE_OAUTH_CLIENT_ID ||
    !canUseFedcmOneTap()
  ) {
    return () => {};
  }

  let cancelled = false;
  let attempts = 0;
  let timer: number | null = null;

  const initAndPrompt = () => {
    if (cancelled) return;
    const gis = window.google?.accounts?.id;
    if (!gis) {
      if (attempts < 10) {
        attempts += 1;
        timer = window.setTimeout(initAndPrompt, 350);
      }
      return;
    }
    try {
      gis.initialize({
        client_id: FIREBASE_OAUTH_CLIENT_ID,
        callback: (response) => {
          if (!cancelled && response?.credential) {
            onCredential(response.credential);
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
      });
      gis.prompt();
    } catch {
      // Silently ignore if origin is not yet authorized in Google Cloud Console
    }
  };

  initAndPrompt();

  return () => {
    cancelled = true;
    if (timer !== null) window.clearTimeout(timer);
    try {
      window.google?.accounts?.id?.cancel();
    } catch {
      // Ignore cleanup errors
    }
  };
}

export async function loginWithGoogle(): Promise<{memberId: string; isNew: boolean}> {
  const nativeAuth = getNativeFirebaseAuth();
  if (nativeAuth) {
    const attemptNativeGoogle = async (useCredentialManager: boolean) => {
      const res = await nativeAuth.signInWithGoogle({
        skipNativeAuth: true,
        useCredentialManager,
      });
      const idToken = res?.credential?.idToken || res?.result?.idToken;
      if (!idToken) {
        throw new Error('NO_ID_TOKEN');
      }
      return idToken;
    };

    try {
      let idToken: string;
      try {
        idToken = await attemptNativeGoogle(true);
      } catch (firstErr) {
        const firstMsg = (firstErr instanceof Error ? firstErr.message : String(firstErr)).toLowerCase();
        if (firstMsg.includes('cancel')) {
          throw firstErr;
        }
        // Fallback to classic Google Play Services "Pilih akun" dialog directly inside APK
        // (avoids Credential Manager failures on MIUI/HyperOS/older Android devices)
        idToken = await attemptNativeGoogle(false);
      }
      return await loginWithGoogleIdToken(idToken);
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      if (msg.includes('cancel')) {
        throw new AuthErrorWithHelp('Pemilihan akun Google dibatalkan.');
      }
      if (msg === 'no_id_token') {
        throw new AuthErrorWithHelp(
          'Token akun Google tidak diterima dari perangkat. Pastikan google-services.json & SHA-1 APK sudah sesuai di Firebase Console.',
          {unauthorizedDomain: true},
        );
      }
      if (
        msg.includes('10:') ||
        msg.includes('developer_error') ||
        msg.includes('developer error') ||
        msg.includes('no credential') ||
        msg.includes('matching credential')
      ) {
        throw new AuthErrorWithHelp(
          `Login Google native APK belum cocok dengan Firebase Console (${FIREBASE_PROJECT_ID}). Pastikan package "app.kurastream.mobile", SHA-1 debug APK (dari GitHub Actions), dan secret GOOGLE_SERVICES_JSON sudah terpasang.`,
          {unauthorizedDomain: true},
        );
      }
      const rawDetail = error instanceof Error ? error.message : String(error);
      throw new AuthErrorWithHelp(
        `Login Google APK gagal: ${rawDetail.slice(0, 160)}. Pastikan SHA-1 & google-services.json cocok, atau masuk lewat tab Username.`,
        {unauthorizedDomain: true},
      );
    }
  }

  // Never open a web browser popup when running inside the native Android APK shell
  if (isNativeCapacitorRuntime()) {
    throw new AuthErrorWithHelp(
      'Plugin login Google native belum aktif di APK ini. Bangun ulang APK dengan build-android-apk.yml terbaru agar dialog Pilih Akun Google berjalan langsung di aplikasi tanpa membuka browser.',
    );
  }

  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return await ensureUserProfileTransaction(cred.user, {provider: 'google'});
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

export async function registerWithUsername(
  rawUsername: string,
  password: string,
): Promise<{memberId: string; isNew: boolean}> {
  const {display, syntheticEmail} = normalizeUsername(rawUsername);
  if (password.length < 6) {
    throw new AuthErrorWithHelp('Kata sandi minimal 6 karakter.');
  }

  let createdUser: User | null = null;
  try {
    const cred = await createUserWithEmailAndPassword(auth, syntheticEmail, password);
    createdUser = cred.user;
    await updateProfile(cred.user, {displayName: display}).catch(() => {});
    return await ensureUserProfileTransaction(cred.user, {
      provider: 'username',
      username: display,
    });
  } catch (error) {
    if (createdUser) {
      await deleteUser(createdUser).catch(() => {});
    }
    throw mapFirebaseAuthError(error);
  }
}

export async function loginWithUsername(
  rawUsername: string,
  password: string,
): Promise<{memberId: string; isNew: boolean}> {
  const {display, syntheticEmail} = normalizeUsername(rawUsername);
  if (!password) {
    throw new AuthErrorWithHelp('Masukkan kata sandi akun kamu.');
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, syntheticEmail, password);
    return await ensureUserProfileTransaction(cred.user, {
      provider: 'username',
      username: display,
    });
  } catch (error) {
    throw mapFirebaseAuthError(error);
  }
}

export async function logoutAccount(): Promise<void> {
  const nativeAuth = getNativeFirebaseAuth();
  if (nativeAuth?.signOut) {
    await nativeAuth.signOut().catch(() => {});
  }
  await signOut(auth);
}
