import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';

// Matches webapp's lib/observation-data.ts
const MAX_GRAND_TOTAL = 120;

interface Observation {
  id: number;
  school_id: number;
  observer_id: number;
  teacher_id: number;
  teacher_name: string;
  observer_name: string;
  class_name: string;
  date_observed: string;
  subject: string;
  grand_total: number;
}

interface StaffMember {
  staff_id: number;
  name: string;
}

export default function ObservationsScreen() {
  const isDark = useColorScheme() === 'dark';
  const { user } = useAuthStore();

  const isAdmin = (user as any)?.is_admin;
  const isSuperAdmin = (user as any)?.is_super_admin;
  const canFilterByTeacher = isAdmin || isSuperAdmin;

  const [observations, setObservations] = useState<Observation[]>([]);
  const [teachers, setTeachers] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('all');
  const [showTeacherFilter, setShowTeacherFilter] = useState(false);

  useEffect(() => {
    async function loadData(silent = false) {
      if (!silent) setLoading(true);
      try {
        const requests: Promise<any>[] = [api.get('/api/observations')];
        if (canFilterByTeacher) {
          requests.push(api.get('/api/staff?status=approved'));
        }
        const [obsRes, staffRes] = await Promise.all(requests);
        setObservations(obsRes.data || []);
        if (staffRes) setTeachers(staffRes.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    }
    loadData();
  }, [canFilterByTeacher]);

  const handleRefresh = () => {
    setRefreshing(true);
    // Re-run the load effect by calling the fetch directly
    const doRefresh = async () => {
      try {
        const requests: Promise<any>[] = [api.get('/api/observations')];
        if (canFilterByTeacher) requests.push(api.get('/api/staff?status=approved'));
        const [obsRes, staffRes] = await Promise.all(requests);
        setObservations(obsRes.data || []);
        if (staffRes) setTeachers(staffRes.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setRefreshing(false);
      }
    };
    doRefresh();
  };

  const filteredObservations = useMemo(() => {
    return observations.filter(obs => {
      const matchTeacher =
        selectedTeacherId === 'all' || String(obs.teacher_id) === selectedTeacherId;
      if (!matchTeacher) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        obs.teacher_name.toLowerCase().includes(q) ||
        obs.observer_name.toLowerCase().includes(q) ||
        (obs.subject && obs.subject.toLowerCase().includes(q)) ||
        (obs.class_name && obs.class_name.toLowerCase().includes(q))
      );
    });
  }, [observations, selectedTeacherId, searchQuery]);

  const bg = isDark ? '#0a0a0a' : '#f8fafc';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const surface = isDark ? '#111111' : '#ffffff';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';
  const inputBg = isDark ? '#0f172a' : '#f8fafc';

  const selectedTeacherName =
    selectedTeacherId === 'all'
      ? 'All Teachers'
      : teachers.find(t => String(t.staff_id) === selectedTeacherId)?.name ?? 'All Teachers';

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: border, backgroundColor: surface }]}>
        <Text style={[styles.headerTitle, { color: text }]}>Observations</Text>
        <Text style={[styles.headerSub, { color: textMuted }]}>
          {filteredObservations.length} record{filteredObservations.length !== 1 ? 's' : ''}
        </Text>
      </View>

      {/* Search + teacher filter */}
      <View style={[styles.filterBar, { backgroundColor: surface, borderBottomColor: border }]}>
        <View style={[styles.searchBox, { backgroundColor: inputBg, borderColor: border }]}>
          <Text style={[styles.searchIcon, { color: textMuted }]}>🔍</Text>
          <TextInput
            style={[styles.searchInput, { color: text }]}
            placeholder="Search teacher, observer, subject, class..."
            placeholderTextColor={textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Text style={[styles.searchClear, { color: textMuted }]}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Teacher filter — admin/super-admin only */}
        {canFilterByTeacher && (
          <TouchableOpacity
            style={[styles.teacherFilterBtn, {
              borderColor: selectedTeacherId !== 'all' ? primary : border,
              backgroundColor: selectedTeacherId !== 'all' ? 'rgba(0,102,204,0.08)' : inputBg,
            }]}
            onPress={() => setShowTeacherFilter(v => !v)}
          >
            <Text style={[styles.teacherFilterLabel, { color: textMuted }]}>TEACHER</Text>
            <Text style={[styles.teacherFilterValue, { color: selectedTeacherId !== 'all' ? primary : text }]} numberOfLines={1}>
              {selectedTeacherName}
            </Text>
            <Text style={[styles.teacherFilterChevron, { color: textMuted }]}>
              {showTeacherFilter ? '▲' : '▼'}
            </Text>
          </TouchableOpacity>
        )}

        {/* Teacher dropdown */}
        {showTeacherFilter && canFilterByTeacher && (
          <View style={[styles.teacherDropdown, { backgroundColor: surface, borderColor: border }]}>
            <ScrollView style={{ maxHeight: 200 }}>
              {[{ staff_id: 0, name: 'All Teachers' }, ...teachers].map(t => {
                const val = t.staff_id === 0 ? 'all' : String(t.staff_id);
                const isActive = selectedTeacherId === val;
                return (
                  <TouchableOpacity
                    key={val}
                    style={[styles.teacherDropdownItem, isActive && { backgroundColor: 'rgba(0,102,204,0.08)' }]}
                    onPress={() => { setSelectedTeacherId(val); setShowTeacherFilter(false); }}
                  >
                    <Text style={[styles.teacherDropdownText, { color: isActive ? primary : text }]}>
                      {t.name}
                    </Text>
                    {isActive && <Text style={{ color: primary }}>✓</Text>}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </View>

      <ScrollView
        style={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={primary} style={{ marginTop: 40 }} />
        ) : filteredObservations.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ color: textMuted, textAlign: 'center' }}>
              {searchQuery || selectedTeacherId !== 'all'
                ? 'No observations match your search or filter.'
                : 'No observations yet.'}
            </Text>
          </View>
        ) : (
          filteredObservations.map(obs => {
            const scorePercent = Math.round((obs.grand_total / MAX_GRAND_TOTAL) * 100);
            const scoreColor =
              scorePercent >= 75 ? '#10b981' :
              scorePercent >= 50 ? '#f59e0b' : '#ef4444';

            return (
              <View key={obs.id} style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
                {/* Top row */}
                <View style={styles.cardHeader}>
                  <View style={styles.cardLeft}>
                    <Text style={[styles.teacherName, { color: text }]}>{obs.teacher_name}</Text>
                    <Text style={[styles.subtitle, { color: textMuted }]}>Observed by {obs.observer_name}</Text>
                  </View>
                  <View style={styles.cardRight}>
                    <View style={[styles.scoreBadge, { backgroundColor: scoreColor + '20' }]}>
                      <Text style={[styles.scoreTotal, { color: scoreColor }]}>
                        {obs.grand_total}/{MAX_GRAND_TOTAL}
                      </Text>
                    </View>
                    <Text style={[styles.scorePercent, { color: scoreColor }]}>{scorePercent}%</Text>
                  </View>
                </View>

                <View style={[styles.divider, { backgroundColor: border }]} />

                {/* Detail row */}
                <View style={styles.detailsRow}>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, { color: textMuted }]}>Date</Text>
                    <Text style={[styles.detailValue, { color: text }]}>
                      {new Date(obs.date_observed).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                    </Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, { color: textMuted }]}>Class</Text>
                    <Text style={[styles.detailValue, { color: text }]}>{obs.class_name}</Text>
                  </View>
                  <View style={styles.detailItem}>
                    <Text style={[styles.detailLabel, { color: textMuted }]}>Subject</Text>
                    <Text style={[styles.detailValue, { color: text }]} numberOfLines={1}>{obs.subject}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: 16, paddingBottom: 10, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  headerSub: { fontSize: 12, marginTop: 2 },
  filterBar: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, gap: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 },
  searchIcon: { fontSize: 14, marginRight: 6 },
  searchInput: { flex: 1, fontSize: 14, padding: 0 },
  searchClear: { fontSize: 14, paddingLeft: 8 },
  teacherFilterBtn: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, gap: 6 },
  teacherFilterLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  teacherFilterValue: { flex: 1, fontSize: 13, fontWeight: '600' },
  teacherFilterChevron: { fontSize: 12 },
  teacherDropdown: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  teacherDropdownItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12 },
  teacherDropdownText: { fontSize: 14, fontWeight: '500' },
  list: { flex: 1, paddingHorizontal: 12, paddingTop: 12 },
  emptyState: { marginTop: 60, alignItems: 'center', paddingHorizontal: 32 },
  card: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardLeft: { flex: 1, marginRight: 12 },
  cardRight: { alignItems: 'flex-end' },
  teacherName: { fontSize: 15, fontWeight: '700', marginBottom: 3 },
  subtitle: { fontSize: 12 },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginBottom: 2 },
  scoreTotal: { fontSize: 15, fontWeight: '800' },
  scorePercent: { fontSize: 11, fontWeight: '600' },
  divider: { height: 1, marginVertical: 10 },
  detailsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  detailItem: { flex: 1 },
  detailLabel: { fontSize: 10, textTransform: 'uppercase', marginBottom: 3, fontWeight: '700' },
  detailValue: { fontSize: 13, fontWeight: '500' },
});
