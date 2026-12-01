import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { backend } from './backend';
import type { User } from './types';

type AuthState = { user: User | null; loading: boolean; isPremium: boolean };
const Ctx = createContext<AuthState>({ user: null, loading: true, isPremium: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    backend.getUser().then((u) => {
      setUser(u);
      setLoading(false);
    });
    return backend.onAuthChange(setUser);
  }, []);
  return <Ctx.Provider value={{ user, loading, isPremium: user?.plan === 'premium' }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

/** Features that will be unlocked by Premium. Free features are always on. */
export type PremiumFeature = 'offline_guides' | 'trip_planner' | 'no_ads';
export function hasFeature(user: User | null, _f: PremiumFeature) {
  return user?.plan === 'premium';
}
