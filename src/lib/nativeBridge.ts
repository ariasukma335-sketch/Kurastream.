interface NativeStatusBarPlugin {
  setOverlaysWebView?: (opts: {overlay: boolean}) => Promise<void>;
  setBackgroundColor?: (opts: {color: string}) => Promise<void>;
  setStyle?: (opts: {style: 'DARK' | 'LIGHT' | 'DEFAULT'}) => Promise<void>;
  show?: () => Promise<void>;
  hide?: () => Promise<void>;
}

interface NativeScreenOrientationPlugin {
  lock?: (opts: {orientation: 'landscape' | 'portrait' | 'any' | 'landscape-primary'}) => Promise<void>;
  unlock?: () => Promise<void>;
}

interface CapacitorBridgeGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    StatusBar?: NativeStatusBarPlugin;
    ScreenOrientation?: NativeScreenOrientationPlugin;
    FirebaseAuthentication?: {
      signInWithGoogle: (opts?: {
        skipNativeAuth?: boolean;
        useCredentialManager?: boolean;
      }) => Promise<{
        credential?: {idToken?: string | null; accessToken?: string | null};
        result?: {idToken?: string | null};
      }>;
      signOut?: () => Promise<void>;
    };
  };
}

function getCapacitorGlobal(): CapacitorBridgeGlobal | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as {Capacitor?: CapacitorBridgeGlobal}).Capacitor ?? null;
}

export function isNativeCapacitorApp(): boolean {
  return Boolean(getCapacitorGlobal()?.isNativePlatform?.());
}

/**
 * Ensures Android APK does not draw behind the system status bar
 * and keeps crisp white status bar icons over the dark #07070B theme.
 */
export function configureNativeSystemBars(): void {
  const cap = getCapacitorGlobal();
  if (!cap?.isNativePlatform?.()) return;
  const sb = cap.Plugins?.StatusBar;
  if (!sb) return;
  void sb.setOverlaysWebView?.({overlay: false}).catch(() => {});
  void sb.setBackgroundColor?.({color: '#07070B'}).catch(() => {});
  void sb.setStyle?.({style: 'DARK'}).catch(() => {});
  void sb.show?.().catch(() => {});
}

/**
 * Temporarily hides the status bar only during active fullscreen video playback
 * and restores it cleanly when leaving fullscreen or closing the episode.
 */
export function setFullscreenSystemBars(hidden: boolean): void {
  const cap = getCapacitorGlobal();
  if (!cap?.isNativePlatform?.()) return;
  const sb = cap.Plugins?.StatusBar;
  if (!sb) return;
  if (hidden) {
    void sb.hide?.().catch(() => {});
  } else {
    void sb.setOverlaysWebView?.({overlay: false}).catch(() => {});
    void sb.setBackgroundColor?.({color: '#07070B'}).catch(() => {});
    void sb.setStyle?.({style: 'DARK'}).catch(() => {});
    void sb.show?.().catch(() => {});
  }
}

export async function lockLandscapeOrientation(): Promise<void> {
  const cap = getCapacitorGlobal();
  const nativeOrient = cap?.isNativePlatform?.() ? cap.Plugins?.ScreenOrientation : undefined;
  if (nativeOrient?.lock) {
    try {
      await nativeOrient.lock({orientation: 'landscape'});
      return;
    } catch {
      // Fall through to web orientation API
    }
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Unsupported browsers fall back gracefully
  }
}

export async function unlockScreenOrientation(): Promise<void> {
  const cap = getCapacitorGlobal();
  const nativeOrient = cap?.isNativePlatform?.() ? cap.Plugins?.ScreenOrientation : undefined;
  if (nativeOrient?.unlock) {
    try {
      await nativeOrient.unlock();
      return;
    } catch {
      // Fall through to web orientation API
    }
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      unlock?: () => void;
    };
    if (orientation && typeof orientation.unlock === 'function') {
      orientation.unlock();
    }
  } catch {
    // Ignore unsupported errors
  }
}
