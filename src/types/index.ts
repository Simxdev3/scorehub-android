// ─────────────────────────────────────────────────────────────────────────────
// Shared types mirroring ScoreHub's API response shapes
// ─────────────────────────────────────────────────────────────────────────────

export interface School {
  id: number;
  name: string;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface StaffUser {
  staff_id: number;
  name: string;
  email: string;
  school_id: number;
  role: 'staff' | 'admin';
  is_admin: boolean;
  is_staff: boolean;
  is_super_admin: boolean;
  school_status?: string;
  trial_ends_at?: string;
  school_name?: string;
  type: 'staff' | 'admin';
}

export interface StudentUser {
  student_id: number;
  name: string;
  school_id: number;
  type: 'student';
}

export type AppUser = StaffUser | StudentUser;

export interface MobileLoginResponse {
  token: string;
  user: StaffUser;
}

export interface StudentLoginResponse {
  token: string;
  student_id: number;
  name: string;
  expiresIn: number;
}

// ── Marks ─────────────────────────────────────────────────────────────────────

export interface Mark {
  mark_id: number;
  student_id: number;
  student_name: string;
  subject_id: number;
  subject_name: string;
  class_id: number;
  class_name: string;
  score: number | null;
  max_score: number;
  term: string;
  academic_year: string;
  school_id: number;
}

// ── Results ───────────────────────────────────────────────────────────────────

export interface StudentResult {
  subject_name: string;
  score: number | null;
  max_score: number;
  grade?: string;
  term: string;
  academic_year: string;
}

// ── Timetable ─────────────────────────────────────────────────────────────────

export interface TimetableSlot {
  day: string;
  start_time: string;
  end_time: string;
  subject_name: string;
  teacher_name?: string;
  class_name: string;
}

// ── API error shape ───────────────────────────────────────────────────────────

export interface ApiError {
  error: string;
  message?: string;
}
