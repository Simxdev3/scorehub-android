import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { getSchoolName, getCachedProfile, setCachedProfile } from '@/lib/storage';
import { logout } from '@/lib/auth';
import { useAuthStore } from '@/store/authStore';

const LIGHT = {
  bg: '#f8fafc',
  card: 'rgba(0,0,0,0.03)',
  border: '#e2e8f0',
  text: '#1e293b',
  textMuted: 'rgba(0,0,0,0.5)',
  primary: '#0066cc',
  danger: '#ef4444',
  avatarBg: '#0066cc',
  chipSuper: { bg: 'rgba(168,85,247,0.1)', text: '#a855f7' },
  chipAdmin: { bg: 'rgba(245,158,11,0.1)', text: '#f59e0b' },
  chipStaff: { bg: 'rgba(59,130,246,0.1)', text: '#3b82f6' },
};

const DARK = {
  bg: '#0a0a0a',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textMuted: 'rgba(255,255,255,0.5)',
  primary: '#0066cc',
  danger: '#ef4444',
  avatarBg: '#0066cc',
  chipSuper: { bg: 'rgba(168,85,247,0.2)', text: '#c084fc' },
  chipAdmin: { bg: 'rgba(245,158,11,0.2)', text: '#fbbf24' },
  chipStaff: { bg: 'rgba(59,130,246,0.2)', text: '#60a5fa' },
};

export default function StaffProfileScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { clearUser } = useAuthStore();

  const [profile, setProfile] = useState<any>(null);
  const [schoolName, setSchoolName] = useState<string>('N/A');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwStatus, setPwStatus] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [pwLoading, setPwLoading] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    loadCacheThenFetch();
  }, []);

  async function loadCacheThenFetch() {
    // Show cached data immediately if available
    const [cached, savedSchool] = await Promise.all([
      getCachedProfile('staff'),
      getSchoolName(),
    ]);
    if (cached) {
      setProfile(cached);
      if (savedSchool) setSchoolName(savedSchool);
      setLoading(false);
    }
    // Then fetch fresh in the background (or foreground if no cache)
    await fetchProfile(cached !== null);
  }

  async function fetchProfile(hasCache = false) {
    if (!hasCache) setLoading(true);
    setError(null);
    setIsOffline(false);
    try {
      const [profRes, savedSchool] = await Promise.all([
        api.get('/api/profile'),
        getSchoolName(),
      ]);
      setProfile(profRes.data);
      await setCachedProfile('staff', profRes.data);
      if (savedSchool) setSchoolName(savedSchool);
    } catch (e: any) {
      if (hasCache) {
        // Show stale data with an offline banner instead of an error
        setIsOffline(true);
      } else {
        setError(e.message || 'Failed to load profile');
      }
    } finally {
      if (!hasCache) setLoading(false);
    }
  }

  const handleSignOut = async () => {
    await logout();
    clearUser();
    router.replace('/(auth)/login');
  };

  const handleChangePassword = async () => {
    setPwStatus(null);
    if (!currentPassword) return setPwStatus({ type: 'error', msg: 'Current password is required.' });
    if (newPassword.length < 6) return setPwStatus({ type: 'error', msg: 'New password must be at least 6 characters.' });
    if (newPassword !== confirmPassword) return setPwStatus({ type: 'error', msg: 'Passwords do not match.' });

    setPwLoading(true);
    try {
      await api.post('/api/profile', { currentPassword, newPassword });
      setPwStatus({ type: 'success', msg: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setShowPasswordForm(false), 2000);
    } catch (e: any) {
      setPwStatus({ type: 'error', msg: e.response?.data?.error || 'Failed to update password.' });
    } finally {
      setPwLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    try {
      await api.delete('/api/profile');
      await handleSignOut();
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.error || 'Failed to delete account.');
      setDeleteLoading(false);
      setShowDeleteModal(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
        <View style={s.center}>
          <ActivityIndicator color={c.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
        <View style={s.center}>
          <Text style={[s.errorText, { color: c.text }]}>Failed to load profile</Text>
          <Pressable style={[s.retryBtn, { backgroundColor: c.primary }]} onPress={() => fetchProfile(false)}>
            <Text style={s.retryText}>Retry</Text>
          </Pressable>
          <Pressable style={[s.retryBtn, { backgroundColor: 'transparent', marginTop: 12, borderWidth: 1, borderColor: c.border }]} onPress={handleSignOut}>
            <Text style={[s.retryText, { color: c.text }]}>Sign out</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const name = profile.name || 'Staff';
  const initials = name
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
      {isOffline && (
        <View style={[s.offlineBanner, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[s.offlineText, { color: c.textMuted }]}>⚡ Offline — showing cached data</Text>
          <Pressable onPress={() => fetchProfile(true)}>
            <Text style={[s.offlineRetry, { color: c.primary }]}>Retry</Text>
          </Pressable>
        </View>
      )}
      <ScrollView contentContainerStyle={s.content}>
        {/* Header */}
        <View style={s.header}>
          <View style={[s.avatar, { backgroundColor: c.avatarBg }]}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>
          <Text style={[s.name, { color: c.text }]}>{name}</Text>
          <View style={s.chipsRow}>
            {profile.is_super_admin && (
              <View style={[s.chip, { backgroundColor: c.chipSuper.bg }]}>
                <Text style={[s.chipText, { color: c.chipSuper.text }]}>Super Admin</Text>
              </View>
            )}
            {profile.is_admin && (
              <View style={[s.chip, { backgroundColor: c.chipAdmin.bg }]}>
                <Text style={[s.chipText, { color: c.chipAdmin.text }]}>Administrator</Text>
              </View>
            )}
            {profile.is_staff && (
              <View style={[s.chip, { backgroundColor: c.chipStaff.bg }]}>
                <Text style={[s.chipText, { color: c.chipStaff.text }]}>Teacher</Text>
              </View>
            )}
          </View>
        </View>

        {/* Info Card */}
        <View style={[s.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={s.row}>
            <Text style={[s.label, { color: c.textMuted }]}>EMAIL</Text>
            <Text style={[s.value, { color: c.text }]}>{profile.email || 'N/A'}</Text>
          </View>
          <View style={[s.divider, { backgroundColor: c.border }]} />
          
          <View style={s.row}>
            <Text style={[s.label, { color: c.textMuted }]}>PHONE</Text>
            <Text style={[s.value, { color: c.text }]}>{profile.phone_number || 'N/A'}</Text>
          </View>
          <View style={[s.divider, { backgroundColor: c.border }]} />
          
          <View style={s.row}>
            <Text style={[s.label, { color: c.textMuted }]}>SCHOOL</Text>
            <Text style={[s.value, { color: c.text }]}>{schoolName}</Text>
          </View>
        </View>

        {/* Password Section */}
        <View style={[s.card, { backgroundColor: c.card, borderColor: c.border, marginTop: 16 }]}>
          <Pressable 
            style={s.pwToggle} 
            onPress={() => setShowPasswordForm(!showPasswordForm)}
          >
            <Text style={[s.pwToggleText, { color: c.text }]}>Change Password</Text>
            <Text style={[s.pwToggleIcon, { color: c.textMuted }]}>{showPasswordForm ? '▲' : '▼'}</Text>
          </Pressable>

          {showPasswordForm && (
            <View style={s.pwForm}>
              <View style={[s.divider, { backgroundColor: c.border, marginTop: 0 }]} />
              
              <TextInput
                style={[s.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
                placeholder="Current Password"
                placeholderTextColor={c.textMuted}
                secureTextEntry
                value={currentPassword}
                onChangeText={setCurrentPassword}
              />
              <TextInput
                style={[s.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
                placeholder="New Password"
                placeholderTextColor={c.textMuted}
                secureTextEntry
                value={newPassword}
                onChangeText={setNewPassword}
              />
              <TextInput
                style={[s.input, { backgroundColor: c.bg, color: c.text, borderColor: c.border }]}
                placeholder="Confirm Password"
                placeholderTextColor={c.textMuted}
                secureTextEntry
                value={confirmPassword}
                onChangeText={setConfirmPassword}
              />

              {pwStatus && (
                <Text style={[s.pwStatus, { color: pwStatus.type === 'success' ? '#10b981' : c.danger }]}>
                  {pwStatus.msg}
                </Text>
              )}

              <Pressable 
                style={[s.btn, { backgroundColor: c.primary }]} 
                onPress={handleChangePassword}
                disabled={pwLoading}
              >
                <Text style={s.btnText}>{pwLoading ? 'Saving...' : 'Update Password'}</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={s.actions}>
          <Pressable
            style={[s.outlineBtn, { borderColor: c.primary }]}
            onPress={() => router.push('/(staff)/change-password')}
          >
            <Text style={[s.outlineBtnText, { color: c.primary }]}>🔑  Change Password</Text>
          </Pressable>

          <Pressable style={[s.outlineBtn, { borderColor: c.border, marginTop: 12 }]} onPress={handleSignOut}>
            <Text style={[s.outlineBtnText, { color: c.text }]}>Sign out</Text>
          </Pressable>

          <Pressable
            style={[s.outlineBtn, { borderColor: c.danger, marginTop: 12 }]}
            onPress={() => setShowDeleteModal(true)}
          >
            <Text style={[s.outlineBtnText, { color: c.danger }]}>Delete Account</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal visible={showDeleteModal} transparent animationType="fade">
        <View style={[s.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.5)' }]}>
          <View style={[s.modalContent, { backgroundColor: c.bg, borderColor: c.border }]}>
            <Text style={[s.modalTitle, { color: c.text }]}>Delete Account?</Text>
            <Text style={[s.modalText, { color: c.textMuted }]}>
              Are you absolutely sure you want to delete your account? This action is irreversible.
            </Text>
            <View style={s.modalActions}>
              <Pressable 
                style={[s.modalBtn, { borderColor: c.border, borderWidth: 1 }]} 
                onPress={() => setShowDeleteModal(false)}
                disabled={deleteLoading}
              >
                <Text style={[s.modalBtnText, { color: c.text }]}>Cancel</Text>
              </Pressable>
              <Pressable 
                style={[s.modalBtn, { backgroundColor: c.danger }]} 
                onPress={handleDeleteAccount}
                disabled={deleteLoading}
              >
                <Text style={[s.modalBtnText, { color: '#ffffff' }]}>
                  {deleteLoading ? 'Deleting...' : 'Delete'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20 },
  header: { alignItems: 'center', marginTop: 20, marginBottom: 30 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: { color: '#ffffff', fontSize: 32, fontWeight: '700' },
  name: { fontSize: 24, fontWeight: '700', marginBottom: 12 },
  chipsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  chipText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  card: { borderRadius: 12, borderWidth: 1, padding: 16 },
  row: { paddingVertical: 8 },
  label: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  value: { fontSize: 15, fontWeight: '500' },
  divider: { height: 1, marginVertical: 8 },
  pwToggle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  pwToggleText: { fontSize: 15, fontWeight: '600' },
  pwToggleIcon: { fontSize: 12 },
  pwForm: { marginTop: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
    fontSize: 15,
  },
  pwStatus: { marginTop: 12, fontSize: 13, fontWeight: '500' },
  btn: {
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  btnText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  actions: { marginTop: 30 },
  outlineBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  outlineBtnText: { fontSize: 16, fontWeight: '600' },
  errorText: { fontSize: 16, marginBottom: 16 },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryText: { color: '#ffffff', fontWeight: '600' },
  offlineBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  offlineText: { fontSize: 13 },
  offlineRetry: { fontSize: 13, fontWeight: '600' },

  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', borderRadius: 16, borderWidth: 1, padding: 24 },
  modalTitle: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  modalText: { fontSize: 15, lineHeight: 22, marginBottom: 24 },
  modalActions: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  modalBtnText: { fontSize: 15, fontWeight: '600' },
});
