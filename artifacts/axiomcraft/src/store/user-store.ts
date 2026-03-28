import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Tier = "bronze" | "silver" | "gold" | "platinum";
export type UserRole = "user" | "owner" | "manager" | "admin";

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  branchId: number | null;
  tier: Tier;
  totalSpent: number;
  purchaseCount: number;
  loyaltyPoints: number;
}

export interface IdentityRecord {
  email: string;
  password: string;
  role: string;
  accessCode: string;
  username?: string;
}

export function isOwner(user: UserProfile | null): boolean {
  return user?.role === "owner" || user?.role === "admin";
}

export function isManager(user: UserProfile | null): boolean {
  return user?.role === "manager";
}

export function isStaff(user: UserProfile | null): boolean {
  return isOwner(user) || isManager(user);
}

const STORAGE_KEY = "axiom_users";
const SESSION_KEY = "axiom_session";

export function getLocalUsers(): IdentityRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalUsers(users: IdentityRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

export async function bootSequence(basePath: string) {
  if (localStorage.getItem(STORAGE_KEY) !== null) return;
  try {
    const base = basePath.replace(/\/$/, "");
    const res = await fetch(`${base}/identity.json`);
    if (res.ok) {
      const data: IdentityRecord[] = await res.json();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
  }
}

export function makeUserProfile(record: IdentityRecord, id: number): UserProfile {
  const normalizedRole = record.role === "admin" || record.role === "owner"
    ? "admin"
    : record.role === "manager"
    ? "manager"
    : "user";
  return {
    id,
    username: record.username || record.email.split("@")[0],
    email: record.email,
    role: normalizedRole as UserRole,
    branchId: null,
    tier: "bronze",
    totalSpent: 0,
    purchaseCount: 0,
    loyaltyPoints: 0,
  };
}

interface UserStore {
  user: UserProfile | null;
  isLoading: boolean;
  setUser: (user: UserProfile | null) => void;
  setLoading: (v: boolean) => void;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
}

export const useUserStore = create<UserStore>()(
  persist(
    (set) => ({
      user: null,
      isLoading: false,
      setUser: (user) => set({ user }),
      setLoading: (v) => set({ isLoading: v }),
      logout: async () => {
        localStorage.removeItem(SESSION_KEY);
        set({ user: null });
      },
      fetchMe: async () => {
        try {
          const raw = localStorage.getItem(SESSION_KEY);
          if (!raw) { set({ user: null }); return; }
          const session = JSON.parse(raw) as { email: string };
          const users = getLocalUsers();
          const idx = users.findIndex((u) => u.email === session.email);
          if (idx !== -1) {
            set({ user: makeUserProfile(users[idx], idx + 1) });
          } else {
            set({ user: null });
          }
        } catch {
          set({ user: null });
        }
      },
    }),
    {
      name: "axiomcraft-user",
      partialize: (s) => ({ user: s.user }),
    },
  ),
);

export const TIER_CONFIG: Record<Tier, { label: string; color: string; discount: number; next: number | null; bg: string }> = {
  bronze: { label: "Bronze", color: "text-amber-600", bg: "border-amber-600/40 bg-amber-600/10", discount: 0, next: 500 },
  silver: { label: "Silver", color: "text-slate-300", bg: "border-slate-300/40 bg-slate-300/10", discount: 3, next: 2000 },
  gold: { label: "Gold", color: "text-yellow-400", bg: "border-yellow-400/40 bg-yellow-400/10", discount: 7, next: 10000 },
  platinum: { label: "Platinum", color: "text-primary", bg: "border-primary/40 bg-primary/10", discount: 15, next: null },
};
