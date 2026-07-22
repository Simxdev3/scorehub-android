import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { AppSymbol } from '@/lib/AppSymbol';

interface AssessmentDefinition {
  key: string;
  label: string;
  max_marks: number;
  weight?: number;
}

interface StaffAssignment {
  staff_id: number;
  class_id: number;
  subject_id: number;
  class_name: string;
  subject_name: string;
}

interface ClassRow {
  class_id: number;
  class_name: string;
}

interface SubjectRow {
  subject_id: number;
  subject_name: string;
}

interface StudentMarkEntry {
  student_id: number;
  first_name?: string;
  last_name?: string;
  name?: string;
  scores: Record<string, number | string | null>;
}

type FilterStatus = 'all' | 'ungraded' | 'partial' | 'done';

const FILTER_OPTIONS: { key: FilterStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'ungraded', label: 'Ungraded' },
  { key: 'partial', label: 'Partial' },
  { key: 'done', label: 'Done' },
];

export default function MarksScreen() {
  const isDark = useColorScheme() === 'dark';
  const { user } = useAuthStore();

  // School config
  const [assessments, setAssessments] = useState<AssessmentDefinition[]>([]);
  const [configLoading, setConfigLoading] = useState(true);

  const [assignments, setAssignments] = useState<StaffAssignment[]>([]);
  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [students, setStudents] = useState<StudentMarkEntry[]>([]);

  const [selectedTerm, setSelectedTerm] = useState<string>('');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('');

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // key: `${studentId}:${assessmentKey}` → true if value exceeds max_marks
  const [scoreErrors, setScoreErrors] = useState<Record<string, boolean>>({});

  // Search + filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');

  // ── Fetch school config to get dynamic assessment columns ──
  useEffect(() => {
    async function loadConfig() {
      try {
        const res = await api.get('/api/school-config');
        let raw = res.data?.assessments;
        if (typeof raw === 'string') {
          try { raw = JSON.parse(raw); } catch { raw = []; }
        }
        if (Array.isArray(raw) && raw.length > 0) {
          setAssessments(raw);
        } else {
          // Fallback to generic defaults if config has no assessments
          setAssessments([
            { key: 'ca_marks', label: 'CA', max_marks: 100 },
            { key: 'mid_term_marks', label: 'Mid-Term', max_marks: 100 },
            { key: 'end_term_marks', label: 'End-Term', max_marks: 100 },
          ]);
        }
      } catch {
        setAssessments([
          { key: 'ca_marks', label: 'CA', max_marks: 100 },
          { key: 'mid_term_marks', label: 'Mid-Term', max_marks: 100 },
          { key: 'end_term_marks', label: 'End-Term', max_marks: 100 },
        ]);
      } finally {
        setConfigLoading(false);
      }
    }
    loadConfig();
  }, []);

  // ── Fetch initial data: assignments + classes ──
  useEffect(() => {
    if (!user?.staff_id || configLoading) return;
    async function loadInitial() {
      try {
        const [assRes, clsRes] = await Promise.all([
          api.get(`/api/subjects?staff_id=${user!.staff_id}`),
          api.get('/api/classes?action=classes'),
        ]);
        setAssignments(assRes.data || []);
        setClasses(clsRes.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingInitial(false);
      }
    }
    loadInitial();
  }, [user, configLoading]);

  useEffect(() => {
    if (!selectedClass) return;
    async function fetchSubjects() {
      setLoadingSubjects(true);
      try {
        const res = await api.get(`/api/classes?action=subjects&class_id=${selectedClass}`);
        setSubjects(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingSubjects(false);
      }
    }
    fetchSubjects();
  }, [selectedClass]);

  const fetchStudentsList = React.useCallback(async (silent = false) => {
    if (!selectedClass || !selectedSubject || !selectedTerm || assessments.length === 0) return;
    if (!silent) setLoadingStudents(true);
    try {
      const res = await api.get(
        `/api/classes?action=students-by-subject&class_id=${selectedClass}&subject_id=${selectedSubject}&term=${selectedTerm}`
      );
      const data = res.data || [];
      const initialised = data.map((s: any) => ({
        ...s,
        scores: assessments.reduce((acc: any, a) => {
          acc[a.key] = s.scores?.[a.key] ?? null;
          return acc;
        }, {}),
      }));
      setStudents(initialised);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingStudents(false);
      setRefreshing(false);
    }
  }, [selectedClass, selectedSubject, selectedTerm, assessments]);

  useEffect(() => {
    fetchStudentsList();
  }, [fetchStudentsList]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchStudentsList(true);
  };

  const classOptions = useMemo(() => {
    const assignedClassIds = new Set(assignments.map(a => Number(a.class_id)));
    return classes.filter(c => assignedClassIds.has(Number(c.class_id)));
  }, [classes, assignments]);

  const subjectOptions = useMemo(() => {
    const assignedSubjectIds = new Set(
      assignments
        .filter(a => Number(a.class_id) === Number(selectedClass))
        .map(a => Number(a.subject_id))
    );
    return subjects.filter(s => assignedSubjectIds.has(Number(s.subject_id)));
  }, [subjects, assignments, selectedClass]);

  // ── Filtered student list (search + status) ──
  const filteredStudents = useMemo(() => {
    let result = students;

    if (filterStatus !== 'all') {
      result = result.filter(s => {
        const filledCount = assessments.filter(
          a => s.scores[a.key] !== null && s.scores[a.key] !== undefined && s.scores[a.key] !== ''
        ).length;
        if (filterStatus === 'done') return filledCount === assessments.length;
        if (filterStatus === 'ungraded') return filledCount === 0;
        if (filterStatus === 'partial') return filledCount > 0 && filledCount < assessments.length;
        return true;
      });
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(s => {
        const full = `${s.first_name || ''} ${s.last_name || ''}`.trim().toLowerCase();
        return full.includes(q) || (s.name || '').toLowerCase().includes(q);
      });
    }

    return result;
  }, [students, filterStatus, searchQuery, assessments]);

  const handleScoreChange = (studentId: number, key: string, value: string) => {
    const assessment = assessments.find(a => a.key === key);
    const errorKey = `${studentId}:${key}`;

    setStudents(prev => prev.map(s => {
      if (s.student_id === studentId) {
        let finalVal: string | number | null = value;
        if (value.toUpperCase() === 'X') finalVal = 'X';
        else if (value === '') finalVal = null;
        else {
          const num = Number(value);
          if (!isNaN(num)) finalVal = num;
        }
        // Validate against max_marks
        if (assessment && typeof finalVal === 'number' && finalVal > assessment.max_marks) {
          setScoreErrors(prev => ({ ...prev, [errorKey]: true }));
        } else {
          setScoreErrors(prev => { const next = { ...prev }; delete next[errorKey]; return next; });
        }
        return { ...s, scores: { ...s.scores, [key]: finalVal } };
      }
      return s;
    }));
  };

  const hasValidationErrors = Object.keys(scoreErrors).length > 0;

  const saveGrades = async () => {
    if (hasValidationErrors) {
      Alert.alert('Validation Error', 'Some scores exceed their maximum allowed value. Please correct them before saving.');
      return;
    }
    setIsSaving(true);
    try {
      const batchMarks = students.map(s => ({
        student_id: s.student_id,
        subject_id: selectedSubject,
        term: selectedTerm,
        scores: s.scores,
      }));
      await api.post('/api/marks?action=batch', { marks: batchMarks });
      Alert.alert('Success', 'Grades saved successfully!');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to save grades.');
    } finally {
      setIsSaving(false);
    }
  };

  const bg = isDark ? '#0a0a0a' : '#f8fafc';
  const surface = isDark ? '#111111' : '#ffffff';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';
  const inputBg = isDark ? '#0f172a' : '#f8fafc';

  if (configLoading || loadingInitial) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: bg, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </SafeAreaView>
    );
  }

  const terms = ['Term 1', 'Term 2', 'Term 3'];

  // Completion summary
  const doneCount = students.filter(st =>
    assessments.every(a => st.scores[a.key] !== null && st.scores[a.key] !== undefined && st.scores[a.key] !== '')
  ).length;

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: bg }]}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={[s.header, { borderBottomColor: border, backgroundColor: surface }]}>
          <Text style={[s.headerTitle, { color: text }]}>Enter Marks</Text>
          <Text style={[s.headerNote, { color: textMuted }]}>Enter X to mark absent</Text>
        </View>

        {/* Selectors */}
        <View style={[s.selectorsContainer, { borderBottomColor: border, backgroundColor: surface }]}>
          {/* Term */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillScroll}>
            {terms.map(t => (
              <TouchableOpacity
                key={t}
                style={[s.pill, selectedTerm === t
                  ? { backgroundColor: primary, borderColor: primary }
                  : { borderColor: border }]}
                onPress={() => { setSelectedTerm(t); setStudents([]); setSearchQuery(''); setFilterStatus('all'); }}
              >
                <Text style={[s.pillText, { color: selectedTerm === t ? '#fff' : text }]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Class */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillScroll}>
            {classOptions.length === 0 ? (
              <Text style={{ color: textMuted, paddingVertical: 8, paddingHorizontal: 16 }}>No assigned classes</Text>
            ) : (
              classOptions.map(c => (
                <TouchableOpacity
                  key={c.class_id}
                  style={[s.pill, selectedClass === String(c.class_id)
                    ? { backgroundColor: primary, borderColor: primary }
                    : { borderColor: border }]}
                  onPress={() => {
                    setSelectedClass(String(c.class_id));
                    setSelectedSubject('');
                    setSubjects([]);
                    setStudents([]);
                    setSearchQuery('');
                    setFilterStatus('all');
                  }}
                >
                  <Text style={[s.pillText, { color: selectedClass === String(c.class_id) ? '#fff' : text }]}>
                    {c.class_name}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>

          {/* Subject */}
          {selectedClass ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pillScroll}>
              {loadingSubjects ? (
                <ActivityIndicator size="small" color={primary} style={{ marginHorizontal: 16 }} />
              ) : subjectOptions.length === 0 ? (
                <Text style={{ color: textMuted, paddingVertical: 8, paddingHorizontal: 16 }}>No assigned subjects</Text>
              ) : (
                subjectOptions.map(sub => (
                  <TouchableOpacity
                    key={sub.subject_id}
                    style={[s.pill, selectedSubject === String(sub.subject_id)
                      ? { backgroundColor: primary, borderColor: primary }
                      : { borderColor: border }]}
                    onPress={() => { setSelectedSubject(String(sub.subject_id)); setStudents([]); setSearchQuery(''); setFilterStatus('all'); }}
                  >
                    <Text style={[s.pillText, { color: selectedSubject === String(sub.subject_id) ? '#fff' : text }]}>
                      {sub.subject_name}
                    </Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          ) : null}
        </View>

        {/* Search + Filter row — only shown when students are loaded */}
        {students.length > 0 && (
          <View style={[s.searchFilterBar, { backgroundColor: surface, borderBottomColor: border }]}>
            {/* Search */}
            <View style={[s.searchBox, { backgroundColor: inputBg, borderColor: border }]}>
              <Text style={[s.searchIcon, { color: textMuted }]}>🔍</Text>
              <TextInput
                style={[s.searchInput, { color: text }]}
                placeholder="Search student..."
                placeholderTextColor={textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Text style={[s.searchClear, { color: textMuted }]}>✕</Text>
                </TouchableOpacity>
              )}
            </View>
            {/* Status filter */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterScroll}>
              {FILTER_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt.key}
                  style={[s.filterChip, filterStatus === opt.key
                    ? { backgroundColor: primary, borderColor: primary }
                    : { borderColor: border }]}
                  onPress={() => setFilterStatus(opt.key)}
                >
                  <Text style={[s.filterChipText, { color: filterStatus === opt.key ? '#fff' : textMuted }]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            {/* Completion summary */}
            <Text style={[s.completionSummary, { color: textMuted }]}>
              {doneCount} / {students.length} fully graded
            </Text>
          </View>
        )}

        {/* Student list */}
        <ScrollView
          contentContainerStyle={s.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            students.length > 0 ? (
              <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />
            ) : undefined
          }
        >
          {loadingStudents ? (
            <ActivityIndicator size="large" color={primary} style={{ marginTop: 40 }} />
          ) : filteredStudents.length > 0 ? (
            filteredStudents.map((student) => {
              const name = `${student.first_name || ''} ${student.last_name || ''}`.trim() || student.name || `ID: ${student.student_id}`;
              const initials = name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
              const filledCount = assessments.filter(
                a => student.scores[a.key] !== null && student.scores[a.key] !== undefined && student.scores[a.key] !== ''
              ).length;
              const allFilled = filledCount === assessments.length;

              return (
                <View key={student.student_id} style={[s.studentCard, { backgroundColor: surface, borderColor: border }]}>
                  <View style={s.studentInfoRow}>
                    <View style={[s.avatar, { backgroundColor: 'rgba(0,102,204,0.1)' }]}>
                      <Text style={[s.avatarText, { color: primary }]}>{initials}</Text>
                    </View>
                    <Text style={[s.studentName, { color: text }]} numberOfLines={1}>{name}</Text>
                    <View style={[s.progressBadge, { backgroundColor: allFilled ? 'rgba(16,185,129,0.12)' : 'rgba(100,116,139,0.12)' }]}>
                      <Text style={[s.progressBadgeText, { color: allFilled ? '#10b981' : textMuted }]}>
                        {filledCount}/{assessments.length}
                      </Text>
                    </View>
                  </View>

                  <View style={s.scoresRow}>
                    {assessments.map(a => {
                      const errorKey = `${student.student_id}:${a.key}`;
                      const hasError = !!scoreErrors[errorKey];
                      return (
                        <View key={a.key} style={s.scoreInputGroup}>
                          <Text style={[s.scoreLabel, { color: hasError ? '#ef4444' : textMuted }]}>
                            {a.label}
                            <Text style={{ fontSize: 9, opacity: 0.6 }}> /{a.max_marks}</Text>
                          </Text>
                          <TextInput
                            style={[
                              s.scoreInput,
                              { color: hasError ? '#ef4444' : text, backgroundColor: inputBg },
                              hasError
                                ? { borderColor: '#ef4444', borderWidth: 2 }
                                : { borderColor: border },
                            ]}
                            value={student.scores[a.key]?.toString() || ''}
                            onChangeText={(val) => handleScoreChange(student.student_id, a.key, val)}
                            keyboardType="default"
                            placeholder="—"
                            placeholderTextColor={textMuted}
                          />
                          {hasError && (
                            <Text style={s.scoreError}>Max {a.max_marks}</Text>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              );
            })
          ) : (
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <AppSymbol name="marks" size={40} color={textMuted} style={{ marginBottom: 12 }} />
              <Text style={{ color: textMuted, textAlign: 'center', paddingHorizontal: 32 }}>
                {!selectedTerm || !selectedClass || !selectedSubject
                  ? 'Select Term, Class, and Subject to enter marks.'
                  : searchQuery || filterStatus !== 'all'
                    ? 'No students match your search or filter.'
                    : 'No students found for this selection.'}
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Save button */}
        {students.length > 0 && (
          <View style={[s.footer, { borderTopColor: border, backgroundColor: surface }]}>
            {hasValidationErrors && (
              <Text style={s.validationBanner}>
                ⚠ Fix scores highlighted in red before saving
              </Text>
            )}
            <TouchableOpacity
              style={[
                s.saveButton,
                { backgroundColor: hasValidationErrors ? '#94a3b8' : primary, opacity: isSaving ? 0.7 : 1 },
              ]}
              onPress={saveGrades}
              disabled={isSaving || hasValidationErrors}
            >
              {isSaving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.saveButtonText}>Save Grades</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: 16, paddingBottom: 10, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  headerNote: { fontSize: 12, marginTop: 2 },
  selectorsContainer: { borderBottomWidth: 1, paddingVertical: 8 },
  pillScroll: { paddingHorizontal: 12, paddingVertical: 4 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  pillText: { fontSize: 13, fontWeight: '600' },
  searchFilterBar: { borderBottomWidth: 1, paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  searchIcon: { fontSize: 14, marginRight: 6 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  searchClear: { fontSize: 14, paddingLeft: 8 },
  filterScroll: { paddingVertical: 2, gap: 6 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 14, borderWidth: 1 },
  filterChipText: { fontSize: 12, fontWeight: '600' },
  completionSummary: { fontSize: 12, paddingVertical: 2 },
  listContent: { padding: 16, gap: 12, paddingBottom: 100 },
  studentCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 12 },
  studentInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700' },
  studentName: { fontSize: 15, fontWeight: '600', flex: 1 },
  progressBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  progressBadgeText: { fontSize: 11, fontWeight: '700' },
  scoresRow: { flexDirection: 'row', gap: 10, marginTop: 4, flexWrap: 'wrap' },
  scoreInputGroup: { minWidth: 64, flex: 1 },
  scoreLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4, marginLeft: 2 },
  scoreInput: { borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 15, fontWeight: '600', textAlign: 'center' },
  scoreError: { fontSize: 10, color: '#ef4444', fontWeight: '700', marginTop: 2, textAlign: 'center' },
  validationBanner: { fontSize: 12, color: '#ef4444', fontWeight: '600', marginBottom: 8, textAlign: 'center' },
  footer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, borderTopWidth: 1, gap: 4 },
  saveButton: { padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  saveButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
