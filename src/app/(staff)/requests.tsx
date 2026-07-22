import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';

interface ClassItem { class_id: number; class_name: string; }
interface SubjectItem { subject_id: number; subject_name: string; }
interface RequestItem {
  request_id: number;
  request_type: string;
  status: string;
  created_at: string;
  details: { class_id?: number; class_name?: string; subject_id?: number; subject_name?: string; };
}

export default function RequestsScreen() {
  const isDark = useColorScheme() === 'dark';
  
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  
  const [requestMode, setRequestMode] = useState<'subject' | 'class_teacher'>('subject');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadAllData = async (silent = false) => {
    if (!silent) setLoadingInitial(true);
    try {
      const [classRes, reqRes] = await Promise.all([
        api.get('/api/classes?action=classes'),
        api.get('/api/requests'),
      ]);
      setClasses(classRes.data || []);
      setRequests(reqRes.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingInitial(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadAllData(true);
  };

  useEffect(() => {
    if (!selectedClass) return;
    async function loadSubjects() {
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
    loadSubjects();
  }, [selectedClass]);

  const handleSubmit = async () => {
    if (requestMode === 'subject' && !selectedSubject) return;
    if (!selectedClass) return;
    
    setSubmitting(true);
    try {
      const className = classes.find(c => String(c.class_id) === selectedClass)?.class_name;
      const subjectName = subjects.find(s => String(s.subject_id) === selectedSubject)?.subject_name;
      
      const payload = {
        request_type: requestMode,
        details: { 
          class_id: parseInt(selectedClass), 
          class_name: className,
          ...(requestMode === 'subject' && {
            subject_id: parseInt(selectedSubject),
            subject_name: subjectName
          })
        },
      };

      await api.post('/api/requests', payload);
      Alert.alert('Success', 'Request sent successfully!');
      setSelectedClass('');
      setSelectedSubject('');
      
      const reqRes = await api.get('/api/requests');
      setRequests(reqRes.data || []);
    } catch {
      Alert.alert('Error', 'Failed to send request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const bg = isDark ? '#0a0a0a' : '#f8fafc';
  const surface = isDark ? '#111111' : '#ffffff';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';

  if (loadingInitial) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: bg, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </SafeAreaView>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved': return '#10b981';
      case 'pending': return '#f59e0b';
      case 'rejected': return '#ef4444';
      default: return textMuted;
    }
  };

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: bg }]}>
      <View style={[s.header, { borderBottomColor: border, backgroundColor: surface }]}>
        <Text style={[s.headerTitle, { color: text }]}>Requests</Text>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />
        }
      >
        {/* Form Section */}
        <View style={[s.formCard, { backgroundColor: surface, borderColor: border }]}>
          <Text style={[s.sectionTitle, { color: text }]}>Make a Request</Text>
          
          <Text style={[s.label, { color: textMuted }]}>Request Type</Text>
          <View style={s.row}>
            <TouchableOpacity 
              style={[s.pill, requestMode === 'subject' ? { backgroundColor: primary, borderColor: primary } : { borderColor: border }]} 
              onPress={() => { setRequestMode('subject'); setSelectedClass(''); setSelectedSubject(''); setSubjects([]); }}
            >
              <Text style={[s.pillText, { color: requestMode === 'subject' ? '#fff' : text }]}>Subject</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[s.pill, requestMode === 'class_teacher' ? { backgroundColor: primary, borderColor: primary } : { borderColor: border }]} 
              onPress={() => { setRequestMode('class_teacher'); setSelectedClass(''); setSelectedSubject(''); setSubjects([]); }}
            >
              <Text style={[s.pillText, { color: requestMode === 'class_teacher' ? '#fff' : text }]}>Class Teacher</Text>
            </TouchableOpacity>
          </View>

          <Text style={[s.label, { color: textMuted }]}>Select Class</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scrollRow}>
            {classes.map(c => (
              <TouchableOpacity
                key={c.class_id}
                style={[s.pill, selectedClass === String(c.class_id) ? { backgroundColor: primary, borderColor: primary } : { borderColor: border }]}
                onPress={() => {
                  setSelectedClass(String(c.class_id));
                  setSelectedSubject('');
                  setSubjects([]);
                }}
              >
                <Text style={[s.pillText, { color: selectedClass === String(c.class_id) ? '#fff' : text }]}>{c.class_name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {requestMode === 'subject' && (
            <>
              <Text style={[s.label, { color: textMuted }]}>Select Subject</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scrollRow}>
                {!selectedClass ? (
                  <Text style={{ color: textMuted, paddingVertical: 8 }}>Select a class first</Text>
                ) : loadingSubjects ? (
                  <ActivityIndicator size="small" color={primary} style={{ marginVertical: 8 }} />
                ) : subjects.length === 0 ? (
                  <Text style={{ color: textMuted, paddingVertical: 8 }}>No subjects found</Text>
                ) : (
                  subjects.map(sub => (
                    <TouchableOpacity
                      key={sub.subject_id}
                      style={[s.pill, selectedSubject === String(sub.subject_id) ? { backgroundColor: primary, borderColor: primary } : { borderColor: border }]}
                      onPress={() => setSelectedSubject(String(sub.subject_id))}
                    >
                      <Text style={[s.pillText, { color: selectedSubject === String(sub.subject_id) ? '#fff' : text }]}>{sub.subject_name}</Text>
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            </>
          )}

          <TouchableOpacity 
            style={[s.submitButton, { backgroundColor: primary, opacity: submitting || !selectedClass || (requestMode === 'subject' && !selectedSubject) ? 0.5 : 1 }]}
            disabled={submitting || !selectedClass || (requestMode === 'subject' && !selectedSubject)}
            onPress={handleSubmit}
          >
            {submitting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.submitButtonText}>Submit Request</Text>}
          </TouchableOpacity>
        </View>

        {/* History Section */}
        <Text style={[s.sectionTitle, { color: text, marginTop: 24, marginBottom: 12 }]}>Your Requests</Text>
        
        {requests.length === 0 ? (
          <View style={[s.emptyState, { borderColor: border }]}>
            <Text style={{ color: textMuted }}>No requests found.</Text>
          </View>
        ) : (
          requests.map(r => {
            const isSubject = r.request_type === 'subject' || r.request_type === 'class_assignment';
            return (
              <View key={r.request_id} style={[s.requestCard, { backgroundColor: surface, borderColor: border }]}>
                <View style={s.requestHeader}>
                  <Text style={[s.requestClassName, { color: text }]}>{r.details?.class_name || 'Unknown Class'}</Text>
                  <View style={[s.typeBadge, { backgroundColor: isSubject ? 'rgba(16,185,129,0.1)' : 'rgba(99,102,241,0.1)' }]}>
                    <Text style={[s.typeBadgeText, { color: isSubject ? '#34d399' : '#818cf8' }]}>
                      {isSubject ? 'Subject' : r.request_type === 'class_teacher' ? 'Class Teacher' : r.request_type}
                    </Text>
                  </View>
                </View>
                
                {isSubject && (
                  <Text style={[s.requestSubjectName, { color: textMuted }]}>
                    Subject: <Text style={{ color: text, fontWeight: '500' }}>{r.details?.subject_name || '—'}</Text>
                  </Text>
                )}

                <View style={s.requestFooter}>
                  <Text style={[s.requestDate, { color: textMuted }]}>
                    {new Date(r.created_at).toLocaleDateString()}
                  </Text>
                  <Text style={[s.statusText, { color: getStatusColor(r.status) }]}>
                    {r.status.toUpperCase()}
                  </Text>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 40 },
  formCard: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 12 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', marginTop: 8 },
  row: { flexDirection: 'row', gap: 8 },
  scrollRow: { paddingVertical: 4, gap: 8, paddingRight: 24 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8 },
  pillText: { fontSize: 13, fontWeight: '600' },
  submitButton: { padding: 14, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  submitButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  emptyState: { padding: 32, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center' },
  requestCard: { padding: 16, borderRadius: 12, borderWidth: 1, marginBottom: 12, gap: 8 },
  requestHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  requestClassName: { fontSize: 16, fontWeight: '700' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 100 },
  typeBadgeText: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  requestSubjectName: { fontSize: 13 },
  requestFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  requestDate: { fontSize: 12 },
  statusText: { fontSize: 11, fontWeight: '800' },
});
