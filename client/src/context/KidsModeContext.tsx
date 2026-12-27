import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

interface KidsModeContextValue {
  isKidsMode: boolean;
  hasPin: boolean;
  enableKidsMode: (pin?: string) => void;
  disableKidsMode: (pinAttempt?: string) => { ok: boolean; error?: string };
}

const KIDS_MODE_KEY = 'kitabloom-kids-safe-mode';
const KIDS_PIN_KEY = 'kitabloom-kids-safe-pin';

const KidsModeContext = createContext<KidsModeContextValue | undefined>(undefined);

export function KidsModeProvider({ children }: { children: ReactNode }) {
  const [isKidsMode, setIsKidsMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.sessionStorage.getItem(KIDS_MODE_KEY) === 'true';
  });

  const [pin, setPin] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(KIDS_PIN_KEY);
  });

  const enableKidsMode = useCallback((newPin?: string) => {
    const cleanedPin = newPin?.trim();
    if (cleanedPin && /^\d{4}$/.test(cleanedPin)) {
      window.sessionStorage.setItem(KIDS_PIN_KEY, cleanedPin);
      setPin(cleanedPin);
    } else {
      window.sessionStorage.removeItem(KIDS_PIN_KEY);
      setPin(null);
    }
    window.sessionStorage.setItem(KIDS_MODE_KEY, 'true');
    setIsKidsMode(true);
  }, []);

  const disableKidsMode = useCallback(
    (pinAttempt?: string) => {
      if (pin && pinAttempt !== pin) {
        return { ok: false, error: 'Incorrect 4-digit parent PIN' };
      }
      window.sessionStorage.removeItem(KIDS_MODE_KEY);
      window.sessionStorage.removeItem(KIDS_PIN_KEY);
      setPin(null);
      setIsKidsMode(false);
      return { ok: true };
    },
    [pin],
  );

  const value = useMemo<KidsModeContextValue>(
    () => ({
      isKidsMode,
      hasPin: Boolean(pin),
      enableKidsMode,
      disableKidsMode,
    }),
    [isKidsMode, pin, enableKidsMode, disableKidsMode],
  );

  return <KidsModeContext.Provider value={value}>{children}</KidsModeContext.Provider>;
}

export function useKidsMode(): KidsModeContextValue {
  const ctx = useContext(KidsModeContext);
  if (!ctx) {
    throw new Error('useKidsMode must be used within KidsModeProvider');
  }
  return ctx;
}
