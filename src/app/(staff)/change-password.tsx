import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { AppSymbol } from '@/lib/AppSymbol';

const LIGHT = {
  bg: '#f8fafc',
  surface: '#ffffff',
  card: 'rgba(0,0,0,0.03)',
  border: '#e2e8f0',
  text: '#1e293b',
  textMuted: '#64748b',
  primary: '#0066cc',
  inputBg: '#f8fafc',
};
const DARK = {
  bg: '#0a0a0a',
  surface: '#111111',
  card: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textMuted: '#94a3b8',
  primary: '#0066cc',
  inputBg: '#0f172a',
};

type StrengthLevel = 'weak' | 'fair' | 'strong';

function getPasswordStrength(pw: string): StrengthLevel {
  if (pw.length < 6) return 'weak';
  const hasLower = /[a-z]/.test(pw);
  const hasUpper = /[A-Z]/.test(pw);
  const hasNum = /[0-9]/.test(pw);
  const hasSpecial = /[^a-zA-Z0-9]/.test(pw);
  const score = [hasLower, hasUpper, hasNum, hasSpecial].filter(Boolean).length;
  if (pw.length >= 12 && score >= 3) return 'strong';
  if (pw.length >= 8 && score >= 2) return 'fair';
  return 'weak';
}

const STRENGTH_META: Record<StrengthLevel, { label: string; color: string }> = {
  weak: { label: 'Weak', color: '#ef4444' },
  fair: { label: 'Fair', color: '#f59e0b' },
  strong: { label: 'Strong', color: '#10b981' },
};

export default function ChangePasswordScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { user } = useAuthStore();

  const [current, setCurrent] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirm, setConfirm] = useState('');

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const isStudent = user?.type === 'student';
  const strength = newPw.length > 0 ? getPasswordStrength(newPw) : null;
  const strengthMeta = strength ? STRENGTH_META[strength] : null;
  const mismatch = confirm.length > 0 && confirm !== newPw;

  const canSave = current.length > 0 && newPw.length >= 6 && newPw === confirm && !saving;

  const handleSave = async () => {
    setStatus(null);
    if (!current) { setStatus({ type: 'error', msg: 'Please enter your current password.' }); return; }
    if (newPw.length < 6) { setStatus({ type: 'error', msg: 'New password must be at least 6 characters.' }); return; }
    if (newPw !== confirm) { setStatus({ type: 'error', msg: 'Passwords do not match.' }); return; }

    setSaving(true);
    try {
      await api.post('/api/profile', { currentPassword: current, newPassword: newPw });
      setStatus({ type: 'success', msg: 'Password changed successfully.' });
      setCurrent('');
      setNewPw('');
      setConfirm('');
    } catch (err: any) {
      setStatus({ type: 'error', msg: err.response?.data?.error || 'Password update failed.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]} edges={['top']}>
      <View style={[s.header, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
        <AppSymbol name="profile" size={20} color={c.primary} />
        <Text style={[s.headerTitle, { color: c.text }]}>Change Password</Text>
      </View>

      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">

        {isStudent && (
          <View style={[s.infoCard, { backgroundColor: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.3)' }]}>
            <AppSymbol name="warning" size={16} color="#ef4444" />
            <Text style={[s.infoText, { color: '#ef4444' }]}>
              Students cannot change their password. Contact your school administrator.
            </Text>
          </View>
        )}

        {!isStudent && (
          <>
            <View style={[s.infoCard, { backgroundColor: 'rgba(0,102,204,0.06)', borderColor: 'rgba(0,102,204,0.2)' }]}>
              <AppSymbol name="notifications" size={16} color={c.primary} />
              <Text style={[s.infoText, { color: c.textMuted }]}>
                Use a strong password with at least 8 characters, mixing letters, numbers and symbols.
              </Text>
            </View>

            {/* Status banner */}
            {status && (
              <View style={[
                s.statusBanner,
                {
                  backgroundColor: status.type === 'success' ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)',
                  borderColor: status.type === 'success' ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)',
                },
              ]}>
                <Text style={[s.statusText, { color: status.type === 'success' ? '#10b981' : '#ef4444' }]}>
                  {status.type === 'success' ? '✓  ' : '⚠  '}{status.msg}
                </Text>
              </View>
            )}

            <View style={[s.formCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              {/* Current Password */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>Current Password</Text>
                <View style={[s.inputRow, { backgroundColor: c.inputBg, borderColor: c.border }]}>
                  <TextInput
                    style={[s.input, { color: c.text }]}
                    value={current}
                    onChangeText={setCurrent}
                    placeholder="Enter current password"
                    placeholderTextColor={c.textMuted}
                    secureTextEntry={!showCurrent}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => setShowCurrent(v => !v)} style={s.eyeBtn}>
                    <Text style={{ color: c.textMuted, fontSize: 14 }}>{showCurrent ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* New Password */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>New Password</Text>
                <View style={[
                  s.inputRow,
                  { backgroundColor: c.inputBg },
                  strength === 'weak' && newPw.length > 0 ? { borderColor: '#ef4444' }
                    : strength === 'fair' ? { borderColor: '#f59e0b' }
                    : strength === 'strong' ? { borderColor: '#10b981' }
                    : { borderColor: c.border },
                ]}>
                  <TextInput
                    style={[s.input, { color: c.text }]}
                    value={newPw}
                    onChangeText={setNewPw}
                    placeholder="At least 6 characters"
                    placeholderTextColor={c.textMuted}
                    secureTextEntry={!showNew}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => setShowNew(v => !v)} style={s.eyeBtn}>
                    <Text style={{ color: c.textMuted, fontSize: 14 }}>{showNew ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
                {strengthMeta && (
                  <View style={s.strengthRow}>
                    <View style={s.strengthBars}>
                      {(['weak', 'fair', 'strong'] as StrengthLevel[]).map((level, i) => {
                        const levels = ['weak', 'fair', 'strong'];
                        const active = levels.indexOf(strength!) >= i;
                        return (
                          <View
                            key={level}
                            style={[
                              s.strengthBar,
                              { backgroundColor: active ? strengthMeta.color : (isDark ? '#1e293b' : '#e2e8f0') },
                            ]}
                          />
                        );
                      })}
                    </View>
                    <Text style={[s.strengthLabel, { color: strengthMeta.color }]}>{strengthMeta.label}</Text>
                  </View>
                )}
              </View>

              {/* Confirm Password */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>Confirm New Password</Text>
                <View style={[
                  s.inputRow,
                  { backgroundColor: c.inputBg },
                  mismatch ? { borderColor: '#ef4444' } : { borderColor: c.border },
                ]}>
                  <TextInput
                    style={[s.input, { color: c.text }]}
                    value={confirm}
                    onChangeText={setConfirm}
                    placeholder="Re-enter new password"
                    placeholderTextColor={c.textMuted}
                    secureTextEntry={!showConfirm}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => setShowConfirm(v => !v)} style={s.eyeBtn}>
                    <Text style={{ color: c.textMuted, fontSize: 14 }}>{showConfirm ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
                {mismatch && (
                  <Text style={s.mismatchText}>Passwords do not match</Text>
                )}
              </View>
            </View>

            <TouchableOpacity
              style={[s.saveBtn, { backgroundColor: canSave ? c.primary : '#94a3b8' }]}
              onPress={handleSave}
              disabled={!canSave}
            >
              {saving
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={s.saveBtnText}>Update Password</Text>
              }
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    padding: 16, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  infoCard: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    padding: 12, borderRadius: 12, borderWidth: 1,
  },
  infoText: { flex: 1, fontSize: 13, lineHeight: 18, fontWeight: '500' },
  statusBanner: { padding: 12, borderRadius: 12, borderWidth: 1 },
  statusText: { fontSize: 14, fontWeight: '700' },
  formCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 20 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderRadius: 10, overflow: 'hidden',
  },
  input: { flex: 1, padding: 12, fontSize: 15 },
  eyeBtn: { padding: 12 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  strengthBars: { flexDirection: 'row', gap: 4, flex: 1 },
  strengthBar: { flex: 1, height: 4, borderRadius: 2 },
  strengthLabel: { fontSize: 11, fontWeight: '700' },
  mismatchText: { fontSize: 11, color: '#ef4444', fontWeight: '700' },
  saveBtn: {
    padding: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
