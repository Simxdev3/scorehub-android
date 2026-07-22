import { api } from './api';
import { setToken, setUser, setTokenExpiry, clearSession, setSchoolName } from './storage';

/**
 * Staff / Admin login via the mobile-specific JWT endpoint.
 * Staff tokens are issued for 7 days. No local expiry is stored —
 * the server will reject expired tokens with a 401, handled by the interceptor.
 */
export async function loginStaff(
  credential: string,
  password: string,
  schoolId: number
) {
  const res = await api.post('/api/auth/mobile-login', {
    credential,
    password,
    schoolId,
  });
  await setToken(res.data.token);
  await setUser(res.data.user);

  try {
    const configRes = await api.get('/api/school-config');
    const schoolName = configRes.data?.school_name;
    if (schoolName) await setSchoolName(schoolName);
  } catch {
    // Non-fatal
  }

  return res.data.user;
}

/**
 * Student login — uses the existing /api/auth/student-login endpoint.
 * Student tokens expire in 1 hour. Expiry is stored locally so hydration
 * in _layout.tsx can proactively sign the student out before their first
 * network request.
 *
 * NOTE: The backend route requires ?action=student-login query param.
 */
export async function loginStudent(studentCode: string, schoolId: number) {
  const res = await api.post('/api/auth/student-login?action=student-login', {
    student_code: studentCode,
    schoolId,
  });

  const studentUser = {
    student_id: res.data.student_id,
    name: res.data.name,
    school_id: schoolId,
    type: 'student' as const,
  };

  await setToken(res.data.token);
  await setUser(studentUser);

  // Store expiry so _layout.tsx can detect a stale session on next cold start
  if (res.data.expiresIn) {
    await setTokenExpiry(res.data.expiresIn);
  }

  try {
    const configRes = await api.get('/api/school-config');
    const schoolName = configRes.data?.school_name;
    if (schoolName) await setSchoolName(schoolName);
  } catch {
    // Non-fatal
  }

  return studentUser;
}

/**
 * Clear the full session — token, expiry timestamp, and user object.
 */
export async function logout(): Promise<void> {
  await clearSession();
}
