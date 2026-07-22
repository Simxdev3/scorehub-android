import { create } from 'zustand';

export type UserRole = 'staff' | 'admin' | 'student';

export interface AuthUser {
  // Common
  name: string;
  school_id: number;
  type: UserRole;
  // Staff/Admin fields
  staff_id?: number;
  role?: string;
  is_admin?: boolean;
  is_staff?: boolean;
  is_super_admin?: boolean;
  school_status?: string;
  trial_ends_at?: string;
  school_name?: string;
  // Student fields
  student_id?: number;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  setUser: (user: AuthUser) => void;
  clearUser: () => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  setUser: (user) => set({ user, isLoading: false }),
  clearUser: () => set({ user: null, isLoading: false }),
  setLoading: (loading) => set({ isLoading: loading }),
}));
