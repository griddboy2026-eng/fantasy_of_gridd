type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

export function isFullscreenActive(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement ?? doc.msFullscreenElement);
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenElement;
  const hasRequest = Boolean(
    root.requestFullscreen || root.webkitRequestFullscreen || root.msRequestFullscreen,
  );
  if (!hasRequest) return false;
  if (doc.fullscreenEnabled === false || doc.webkitFullscreenEnabled === false) {
    return false;
  }
  return true;
}

export async function toggleFullscreen(): Promise<{
  active: boolean;
  blocked: boolean;
  message?: string;
}> {
  if (typeof document === 'undefined') {
    return { active: false, blocked: true, message: 'Fullscreen is unavailable in this environment.' };
  }
  const doc = document as FullscreenDocument;
  const root = document.documentElement as FullscreenElement;

  try {
    if (isFullscreenActive()) {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        await Promise.resolve(doc.webkitExitFullscreen());
      } else if (doc.msExitFullscreen) {
        await Promise.resolve(doc.msExitFullscreen());
      }
      return { active: isFullscreenActive(), blocked: false };
    }

    if (root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    } else if (root.webkitRequestFullscreen) {
      await Promise.resolve(root.webkitRequestFullscreen());
    } else if (root.msRequestFullscreen) {
      await Promise.resolve(root.msRequestFullscreen());
    } else {
      return {
        active: false,
        blocked: true,
        message: 'Fullscreen is not supported by this browser.',
      };
    }

    const active = isFullscreenActive();
    if (active) {
      try {
        const ori = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        if (ori?.lock) {
          await ori.lock('landscape');
        }
      } catch {
        // Orientation lock unsupported or blocked — continue cleanly
      }
    }

    return { active, blocked: false };
  } catch {
    return {
      active: isFullscreenActive(),
      blocked: true,
      message: 'Fullscreen was blocked by browser or embedded frame permissions.',
    };
  }
}

export function subscribeFullscreenChange(callback: (active: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const handler = () => callback(isFullscreenActive());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  document.addEventListener('MSFullscreenChange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
    document.removeEventListener('MSFullscreenChange', handler);
  };
}
