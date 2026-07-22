import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { AppSymbol } from '@/lib/AppSymbol';
import { getCachedTimetable, setCachedTimetable } from '@/lib/storage';
import { RefreshControl } from 'react-native';

// Type definitions from web app
interface Assignment {
  subject_id: number;
  subject_name: string;
  staff_id?: number | null;
  staff_name?: string | null;
}

interface Period {
  period_id: number;
  period_number: number;
  start_time: string;
  end_time: string;
  is_break: boolean;
  break_name?: string;
  custom_label?: string | null;
  assignments: Assignment[];
}

interface DaySchedule {
  schedule_id: number;
  start_time: string;
  end_time: string;
  period_duration_minutes: number;
  periods: Period[];
}

interface TimetableData {
  timetable_id: number;
  class_id: number;
  class_name: string;
  schedules: Record<string, DaySchedule>;
}

const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const SUBJECT_COLORS = [
  { bg: '#dbeafe', text: '#1e40af', border: '#bfdbfe' },
  { bg: '#dcfce7', text: '#166534', border: '#bbf7d0' },
  { bg: '#fef3c7', text: '#92400e', border: '#fde68a' },
  { bg: '#fce7f3', text: '#9d174d', border: '#fbcfe8' },
  { bg: '#ede9fe', text: '#5b21b6', border: '#ddd6fe' },
  { bg: '#e0f2fe', text: '#075985', border: '#bae6fd' },
  { bg: '#ffedd5', text: '#7c2d12', border: '#fed7aa' },
];

const SUBJECT_COLORS_DARK = [
  { bg: 'rgba(59,130,246,0.18)', text: '#93c5fd', border: 'rgba(59,130,246,0.3)' },
  { bg: 'rgba(16,185,129,0.18)', text: '#6ee7b7', border: 'rgba(16,185,129,0.3)' },
  { bg: 'rgba(245,158,11,0.18)', text: '#fcd34d', border: 'rgba(245,158,11,0.3)' },
  { bg: 'rgba(236,72,153,0.18)', text: '#f9a8d4', border: 'rgba(236,72,153,0.3)' },
  { bg: 'rgba(139,92,246,0.18)', text: '#c4b5fd', border: 'rgba(139,92,246,0.3)' },
  { bg: 'rgba(14,165,233,0.18)', text: '#7dd3fc', border: 'rgba(14,165,233,0.3)' },
  { bg: 'rgba(249,115,22,0.18)', text: '#fdba74', border: 'rgba(249,115,22,0.3)' },
];

const CUSTOM_COLOR = { bg: '#fef3c7', text: '#92400e', border: '#fde68a' };
const CUSTOM_COLOR_DARK = { bg: 'rgba(245,158,11,0.18)', text: '#fcd34d', border: 'rgba(245,158,11,0.3)' };

function getSubjectColor(id: number, isDark: boolean) {
  const i = id % SUBJECT_COLORS.length;
  return isDark ? SUBJECT_COLORS_DARK[i] : SUBJECT_COLORS[i];
}

const fmt24 = (t: string) => (t || '').slice(0, 5);

export default function TimetableScreen() {
  const isDark = useColorScheme() === 'dark';
  const { user } = useAuthStore();
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timetable, setTimetable] = useState<TimetableData | null>(null);
  const [activeDay, setActiveDay] = useState('');
  const [isOffline, setIsOffline] = useState(false);

  const loadData = useCallback(async (silent = false) => {
    if (!user?.student_id) {
      setError('No student ID found.');
      setLoading(false);
      return;
    }
    
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    
    // Load from cache first
    if (!silent) {
      try {
        const cached = await getCachedTimetable();
        if (cached) {
          setTimetable(cached);
          const schedules = cached.schedules || {};
          const days = Object.keys(schedules).sort(
            (a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)
          );
          if (days[0]) {
            setActiveDay(days[0]);
          }
        }
      } catch (cacheErr) {
        console.error('Failed to load cached timetable:', cacheErr);
      }
    }

    try {
      // 1. Get class ID
      const studentRes = await api.get(`/api/students?action=details&student_id=${user.student_id}`);
      const classId = studentRes.data?.class_id;
      
      if (!classId) {
        if (!timetable) setError('Could not determine your class.');
        return;
      }

      // 2. Get timetable
      const timetableRes = await api.get(`/api/timetables/${classId}?byClass=true`);
      if (timetableRes.data) {
        setTimetable(timetableRes.data);
        await setCachedTimetable(timetableRes.data);
        setIsOffline(false);
        const schedules = timetableRes.data.schedules || {};
        const days = Object.keys(schedules).sort(
          (a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)
        );
        if (days[0] && (!activeDay || !schedules[activeDay])) {
          setActiveDay(days[0]);
        }
      } else {
        if (!timetable) setError('No timetable found for your class.');
      }
    } catch (err: any) {
      console.error(err);
      if (timetable) {
        // Fallback to cached data succeeded, show offline warning
        setIsOffline(true);
      } else {
        if (err.response?.status === 404) {
          setError('No timetable found for your class.');
        } else {
          setError('Failed to load timetable.');
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, timetable, activeDay]);

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  const sortedDays = useMemo(() => {
    if (!timetable?.schedules) return [];
    return Object.keys(timetable.schedules).sort(
      (a, b) => DAY_ORDER.indexOf(a) - DAY_ORDER.indexOf(b)
    );
  }, [timetable]);

  const bg = isDark ? '#0a0a0a' : '#f8fafc';
  const surface = isDark ? '#111111' : '#ffffff';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';

  if (loading) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: bg, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </SafeAreaView>
    );
  }

  if (error || !timetable || sortedDays.length === 0) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: bg, justifyContent: 'center', alignItems: 'center' }]}>
        <AppSymbol name="calendar" size={48} color={textMuted} style={{ marginBottom: 16 }} />
        <Text style={{ color: text, fontSize: 18, fontWeight: '700', marginBottom: 8 }}>
          {error || 'No Timetable Found'}
        </Text>
        <Text style={{ color: textMuted, fontSize: 14, textAlign: 'center', marginHorizontal: 32 }}>
          Your class doesn&apos;t have a published schedule yet.
        </Text>
        <TouchableOpacity
          style={{ marginTop: 24, paddingHorizontal: 20, paddingVertical: 10, backgroundColor: primary, borderRadius: 8 }}
          onPress={() => loadData()}
        >
          <Text style={{ color: '#fff', fontWeight: '600' }}>Retry</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const currentSchedule = timetable.schedules[activeDay];
  
  return (
    <SafeAreaView style={[s.flex, { backgroundColor: bg }]}>
      <View style={[s.header, { borderBottomColor: border, backgroundColor: surface }]}>
        <View>
          <Text style={[s.headerTitle, { color: text }]}>Timetable</Text>
          {isOffline && (
            <Text style={{ fontSize: 11, color: '#ef4444', fontWeight: '600', marginTop: 2 }}>
              ⚠️ Viewing Offline/Cached Schedule
            </Text>
          )}
        </View>
        <Text style={[s.headerSub, { color: primary }]}>{timetable.class_name}</Text>
      </View>

      <View style={[s.daySwitcherContainer, { borderBottomColor: border, backgroundColor: surface }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.dayScroll}>
          {sortedDays.map(day => {
            const isActive = day === activeDay;
            return (
              <TouchableOpacity
                key={day}
                style={[
                  s.dayTab,
                  isActive && { borderBottomColor: primary, borderBottomWidth: 2 }
                ]}
                onPress={() => setActiveDay(day)}
              >
                <Text style={[
                  s.dayTabText,
                  { color: isActive ? primary : textMuted, fontWeight: isActive ? '700' : '500' }
                ]}>
                  {day.slice(0, 3)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={s.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />
        }
      >
        {currentSchedule?.periods.map((p, idx) => {
          const isBreak = p.is_break;
          const assignment = p.assignments?.[0];
          
          if (isBreak) {
            return (
              <View key={`period-${p.period_id}-${idx}`} style={[s.periodCard, s.breakCard]}>
                <View style={s.timeCol}>
                  <Text style={[s.timeText, { color: textMuted }]}>{fmt24(p.start_time)}</Text>
                  <View style={[s.timeLine, { backgroundColor: border }]} />
                  <Text style={[s.timeText, { color: textMuted }]}>{fmt24(p.end_time)}</Text>
                </View>
                <View style={[s.breakContent, { backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9', borderColor: border }]}>
                  <Text style={[s.breakText, { color: textMuted }]}>{p.break_name || 'Break'}</Text>
                </View>
              </View>
            );
          }

          let label = 'Free';
          let teacher = '';
          let color = { bg: isDark ? 'rgba(255,255,255,0.05)' : '#f1f5f9', text: textMuted, border: border };
          
          if (assignment) {
            label = assignment.subject_name;
            teacher = assignment.staff_name || '';
            color = getSubjectColor(assignment.subject_id, isDark);
          } else if (p.custom_label) {
            label = `✦ ${p.custom_label}`;
            color = isDark ? CUSTOM_COLOR_DARK : CUSTOM_COLOR;
          }

          return (
            <View key={`period-${p.period_id}-${idx}`} style={[s.periodCard]}>
              <View style={s.timeCol}>
                <Text style={[s.timeText, { color: textMuted }]}>{fmt24(p.start_time)}</Text>
                <View style={[s.timeLine, { backgroundColor: border }]} />
                <Text style={[s.timeText, { color: textMuted }]}>{fmt24(p.end_time)}</Text>
              </View>
              
              <View style={[s.subjectContent, { backgroundColor: color.bg, borderColor: color.border }]}>
                <View style={s.periodNumBadge}>
                  <Text style={[s.periodNumText, { color: isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)' }]}>P{p.period_number}</Text>
                </View>
                <Text style={[s.subjectName, { color: color.text }]}>{label}</Text>
                {!!teacher && (
                  <Text style={[s.teacherName, { color: color.text, opacity: 0.8 }]}>{teacher}</Text>
                )}
              </View>
            </View>
          );
        })}
        {(!currentSchedule?.periods || currentSchedule.periods.length === 0) && (
          <Text style={{ color: textMuted, textAlign: 'center', marginTop: 32 }}>No periods scheduled for this day.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: 16, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  headerSub: { fontSize: 13, backgroundColor: 'rgba(0,102,204,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, overflow: 'hidden', fontWeight: '700' },
  daySwitcherContainer: { borderBottomWidth: 1 },
  dayScroll: { paddingHorizontal: 8 },
  dayTab: { paddingVertical: 12, paddingHorizontal: 16, marginRight: 8 },
  dayTabText: { fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 },
  listContent: { padding: 16, gap: 12 },
  periodCard: { flexDirection: 'row', gap: 12, minHeight: 80 },
  breakCard: { minHeight: 60 },
  timeCol: { width: 45, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  timeText: { fontSize: 11, fontWeight: '700' },
  timeLine: { width: 2, flex: 1, marginVertical: 6, borderRadius: 1 },
  breakContent: { flex: 1, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  breakText: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  subjectContent: { flex: 1, borderRadius: 12, padding: 16, borderWidth: 1, justifyContent: 'center' },
  periodNumBadge: { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(0,0,0,0.05)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  periodNumText: { fontSize: 10, fontWeight: '800' },
  subjectName: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  teacherName: { fontSize: 13, fontStyle: 'italic', fontWeight: '500' },
});
