interface CapacitorAppPlugin {
  addListener?: (
    eventName: 'backButton',
    listener: (info: { canGoBack?: boolean }) => void,
  ) => Promise<{ remove: () => void }> | { remove: () => void };
  exitApp?: () => void;
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    Plugins?: {
      App?: CapacitorAppPlugin;
    };
  };
}

/**
 * Exits the native Android wrapper cleanly when running inside Capacitor.
 * Returns true if a native exit call was dispatched.
 */
export function exitAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const capApp = (window as CapacitorWindow).Capacitor?.Plugins?.App;
  if (capApp?.exitApp) {
    try {
      capApp.exitApp();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Subscribes to Android hardware Back button events across:
 * 1) Capacitor @capacitor/app plugin (`backButton`), when present at runtime
 * 2) Cordova / Android WebView DOM `backbutton` event
 * 3) History `popstate` sentinel guard so WebView back presses stay inside the app
 */
export function subscribeAndroidBackButton(onBack: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  let disposed = false;
  let capHandle: { remove: () => void } | null = null;

  const isMobileWebView =
    Boolean((window as CapacitorWindow).Capacitor) ||
    /android/i.test(navigator.userAgent || '');

  // Push one guard history entry on Android WebView so hardware back fires popstate instead of closing immediately
  if (isMobileWebView) {
    try {
      window.history.pushState({ griddGuard: true }, '');
    } catch {
      // ignore restricted history environments
    }
  }

  const onPopState = () => {
    if (disposed) return;
    onBack();
    if (isMobileWebView) {
      try {
        window.history.pushState({ griddGuard: true }, '');
      } catch {
        // ignore
      }
    }
  };

  const onCordovaBack = (e: Event) => {
    e.preventDefault();
    if (!disposed) onBack();
  };

  document.addEventListener('backbutton', onCordovaBack);
  window.addEventListener('popstate', onPopState);

  const capApp = (window as CapacitorWindow).Capacitor?.Plugins?.App;
  if (capApp?.addListener) {
    try {
      const maybeHandle = capApp.addListener('backButton', () => {
        if (!disposed) onBack();
      });
      if (maybeHandle && typeof (maybeHandle as Promise<{ remove: () => void }>).then === 'function') {
        void (maybeHandle as Promise<{ remove: () => void }>).then((h) => {
          if (disposed) {
            try {
              h?.remove();
            } catch {
              // ignore
            }
          } else {
            capHandle = h;
          }
        });
      } else if (maybeHandle && 'remove' in maybeHandle) {
        capHandle = maybeHandle;
      }
    } catch {
      // ignore missing plugin errors
    }
  }

  return () => {
    disposed = true;
    document.removeEventListener('backbutton', onCordovaBack);
    window.removeEventListener('popstate', onPopState);
    if (capHandle) {
      try {
        capHandle.remove();
      } catch {
        // ignore
      }
    }
  };
}
