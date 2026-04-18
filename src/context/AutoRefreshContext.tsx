import { createContext, useContext, useEffect, useMemo, useState } from "react";

export type AutoRefreshValue = "off" | "5s" | "30s" | "1m" | "5m";

const STORAGE_KEY = "oceanstor:auto-refresh:v2";

const INTERVALS_MS: Record<AutoRefreshValue, number | false> = {
  off: false,
  "5s": 5_000,
  "30s": 30_000,
  "1m": 60_000,
  "5m": 300_000,
};

interface AutoRefreshContextValue {
  value: AutoRefreshValue;
  intervalMs: number | false;
  setValue: (nextValue: AutoRefreshValue) => void;
}

const AutoRefreshContext = createContext<AutoRefreshContextValue | undefined>(undefined);

function isAutoRefreshValue(value: string | null): value is AutoRefreshValue {
  return value === "off" || value === "5s" || value === "30s" || value === "1m" || value === "5m";
}

function getInitialValue(): AutoRefreshValue {
  if (typeof window === "undefined") {
    return "1m";
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (isAutoRefreshValue(stored)) {
    return stored;
  }

  return "1m";
}

export function AutoRefreshProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<AutoRefreshValue>(getInitialValue);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, value);
  }, [value]);

  const contextValue = useMemo<AutoRefreshContextValue>(
    () => ({
      value,
      intervalMs: INTERVALS_MS[value],
      setValue,
    }),
    [value],
  );

  return <AutoRefreshContext.Provider value={contextValue}>{children}</AutoRefreshContext.Provider>;
}

export function useAutoRefresh() {
  const context = useContext(AutoRefreshContext);

  if (!context) {
    throw new Error("useAutoRefresh must be used within AutoRefreshProvider");
  }

  return context;
}
