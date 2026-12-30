"use client";
import { createContext, useContext, type ReactNode } from "react";

// Presentation only. The server authenticates and authorizes every API call.
const Environment = createContext<{
  standalone: boolean;
  demoPicker: boolean;
} | null>(null);
export function EnvironmentProvider({
  standalone,
  demoPicker,
  children,
}: {
  standalone: boolean;
  demoPicker: boolean;
  children: ReactNode;
}) {
  return (
    <Environment.Provider value={{ standalone, demoPicker }}>
      {children}
    </Environment.Provider>
  );
}
export function useStandalone() {
  const local = useContext(Environment);
  if (local === null) throw Error("Missing deployment configuration");
  return local.standalone;
}
export function useDemoPicker() {
  return useContext(Environment)?.demoPicker === true;
}
