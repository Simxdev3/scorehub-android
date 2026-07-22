import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Modal,
  Alert,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { AppSymbol } from '@/lib/AppSymbol';

interface Student {
  student_id: number;
  name: string;
  student_code: string;
  gender?: string | null;
  class_id?: number;
  class_name?: string;
  optional_subject_id?: number | null;
}

interface ClassItem {
  class_id: number;
  class_name: string;
  class_type: string;
}

interface SubjectItem {
  subject_id: number;
  subject_name: string;
  subject_type?: string;
}

const LIGHT = {
  bg: '#f8fafc', surface: '#ffffff', card: 'rgba(0,0,0,0.03)',
  border: '#e2e8f0', text: '#1e293b', textMuted: '#64748b',
  primary: '#0066cc', inputBg: '#ffffff',
};
const DARK = {
  bg: '#0a0a0a', surface: '#111111', card: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.12)', text: '#ffffff', textMuted: '#94a3b8',
  primary: '#0066cc', inputBg: '#0f172a',
};

function initials(name: string) {
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

const GENDER_COLORS: Record<string, string> = {
  Male: '#3b82f6',
  Female: '#ec4899',
};

export default function StudentsScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { user } = useAuthStore();

  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState<number | 'all'>('all');
  const [genderFilter, setGenderFilter] = useState<string>('All');

  // Edit modal state
  const [editTarget, setEditTarget] = useState<Student | null>(null);
  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editGender, setEditGender] = useState('');
  const [editClassId, setEditClassId] = useState<number | ''>('');
  const [editOptionalSubjectId, setEditOptionalSubjectId] = useState<number | ''>('');
  const [optionalSubjects, setOptionalSubjects] = useState<SubjectItem[]>([]);
  const [editSaving, setEditSaving] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [studentsRes, classRes] = await Promise.all([
        api.get('/api/students?action=manage'),
        api.get('/api/classes?action=classes'),
      ]);
      setStudents(studentsRes.data || []);
      setClasses(classRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRefresh = () => { setRefreshing(true); loadData(true); };

  // Load optional subjects when edit class changes
  useEffect(() => {
    if (!editClassId) { setOptionalSubjects([]); return; }
    api.get(`/api/subjects?class_id=${editClassId}&type=optional`)
      .then(res => setOptionalSubjects(res.data || []))
      .catch(() => setOptionalSubjects([]));
  }, [editClassId]);

  const filtered = useMemo(() => {
    return students.filter(s => {
      const matchSearch = search === '' || s.name.toLowerCase().includes(search.toLowerCase()) || s.student_code.toLowerCase().includes(search.toLowerCase());
      const matchClass = classFilter === 'all' || s.class_id === classFilter;
      const matchGender = genderFilter === 'All' || s.gender === genderFilter;
      return matchSearch && matchClass && matchGender;
    });
  }, [students, search, classFilter, genderFilter]);

  const openEdit = (student: Student) => {
    setEditTarget(student);
    setEditName(student.name);
    setEditCode(student.student_code);
    setEditGender(student.gender || '');
    setEditClassId(student.class_id || '');
    setEditOptionalSubjectId(student.optional_subject_id || '');
  };

  const handleSave = async () => {
    if (!editTarget) return;
    setEditSaving(true);
    try {
      await api.patch('/api/students', {
        student_id: editTarget.student_id,
        name: editName.trim(),
        student_code: editCode.trim(),
        gender: editGender || null,
        class_id: editClassId || null,
        optional_subject_id: editOptionalSubjectId || null,
      });
      setEditTarget(null);
      loadData(true);
      Alert.alert('Saved', 'Student details updated.');
    } catch (err: any) {
      Alert.alert('Error', err.response?.data?.error || 'Failed to update student.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = (student: Student) => {
    Alert.alert(
      'Delete Student',
      `Are you sure you want to permanently delete ${student.name}?\n\nThis will remove all their marks and results.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/api/students?student_id=${student.student_id}`);
              setStudents(prev => prev.filter(s => s.student_id !== student.student_id));
            } catch (err: any) {
              Alert.alert('Error', err.response?.data?.error || 'Failed to delete student.');
            }
          },
        },
      ]
    );
  };

  const primary = '#0066cc';

  const renderStudent = ({ item }: { item: Student }) => {
    const avatarColor = GENDER_COLORS[item.gender || ''] || '#64748b';
    return (
      <View style={[s.studentCard, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={[s.avatar, { backgroundColor: avatarColor + '20' }]}>
          <Text style={[s.avatarText, { color: avatarColor }]}>{initials(item.name)}</Text>
        </View>

        <View style={s.studentInfo}>
          <Text style={[s.studentName, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[s.studentCode, { color: c.textMuted }]}>
            {item.student_code}
            {item.class_name ? ` · ${item.class_name}` : ''}
          </Text>
          {item.gender ? (
            <View style={[s.genderBadge, { backgroundColor: avatarColor + '15' }]}>
              <Text style={[s.genderBadgeText, { color: avatarColor }]}>{item.gender}</Text>
            </View>
          ) : null}
        </View>

        <View style={s.cardActions}>
          <TouchableOpacity style={[s.actionBtn, { backgroundColor: 'rgba(0,102,204,0.1)' }]} onPress={() => openEdit(item)}>
            <AppSymbol name="marks" size={14} color={primary} />
          </TouchableOpacity>
          <TouchableOpacity style={[s.actionBtn, { backgroundColor: 'rgba(239,68,68,0.1)' }]} onPress={() => handleDelete(item)}>
            <AppSymbol name="rejected" size={14} color="#ef4444" />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[s.header, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
        <Text style={[s.headerTitle, { color: c.text }]}>Students</Text>
        <View style={[s.countBadge, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[s.countText, { color: c.textMuted }]}>{students.length} total</Text>
        </View>
      </View>

      {/* Search */}
      <View style={[s.searchBar, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <View style={[s.searchBox, { backgroundColor: c.inputBg, borderColor: c.border }]}>
          <AppSymbol name="marks" size={16} color={c.textMuted} />
          <TextInput
            style={[s.searchInput, { color: c.text }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or code…"
            placeholderTextColor={c.textMuted}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Text style={{ color: c.textMuted, fontSize: 16 }}>×</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.filterScroll} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
          {/* Gender filter */}
          {['All', 'Male', 'Female'].map(g => (
            <TouchableOpacity
              key={g}
              style={[s.chip, genderFilter === g && { backgroundColor: primary }]}
              onPress={() => setGenderFilter(g)}
            >
              <Text style={[s.chipText, { color: genderFilter === g ? '#fff' : c.textMuted }]}>{g}</Text>
            </TouchableOpacity>
          ))}
          {/* Class filter */}
          <TouchableOpacity
            style={[s.chip, classFilter === 'all' && { backgroundColor: c.card }]}
            onPress={() => setClassFilter('all')}
          >
            <Text style={[s.chipText, { color: classFilter === 'all' ? c.text : c.textMuted }]}>All Classes</Text>
          </TouchableOpacity>
          {classes.map(cl => (
            <TouchableOpacity
              key={cl.class_id}
              style={[s.chip, classFilter === cl.class_id && { backgroundColor: primary }]}
              onPress={() => setClassFilter(cl.class_id)}
            >
              <Text style={[s.chipText, { color: classFilter === cl.class_id ? '#fff' : c.textMuted }]}>{cl.class_name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* List */}
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => String(item.student_id)}
          renderItem={renderStudent}
          contentContainerStyle={s.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />}
          ListEmptyComponent={
            <View style={s.center}>
              <AppSymbol name="profile" size={40} color={c.textMuted} style={{ marginBottom: 12 }} />
              <Text style={{ color: c.textMuted, fontSize: 15 }}>No students found</Text>
            </View>
          }
        />
      )}

      {/* Edit Modal */}
      <Modal visible={!!editTarget} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEditTarget(null)}>
        <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
          <View style={[s.modalHeader, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
            <TouchableOpacity onPress={() => setEditTarget(null)}>
              <Text style={{ color: primary, fontSize: 16, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
            <Text style={[s.modalTitle, { color: c.text }]}>Edit Student</Text>
            <TouchableOpacity onPress={handleSave} disabled={editSaving}>
              {editSaving
                ? <ActivityIndicator size="small" color={primary} />
                : <Text style={{ color: primary, fontSize: 16, fontWeight: '700' }}>Save</Text>
              }
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={s.modalContent} keyboardShouldPersistTaps="handled">
            <View style={[s.formCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              {/* Name */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>Full Name</Text>
                <TextInput
                  style={[s.fieldInput, { color: c.text, borderColor: c.border, backgroundColor: c.inputBg }]}
                  value={editName}
                  onChangeText={setEditName}
                />
              </View>

              {/* Student Code */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>Student Code</Text>
                <TextInput
                  style={[s.fieldInput, { color: c.text, borderColor: c.border, backgroundColor: c.inputBg }]}
                  value={editCode}
                  onChangeText={setEditCode}
                  autoCapitalize="characters"
                />
              </View>

              {/* Gender */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>Gender</Text>
                <View style={s.toggleRow}>
                  {['Male', 'Female', 'Other'].map(g => (
                    <TouchableOpacity
                      key={g}
                      style={[s.toggleBtn, { borderColor: c.border, backgroundColor: editGender === g ? primary : c.card }]}
                      onPress={() => setEditGender(g)}
                    >
                      <Text style={{ color: editGender === g ? '#fff' : c.textMuted, fontWeight: '600', fontSize: 13 }}>{g}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Class */}
              <View style={s.fieldGroup}>
                <Text style={[s.label, { color: c.textMuted }]}>Class</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {classes.map(cl => (
                    <TouchableOpacity
                      key={cl.class_id}
                      style={[s.chip, { borderColor: c.border, backgroundColor: editClassId === cl.class_id ? primary : c.card }]}
                      onPress={() => setEditClassId(cl.class_id)}
                    >
                      <Text style={{ color: editClassId === cl.class_id ? '#fff' : c.textMuted, fontWeight: '600', fontSize: 13 }}>{cl.class_name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Optional Subject */}
              {optionalSubjects.length > 0 && (
                <View style={s.fieldGroup}>
                  <Text style={[s.label, { color: c.textMuted }]}>Optional Subject</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    <TouchableOpacity
                      style={[s.chip, { borderColor: c.border, backgroundColor: editOptionalSubjectId === '' ? primary : c.card }]}
                      onPress={() => setEditOptionalSubjectId('')}
                    >
                      <Text style={{ color: editOptionalSubjectId === '' ? '#fff' : c.textMuted, fontWeight: '600', fontSize: 13 }}>None</Text>
                    </TouchableOpacity>
                    {optionalSubjects.map(sub => (
                      <TouchableOpacity
                        key={sub.subject_id}
                        style={[s.chip, { borderColor: c.border, backgroundColor: editOptionalSubjectId === sub.subject_id ? primary : c.card }]}
                        onPress={() => setEditOptionalSubjectId(sub.subject_id)}
                      >
                        <Text style={{ color: editOptionalSubjectId === sub.subject_id ? '#fff' : c.textMuted, fontWeight: '600', fontSize: 13 }}>{sub.subject_name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  countBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, borderWidth: 1 },
  countText: { fontSize: 12, fontWeight: '700' },
  searchBar: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, gap: 8 },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterScroll: { marginTop: 4 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
    borderWidth: 1, borderColor: 'transparent',
  },
  chipText: { fontSize: 12, fontWeight: '600' },
  listContent: { padding: 12, gap: 10, paddingBottom: 40 },
  studentCard: {
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: 14, borderWidth: 1, gap: 12,
  },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 16, fontWeight: '800' },
  studentInfo: { flex: 1, gap: 3 },
  studentName: { fontSize: 15, fontWeight: '700' },
  studentCode: { fontSize: 12, fontWeight: '500' },
  genderBadge: { alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginTop: 2 },
  genderBadgeText: { fontSize: 10, fontWeight: '700' },
  cardActions: { flexDirection: 'row', gap: 8 },
  actionBtn: { width: 32, height: 32, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  // Modal
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalContent: { padding: 16, paddingBottom: 48 },
  formCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 20 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldInput: { borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 15 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleBtn: { flex: 1, padding: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
});
