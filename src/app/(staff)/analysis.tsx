import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ClassStat {
  class_id: number;
  class_name: string;
  student_count: number;
  average_score: number;
  pass_rate: number;
  distinction_rate: number;
}

interface GenderData {
  male: number;
  female: number;
  unknown: number;
  male_average?: number;
  female_average?: number;
  male_pass_rate?: number;
  female_pass_rate?: number;
}

interface SchoolStats {
  term: string;
  total_students: number;
  school_average: number;
  school_pass_rate: number;
  best_class: ClassStat | null;
  worst_class: ClassStat | null;
  class_stats: ClassStat[];
  gender?: GenderData;
}

const TERMS = ['Term 1', 'Term 2', 'Term 3'];

const LIGHT = {
  bg: '#f8fafc', surface: '#ffffff', card: 'rgba(0,0,0,0.04)',
  border: '#e2e8f0', text: '#1e293b', textMuted: '#64748b', primary: '#0066cc',
};
const DARK = {
  bg: '#0a0a0a', surface: '#111111', card: 'rgba(255,255,255,0.06)',
  border: 'rgba(255,255,255,0.12)', text: '#ffffff', textMuted: '#94a3b8', primary: '#0066cc',
};

function scoreColor(score: number): string {
  if (score >= 75) return '#10b981';
  if (score >= 60) return '#8b5cf6';
  if (score >= 40) return '#f59e0b';
  return '#ef4444';
}

// Simple horizontal bar chart row
function BarRow({ label, value, maxValue, color, suffix = '%', highlighted = false }: {
  label: string;
  value: number;
  maxValue: number;
  color: string;
  suffix?: string;
  highlighted?: boolean;
}) {
  const barWidth = maxValue > 0 ? (value / maxValue) * 100 : 0;
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;

  return (
    <View style={br.row}>
      <Text style={[br.label, { color: c.text }, highlighted && br.highlighted]} numberOfLines={1}>{label}</Text>
      <View style={[br.barTrack, { backgroundColor: isDark ? '#1e293b' : '#e2e8f0' }]}>
        <View style={[br.barFill, { width: `${barWidth}%`, backgroundColor: color }]} />
      </View>
      <Text style={[br.value, { color }]}>{Math.round(value)}{suffix}</Text>
    </View>
  );
}

const br = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  label: { width: 80, fontSize: 12, fontWeight: '600' },
  highlighted: { fontWeight: '800' },
  barTrack: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 5 },
  value: { width: 44, fontSize: 12, fontWeight: '800', textAlign: 'right' },
});

function KpiCard({ label, value, suffix = '%', accent }: { label: string; value: number | string; suffix?: string; accent: string }) {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  return (
    <View style={[kpi.card, { backgroundColor: c.surface, borderColor: c.border, borderTopColor: accent }]}>
      <Text style={[kpi.label, { color: c.textMuted }]}>{label}</Text>
      <Text style={[kpi.value, { color: accent }]}>
        {typeof value === 'number' ? Math.round(value) : value}{typeof suffix === 'string' && typeof value === 'number' ? suffix : ''}
      </Text>
    </View>
  );
}

const kpi = StyleSheet.create({
  card: { flex: 1, borderRadius: 12, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 6, minWidth: 80 },
  label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  value: { fontSize: 24, fontWeight: '900' },
});

function GenderRow({ label, count, avg, passRate, color }: { label: string; count: number; avg?: number; passRate?: number; color: string }) {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  return (
    <View style={[gr.row, { backgroundColor: color + '15', borderColor: color + '30' }]}>
      <View style={[gr.dot, { backgroundColor: color }]} />
      <Text style={[gr.label, { color: c.text }]}>{label}</Text>
      <View style={gr.stats}>
        <Text style={[gr.stat, { color: c.text }]}>{count} <Text style={{ color: c.textMuted, fontSize: 10 }}>students</Text></Text>
        {avg !== undefined && <Text style={[gr.stat, { color: color }]}>{Math.round(avg)}% avg</Text>}
        {passRate !== undefined && <Text style={[gr.stat, { color: color }]}>{Math.round(passRate)}% pass</Text>}
      </View>
    </View>
  );
}

const gr = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, gap: 10, marginBottom: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { fontWeight: '700', fontSize: 14, minWidth: 60 },
  stats: { flex: 1, flexDirection: 'row', gap: 12, justifyContent: 'flex-end', flexWrap: 'wrap' },
  stat: { fontSize: 13, fontWeight: '600' },
});

function SectionTitle({ title, c }: { title: string; c: typeof LIGHT }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
      <View style={{ width: 3, height: 16, backgroundColor: '#0066cc', borderRadius: 2 }} />
      <Text style={{ color: c.text, fontSize: 15, fontWeight: '800' }}>{title}</Text>
    </View>
  );
}

export default function AnalysisScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;

  const [selectedTerm, setSelectedTerm] = useState('Term 1');
  const [stats, setStats] = useState<SchoolStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async (term: string, silent = false) => {
    if (!silent) { setLoading(true); setError(null); }
    try {
      const res = await api.get(`/api/results?action=school-stats&term=${encodeURIComponent(term)}`);
      setStats(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to load statistics.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchStats(selectedTerm); }, [selectedTerm, fetchStats]);

  const handleRefresh = () => { setRefreshing(true); fetchStats(selectedTerm, true); };

  const sortedByAverage = stats ? [...stats.class_stats].sort((a, b) => b.average_score - a.average_score) : [];
  const maxAvg = sortedByAverage[0]?.average_score || 100;

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]} edges={['top']}>
      {/* Header */}
      <View style={[s.header, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
        <Text style={[s.headerTitle, { color: c.text }]}>School Analysis</Text>
      </View>

      {/* Term selector */}
      <View style={[s.termBar, { borderBottomColor: c.border, backgroundColor: c.surface }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {TERMS.map(term => {
            const active = term === selectedTerm;
            return (
              <TouchableOpacity
                key={term}
                style={[s.termChip, { borderColor: active ? c.primary : c.border, backgroundColor: active ? c.primary : c.card }]}
                onPress={() => setSelectedTerm(term)}
              >
                <Text style={[s.termChipText, { color: active ? '#fff' : c.textMuted }]}>{term}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} />}
      >
        {loading && !stats ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={c.primary} />
            <Text style={[s.loadingText, { color: c.textMuted }]}>Loading {selectedTerm} statistics…</Text>
          </View>
        ) : error ? (
          <View style={s.center}>
            <Text style={{ color: '#ef4444', fontSize: 15, fontWeight: '700', marginBottom: 8 }}>⚠ {error}</Text>
            <TouchableOpacity
              style={[s.retryBtn, { backgroundColor: c.primary }]}
              onPress={() => fetchStats(selectedTerm)}
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !stats || stats.class_stats.length === 0 ? (
          <View style={s.center}>
            <Text style={{ color: c.textMuted, fontSize: 15, textAlign: 'center' }}>
              No data available for {selectedTerm} yet.{'\n'}Ensure marks have been entered.
            </Text>
          </View>
        ) : (
          <>
            {/* KPI Cards */}
            <View style={[s.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
              <SectionTitle title="Overview" c={c} />
              <View style={s.kpiRow}>
                <KpiCard label="Students" value={stats.total_students} suffix="" accent="#0066cc" />
                <KpiCard label="Avg Score" value={stats.school_average} suffix="%" accent="#8b5cf6" />
                <KpiCard label="Pass Rate" value={stats.school_pass_rate} suffix="%" accent="#10b981" />
              </View>
              <View style={[s.kpiRow, { marginTop: 8 }]}>
                {stats.best_class && (
                  <View style={[s.highlightCard, { backgroundColor: 'rgba(16,185,129,0.08)', borderColor: 'rgba(16,185,129,0.3)', flex: 1 }]}>
                    <Text style={{ fontSize: 10, color: '#10b981', fontWeight: '700', textTransform: 'uppercase' }}>Best Class</Text>
                    <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{stats.best_class.class_name}</Text>
                    <Text style={{ color: '#10b981', fontWeight: '700', fontSize: 13 }}>{Math.round(stats.best_class.average_score)}% avg</Text>
                  </View>
                )}
                {stats.worst_class && (
                  <View style={[s.highlightCard, { backgroundColor: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.3)', flex: 1 }]}>
                    <Text style={{ fontSize: 10, color: '#ef4444', fontWeight: '700', textTransform: 'uppercase' }}>Needs Attention</Text>
                    <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>{stats.worst_class.class_name}</Text>
                    <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 13 }}>{Math.round(stats.worst_class.average_score)}% avg</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Class Performance Chart */}
            <View style={[s.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
              <SectionTitle title="Class Rankings — Average Score" c={c} />
              {sortedByAverage.map((cls, idx) => {
                const barColor = scoreColor(cls.average_score);
                return (
                  <BarRow
                    key={cls.class_id}
                    label={cls.class_name}
                    value={cls.average_score}
                    maxValue={maxAvg}
                    color={barColor}
                    highlighted={idx === 0}
                  />
                );
              })}
            </View>

            {/* Pass Rate Chart */}
            <View style={[s.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
              <SectionTitle title="Pass Rate by Class" c={c} />
              {[...stats.class_stats]
                .sort((a, b) => b.pass_rate - a.pass_rate)
                .map(cls => (
                  <BarRow
                    key={cls.class_id}
                    label={cls.class_name}
                    value={cls.pass_rate}
                    maxValue={100}
                    color="#10b981"
                  />
                ))}
            </View>

            {/* Class Detail Table */}
            <View style={[s.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
              <SectionTitle title="Full Class Breakdown" c={c} />
              <View style={[s.tableHeader, { borderBottomColor: c.border }]}>
                <Text style={[s.th, { color: c.textMuted, flex: 2 }]}>Class</Text>
                <Text style={[s.th, { color: c.textMuted }]}>Avg</Text>
                <Text style={[s.th, { color: c.textMuted }]}>Pass</Text>
                <Text style={[s.th, { color: c.textMuted }]}>Dist.</Text>
                <Text style={[s.th, { color: c.textMuted }]}>Students</Text>
              </View>
              {[...stats.class_stats]
                .sort((a, b) => b.average_score - a.average_score)
                .map((cls, idx) => {
                  const rowBg = idx % 2 === 0 ? 'transparent' : (isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)');
                  return (
                    <View key={cls.class_id} style={[s.tableRow, { backgroundColor: rowBg }]}>
                      <Text style={[s.td, { color: c.text, flex: 2, fontWeight: '700' }]} numberOfLines={1}>{cls.class_name}</Text>
                      <Text style={[s.td, { color: scoreColor(cls.average_score), fontWeight: '700' }]}>{Math.round(cls.average_score)}%</Text>
                      <Text style={[s.td, { color: cls.pass_rate >= 50 ? '#10b981' : '#ef4444', fontWeight: '700' }]}>{Math.round(cls.pass_rate)}%</Text>
                      <Text style={[s.td, { color: '#8b5cf6', fontWeight: '700' }]}>{Math.round(cls.distinction_rate)}%</Text>
                      <Text style={[s.td, { color: c.textMuted }]}>{cls.student_count}</Text>
                    </View>
                  );
                })}
            </View>

            {/* Gender Breakdown */}
            {stats.gender && (stats.gender.male > 0 || stats.gender.female > 0) && (
              <View style={[s.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
                <SectionTitle title="Gender Breakdown" c={c} />
                {stats.gender.male > 0 && (
                  <GenderRow
                    label="Male"
                    count={stats.gender.male}
                    avg={stats.gender.male_average}
                    passRate={stats.gender.male_pass_rate}
                    color="#3b82f6"
                  />
                )}
                {stats.gender.female > 0 && (
                  <GenderRow
                    label="Female"
                    count={stats.gender.female}
                    avg={stats.gender.female_average}
                    passRate={stats.gender.female_pass_rate}
                    color="#ec4899"
                  />
                )}
                {stats.gender.unknown > 0 && (
                  <GenderRow
                    label="Unknown"
                    count={stats.gender.unknown}
                    color="#94a3b8"
                  />
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 48, gap: 16 },
  loadingText: { marginTop: 12, fontSize: 14 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 16, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  termBar: { paddingVertical: 10, borderBottomWidth: 1 },
  termChip: {
    paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, borderWidth: 1,
  },
  termChipText: { fontSize: 13, fontWeight: '700' },
  content: { padding: 16, gap: 16, paddingBottom: 48 },
  panel: { borderRadius: 16, borderWidth: 1, padding: 16 },
  kpiRow: { flexDirection: 'row', gap: 10 },
  highlightCard: { padding: 12, borderRadius: 12, borderWidth: 1, gap: 4 },
  // Table
  tableHeader: { flexDirection: 'row', paddingBottom: 8, borderBottomWidth: 1, marginBottom: 4 },
  tableRow: { flexDirection: 'row', paddingVertical: 8, borderRadius: 6, paddingHorizontal: 4 },
  th: { flex: 1, fontSize: 10, fontWeight: '700', textTransform: 'uppercase', textAlign: 'center' },
  td: { flex: 1, fontSize: 12, textAlign: 'center' },
  retryBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
});
