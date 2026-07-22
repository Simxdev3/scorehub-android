import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
  Animated,
  useColorScheme,
  Pressable,
} from 'react-native';
import { router } from 'expo-router';
import { AppSymbol } from '@/lib/AppSymbol';
import { api } from '@/lib/api';
import { loginStaff, loginStudent } from '@/lib/auth';
import { useAuthStore } from '@/store/authStore';
import type { AuthUser } from '@/store/authStore';
import type { School } from '@/types';

type RoleTab = 'staff' | 'student';

// ─── Colours (mirrors globals.css vars) ──────────────────────────────────────
const LIGHT = {
  bg: '#f8fafc',
  card: '#ffffff',
  border: '#e2e8f0',
  text: '#1e293b',
  textSecondary: '#64748b',
  primary: '#0066cc',
  secondary: '#f0f4f8',
  inputBg: '#f0f4f8',
  placeholder: '#94a3b8',
  error: '#ef4444',
  errorBg: 'rgba(239,68,68,0.06)',
  errorBorder: 'rgba(239,68,68,0.2)',
};

const DARK = {
  bg: '#0a0a0a',
  card: '#111111',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textSecondary: 'rgba(255,255,255,0.9)',
  primary: '#4d94ff',
  secondary: '#1a1a1a',
  inputBg: '#1a1a1a',
  placeholder: 'rgba(255,255,255,0.35)',
  error: '#f87171',
  errorBg: 'rgba(248,113,113,0.06)',
  errorBorder: 'rgba(248,113,113,0.2)',
};

export default function LoginScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { setUser } = useAuthStore();

  const [activeTab, setActiveTab] = useState<RoleTab>('staff');
  const [schools, setSchools] = useState<School[]>([]);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const [showSchoolPicker, setShowSchoolPicker] = useState(false);
  const [schoolSearch, setSchoolSearch] = useState('');

  // Staff fields
  const [credential, setCredential] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Student fields
  const [studentCode, setStudentCode] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Animated card entrance
  const slideAnim = useRef(new Animated.Value(16)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();
  }, []);

  // ── Fetch schools ────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const res = await api.get<School[]>('/api/schools');
        // Sort by name, same as sortByName in webapp
        const sorted = [...res.data].sort((a, b) => a.name.localeCompare(b.name));
        setSchools(sorted);
      } catch (err) {
        console.error('[Login] Failed to fetch schools', err);
        setError('Could not load schools. Check your connection.');
      } finally {
        setSchoolsLoading(false);
      }
    })();
  }, []);

  // Reset error on tab switch
  useEffect(() => {
    setError('');
  }, [activeTab]);

  const filteredSchools = schoolSearch.trim()
    ? schools.filter((s) => s.name.toLowerCase().includes(schoolSearch.toLowerCase()))
    : schools;

  // ── Submit ───────────────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    setError('');
    if (!selectedSchool) {
      setError('Please select a school to continue.');
      return;
    }

    if (activeTab === 'staff') {
      if (!credential.trim() || !password) {
        setError('Please fill in all fields.');
        return;
      }
    } else {
      if (!studentCode.trim()) {
        setError('Please fill in all fields.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      let user: AuthUser;
      if (activeTab === 'staff') {
        user = await loginStaff(credential.trim(), password, selectedSchool.id);
      } else {
        user = await loginStudent(studentCode.trim(), selectedSchool.id);
      }
      setUser(user);
      if (user.type === 'student') {
        router.replace('/(student)/dashboard');
      } else {
        router.replace('/(staff)/dashboard');
      }
    } catch (err: any) {
      const msg: string =
        err?.response?.data?.error ||
        err?.message ||
        'Login failed. Please check your details.';
      if (msg.includes('AccountPendingApproval') || msg.includes('pending')) {
        setError('Your account is pending administrator approval.');
      } else if (msg.includes('AccountRejected') || msg.includes('Rejected')) {
        setError('Your account has been rejected. Contact your school administrator.');
      } else if (msg.includes('restricted')) {
        setError("Your school's access is currently restricted.");
      } else if (msg.includes('Invalid') || msg.includes('invalid')) {
        setError('Invalid credentials. Please check and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [activeTab, credential, password, studentCode, selectedSchool, setUser]);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={[s.flex, { backgroundColor: c.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={s.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ScoreHub wordmark */}
        <View style={s.wordmarkRow}>
          <View style={[s.logoBox, { backgroundColor: c.primary }]}>
            <Text style={s.logoS}>S</Text>
          </View>
          <Text style={[s.wordmark, { color: c.text }]}>ScoreHub</Text>
        </View>

        {/* Card */}
        <Animated.View
          style={[
            s.card,
            { backgroundColor: c.card, borderColor: c.border },
            { transform: [{ translateY: slideAnim }], opacity: opacityAnim },
          ]}
        >
          {/* Heading */}
          <Text style={[s.greeting, { color: c.text }]}>Nice to see you again</Text>

          {/* Role segment */}
          <View style={[s.segmentRow, { backgroundColor: c.secondary }]}>
            {(['staff', 'student'] as RoleTab[]).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[
                  s.segment,
                  activeTab === tab && { backgroundColor: c.card, shadowColor: '#000', shadowOpacity: isDark ? 0.4 : 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
                ]}
                onPress={() => setActiveTab(tab)}
                activeOpacity={0.8}
              >
                <Text style={[s.segmentText, { color: activeTab === tab ? c.primary : c.textSecondary }]}>
                  {tab === 'staff' ? 'Staff' : 'Student'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Error banner */}
          {!!error && (
            <View style={[s.errorBox, { backgroundColor: c.errorBg, borderColor: c.errorBorder }]}>
              <Text style={s.errorIcon}>⚠</Text>
              <Text style={[s.errorText, { color: c.error }]}>{error}</Text>
            </View>
          )}

          {/* School picker field */}
          <View style={s.fieldWrap}>
            <Text style={[s.label, { color: c.text }]}>School</Text>
            {schoolsLoading ? (
              <View style={[s.skeleton, { backgroundColor: c.secondary }]} />
            ) : (
              <>
                <TouchableOpacity
                  style={[
                    s.inputWrap,
                    { backgroundColor: c.secondary, borderColor: showSchoolPicker ? c.primary : c.border },
                    showSchoolPicker && s.inputFocused,
                  ]}
                  onPress={() => { setShowSchoolPicker((v) => !v); setSchoolSearch(''); }}
                  activeOpacity={0.8}
                >
                  {/* Search icon */}
                  <Text style={[s.searchIconText, { color: c.textSecondary }]}>⌕</Text>
                  <TextInput
                    style={[s.input, { color: c.text }]}
                    placeholder={selectedSchool ? selectedSchool.name : 'Search schools...'}
                    placeholderTextColor={selectedSchool && !showSchoolPicker ? c.text : c.placeholder}
                    value={showSchoolPicker ? schoolSearch : (selectedSchool ? selectedSchool.name : '')}
                    onChangeText={(t) => { setSchoolSearch(t); if (!showSchoolPicker) setShowSchoolPicker(true); }}
                    onFocus={() => setShowSchoolPicker(true)}
                    autoCorrect={false}
                    autoCapitalize="none"
                  />
                  <Text style={[s.chevron, { color: c.textSecondary }]}>
                    {showSchoolPicker ? '▲' : '▼'}
                  </Text>
                </TouchableOpacity>

                {showSchoolPicker && (
                  <View style={[s.dropdown, { backgroundColor: c.card, borderColor: c.border }]}>
                    <ScrollView style={{ maxHeight: 240 }} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
                      {filteredSchools.length === 0 ? (
                        <View style={s.dropEmpty}>
                          <Text style={[s.dropEmptyText, { color: c.textSecondary }]}>No schools found</Text>
                        </View>
                      ) : (
                        filteredSchools.map((school) => {
                          const isSelected = selectedSchool?.id === school.id;
                          return (
                            <Pressable
                              key={school.id}
                              style={({ pressed }) => [
                                s.dropItem,
                                isSelected && { backgroundColor: c.secondary },
                                pressed && { opacity: 0.7 },
                              ]}
                              onPress={() => {
                                setSelectedSchool(school);
                                setShowSchoolPicker(false);
                                setSchoolSearch('');
                                setError('');
                              }}
                            >
                              <Text style={[s.dropText, { color: c.text }]}>{school.name}</Text>
                              {isSelected && <Text style={{ color: c.primary, fontSize: 14 }}>✓</Text>}
                            </Pressable>
                          );
                        })
                      )}
                    </ScrollView>
                  </View>
                )}
              </>
            )}
          </View>

          {/* Staff fields */}
          {activeTab === 'staff' && (
            <>
              <View style={s.fieldWrap}>
                <Text style={[s.label, { color: c.text }]}>Email or Phone</Text>
                <View style={[s.inputWrap, { backgroundColor: c.secondary, borderColor: c.border }]}>
                  <TextInput
                    style={[s.input, { color: c.text }]}
                    placeholder="Email address or phone number"
                    placeholderTextColor={c.placeholder}
                    value={credential}
                    onChangeText={setCredential}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="username"
                    returnKeyType="next"
                  />
                </View>
              </View>

              <View style={s.fieldWrap}>
                <Text style={[s.label, { color: c.text }]}>Password</Text>
                <View style={[s.inputWrap, { backgroundColor: c.secondary, borderColor: c.border }]}>
                  <TextInput
                    style={[s.input, { color: c.text }]}
                    placeholder="Enter your password"
                    placeholderTextColor={c.placeholder}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoComplete="current-password"
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((v) => !v)}
                    style={s.eyeBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <AppSymbol name={showPassword ? 'eye_slash' : 'eye'} size={20} color={c.textSecondary} />
                  </TouchableOpacity>
                </View>
              </View>
            </>
          )}

          {/* Student fields */}
          {activeTab === 'student' && (
            <View style={s.fieldWrap}>
              <Text style={[s.label, { color: c.text }]}>Student Code</Text>
              <View style={[s.inputWrap, { backgroundColor: c.secondary, borderColor: c.border }]}>
                <TextInput
                  style={[s.input, { color: c.text }]}
                  placeholder="Enter your student code"
                  placeholderTextColor={c.placeholder}
                  value={studentCode}
                  onChangeText={(t) => setStudentCode(t.toUpperCase())}
                  autoCapitalize="characters"
                  returnKeyType="done"
                  onSubmitEditing={handleSubmit}
                />
              </View>
            </View>
          )}

          {/* Spacer before submit */}
          <View style={{ height: 4 }} />

          {/* Submit */}
          <TouchableOpacity
            style={[s.submitBtn, { backgroundColor: c.primary }, (isSubmitting || schoolsLoading) && s.submitDisabled]}
            onPress={handleSubmit}
            disabled={isSubmitting || schoolsLoading}
            activeOpacity={0.85}
          >
            {isSubmitting
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={s.submitText}>Sign in</Text>
            }
          </TouchableOpacity>
        </Animated.View>

        <Text style={[s.footer, { color: c.textSecondary }]}>
          ScoreHub · scorehubsystem.online
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 48,
  },

  // Wordmark
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 28,
  },
  logoBox: {
    width: 36,
    height: 36,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoS: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  wordmark: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },

  // Card — matches auth-card (18px radius, subtle shadow)
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 4,
    marginBottom: 24,
  },

  // Greeting — matches .auth-greeting
  greeting: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.75,
    lineHeight: 30,
    marginBottom: 20,
  },

  // Segment picker — matches .role-segment-picker / .segment-item
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 11,
    padding: 3,
    gap: 3,
    marginBottom: 20,
  },
  segment: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // Error — matches .auth-error
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    marginBottom: 16,
  },
  errorIcon: {
    fontSize: 14,
    color: '#ef4444',
    marginTop: 1,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },

  // Field + label — matches .auth-field / .auth-field-label
  fieldWrap: {
    marginBottom: 16,
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },

  // Input wrapper — matches .auth-input-wrap
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  inputFocused: {
    // border color applied inline; this adds the focus ring shadow
    shadowColor: '#0066cc',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  searchIconText: {
    fontSize: 18,
    marginRight: 6,
    fontWeight: '300',
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 13,
  },
  chevron: {
    fontSize: 10,
    marginLeft: 6,
  },
  eyeBtn: {
    paddingLeft: 6,
  },
  eyeIcon: {
    fontSize: 16,
  },

  // Skeleton — matches .auth-skeleton
  skeleton: {
    height: 48,
    borderRadius: 10,
  },

  // Dropdown — matches .sp-panel / .sp-list
  dropdown: {
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  dropItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  dropText: {
    fontSize: 14,
    flex: 1,
  },
  dropEmpty: {
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
  },
  dropEmptyText: {
    fontSize: 14,
  },

  // Submit — matches .auth-submit
  submitBtn: {
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitDisabled: {
    opacity: 0.55,
  },
  submitText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },

  footer: {
    textAlign: 'center',
    fontSize: 12,
  },
});
