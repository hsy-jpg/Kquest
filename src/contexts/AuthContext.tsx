import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  isAnonymous: boolean;
  loading: boolean;
  signUp: (email: string, password: string, metadata?: Record<string, unknown>) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

/**
 * Where links in auth emails should open. Inside the iOS/Android apps the page
 * origin is capacitor://localhost or https://localhost, which a mail app can't
 * open, so those links go to the public website instead.
 */
const PUBLIC_SITE_URL = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined) || "https://kquest-rose.vercel.app";

export function publicSiteUrl(origin = window.location.origin): string {
  const isAppShell = !/^https?:/.test(origin) || /^https?:\/\/localhost(:\d+)?$/.test(origin) && !import.meta.env.DEV;
  return isAppShell ? PUBLIC_SITE_URL.replace(/\/$/, "") : origin;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => subscription.subscription.unsubscribe();
  }, []);

  const user = session?.user ?? null;
  const isAnonymous = user?.is_anonymous ?? false;

  const signUp = async (email: string, password: string, metadata?: Record<string, unknown>) => {
    if (isAnonymous) {
      const { error } = await supabase.auth.updateUser({ email, password, data: metadata });
      if (error) throw new Error(error.message);
      return;
    }
    const { error } = await supabase.auth.signUp({ email, password, options: { data: metadata } });
    if (error) throw new Error(error.message);
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
  };

  const requestPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${publicSiteUrl()}/login?recovery=1`,
    });
    if (error) throw new Error(error.message);
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(error.message);
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  };

  return (
    <AuthContext.Provider value={{ user, session, isAnonymous, loading, signUp, signIn, requestPasswordReset, updatePassword, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
