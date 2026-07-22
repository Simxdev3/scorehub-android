import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
  Alert,
  RefreshControl,
} from 'react-native';
import { getCachedResults, setCachedResults } from '@/lib/storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getDisplayScores, showsTotalScoreColumn, getDisplayTotal } from '@/lib/scoreCalculator';

const LIGHT = {
  bg: '#f8fafc',
  card: 'rgba(0,0,0,0.03)',
  border: '#e2e8f0',
  text: '#1e293b',
  textMuted: 'rgba(0,0,0,0.5)',
  primary: '#0066cc',
  pillBg: 'rgba(0,0,0,0.05)',
  pillText: 'rgba(0,0,0,0.5)',
  pillActiveBg: '#0066cc',
  pillActiveText: '#ffffff',
};
const DARK = {
  bg: '#0a0a0a',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textMuted: 'rgba(255,255,255,0.5)',
  primary: '#0066cc',
  pillBg: 'transparent',
  pillText: 'rgba(255,255,255,0.5)',
  pillActiveBg: '#0066cc',
  pillActiveText: '#ffffff',
};

const ALL_TERMS = ['Term 1', 'Term 2', 'Term 3'];

export default function StudentResultsScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { user } = useAuthStore();
  const studentId = (user as any)?.student_id;

  const [availableTerms, setAvailableTerms] = useState<string[]>([]);
  const [selectedTerm, setSelectedTerm] = useState<string>('');
  const [assessments, setAssessments] = useState<any[]>([]);
  const [config, setConfig] = useState<any>(null);
  
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    init();
  }, []);

  async function init() {
    setLoading(true);
    setError(null);
    try {
      const [termAccessRes, configRes] = await Promise.all([
        api.get('/api/school-config?key=student_term_access'),
        api.get('/api/school-config'),
      ]);

      const accessData = termAccessRes.data?.value || {};
      const allowed = ALL_TERMS.filter((t) => accessData[t] !== false);
      const terms = allowed.length > 0 ? allowed : ALL_TERMS;
      
      setAvailableTerms(terms);
      setSelectedTerm(terms[0]);
      setConfig(configRes.data);

      let rawAssessments = configRes.data?.assessments;
      if (typeof rawAssessments === 'string') {
        try { rawAssessments = JSON.parse(rawAssessments); } catch {}
      }
      setAssessments(Array.isArray(rawAssessments) ? rawAssessments : []);
      
      if (terms[0]) {
        fetchResults(terms[0]);
      }
    } catch (e: any) {
      setError(e.message || 'Failed to initialize results');
      setLoading(false);
    }
  }

  const fetchResults = useCallback(async (term: string, silent = false) => {
    if (!studentId || !term) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    
    // Load from cache first
    if (!silent) {
      try {
        const cached = await getCachedResults(term);
        if (cached) {
          setReport(cached);
        }
      } catch (cacheErr) {
        console.error('Failed to load cached results:', cacheErr);
      }
    }

    try {
      const res = await api.get(
        `/api/results?action=student-report&student_id=${studentId}&term=${encodeURIComponent(term)}`
      );
      setReport(res.data);
      await setCachedResults(term, res.data);
      setIsOffline(false);
    } catch (e: any) {
      console.error(e);
      // Check if we already have report state loaded from cache
      if (report && report.results && report.results.length > 0) {
        setIsOffline(true);
      } else {
        setError(e.response?.data?.error || e.message || 'Failed to load results');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [studentId, report]);

  const handleRefresh = () => {
    if (selectedTerm) {
      setRefreshing(true);
      fetchResults(selectedTerm, true);
    }
  };

  const handleDownloadPdf = async () => {
    if (!studentId || !selectedTerm) return;
    setDownloading(true);
    try {
      // Fetch token from storage
      const { getToken } = await import('@/lib/storage');
      const realToken = await getToken();

      const url = `${api.defaults.baseURL}/api/results/pdf?student_id=${studentId}&term=${encodeURIComponent(selectedTerm)}`;
      
      const filename = `${report?.student_name?.replace(/\s+/g, '_')}_${selectedTerm.replace(/\s+/g, '_')}.pdf`;
      const destination = new File(Paths.document, filename);
      
      const downloadedFile = await File.downloadFileAsync(url, destination, {
        headers: {
          Authorization: `Bearer ${realToken}`,
          'x-client-secret': process.env.EXPO_PUBLIC_CLIENT_SECRET || 'scorehub_internal_secret_9942',
        },
      });

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(downloadedFile.uri);
      } else {
        Alert.alert('Success', 'PDF downloaded to ' + downloadedFile.uri);
      }
    } catch (e: any) {
      Alert.alert('Error', 'Failed to download PDF: ' + e.message);
    } finally {
      setDownloading(false);
    }
  };

  if (loading && !report && !error) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
        <View style={s.center}>
          <ActivityIndicator color={c.primary} />
        </View>
      </SafeAreaView>
    );
  }

  // Use class_type from report if available, fallback to total_marks check
  const isPrimary = report?.class_type ? report.class_type === 'primary' : report?.total_marks !== undefined && report.total_marks > 0;
  
  const parseGrading = (raw: any) => {
    if (!raw) return [];
    if (typeof raw === 'string') {
      try { return JSON.parse(raw); } catch { return []; }
    }
    return raw;
  };
  
  const gradingRules = config ? parseGrading(isPrimary ? config.grading_primary : config.grading_secondary).sort((a: any, b: any) => b.min - a.min) : [];

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
      {/* Term Selector */}
      <View style={[s.termScrollWrap, { borderBottomColor: c.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.termScroll}>
          {availableTerms.map((term) => {
            const active = term === selectedTerm;
            return (
              <TouchableOpacity
                key={term}
                style={[
                  s.pill,
                  { 
                    backgroundColor: active ? c.pillActiveBg : c.pillBg,
                    borderColor: active ? c.pillActiveBg : c.border,
                  }
                ]}
                onPress={() => {
                  setSelectedTerm(term);
                  fetchResults(term);
                }}
              >
                <Text style={[s.pillText, { color: active ? c.pillActiveText : c.pillText }]}>
                  {term}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {error ? (
        <View style={s.center}>
          <Text style={[s.errorText, { color: c.text }]}>{error}</Text>
          <Pressable style={[s.retryBtn, { backgroundColor: c.primary }]} onPress={() => selectedTerm ? fetchResults(selectedTerm) : init()}>
            <Text style={s.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : loading && !report ? (
        <View style={s.center}>
           <ActivityIndicator color={c.primary} />
        </View>
      ) : !report || !report.results || report.results.length === 0 ? (
        <View style={s.center}>
          <Text style={[s.emptyText, { color: c.textMuted }]}>
            No results available for {selectedTerm}.
          </Text>
        </View>
      ) : (
        <FlatList
          data={report.results}
          keyExtractor={(item) => item.subject_name}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.primary} />
          }
          ListHeaderComponent={
            <View style={[s.summaryCard, { backgroundColor: c.card, borderColor: c.border }]}>
              <View style={s.summaryHeader}>
                  <View style={s.summaryTitles}>
                    <Text style={[s.studentName, { color: c.text }]}>{report.student_name}</Text>
                    <Text style={[s.className, { color: c.textMuted }]}>{report.class_name} • {selectedTerm}</Text>
                    {isOffline && (
                      <Text style={{ fontSize: 11, color: '#ef4444', fontWeight: '700', marginTop: 4 }}>
                        ⚠️ Viewing Offline/Cached Results
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity style={[s.pdfBtn, { backgroundColor: isOffline ? '#94a3b8' : c.primary }]} onPress={handleDownloadPdf} disabled={downloading || isOffline}>
                    {downloading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.pdfBtnText}>PDF</Text>}
                  </TouchableOpacity>
              </View>
              
              <View style={[s.divider, { backgroundColor: c.border }]} />
              
              <View style={s.summaryStats}>
                <View style={s.statBox}>
                  <Text style={[s.statLabel, { color: c.textMuted }]}>POSITION</Text>
                  <Text style={[s.statValue, { color: c.text }]}>{report.rank_position} / {report.total_students}</Text>
                </View>
                <View style={s.statBox}>
                  <Text style={[s.statLabel, { color: c.textMuted }]}>
                    {isPrimary ? 'TOTAL MARKS' : 'TOTAL POINTS'}
                  </Text>
                  <Text style={[s.statValue, { color: c.text }]}>
                    {isPrimary ? Number(report.total_marks).toFixed(2) : report.total_points}
                  </Text>
                </View>
              </View>
            </View>
          }
          ListFooterComponent={
            gradingRules.length > 0 ? (
              <View style={[s.gradingCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[s.gradingTitle, { color: c.text }]}>Grading Scale Reference</Text>
                <View style={s.gradingTable}>
                  <View style={[s.gradingRow, s.gradingHeader, { borderBottomColor: c.border }]}>
                    <Text style={[s.gradingCell, { color: c.textMuted, flex: 2 }]}>Score Range</Text>
                    {!isPrimary && <Text style={[s.gradingCell, { color: c.textMuted, flex: 1 }]}>Points</Text>}
                    <Text style={[s.gradingCell, { color: c.textMuted, flex: 3 }]}>Grade</Text>
                  </View>
                  {gradingRules.map((rule: any, i: number) => {
                    const max = i === 0 ? 100 : gradingRules[i - 1].min - 1;
                    return (
                      <View key={i} style={[s.gradingRow, { borderBottomColor: i === gradingRules.length - 1 ? 'transparent' : c.border }]}>
                        <Text style={[s.gradingCell, { color: c.text, flex: 2 }]}>{rule.min} - {max}</Text>
                        {!isPrimary && <Text style={[s.gradingCell, { color: c.text, flex: 1 }]}>{rule.points}</Text>}
                        <Text style={[s.gradingCell, { color: c.text, flex: 3 }]}>{rule.comment}</Text>
                      </View>
                    )
                  })}
                </View>
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const displayScores = getDisplayScores(item.scores || {}, config?.secondary_calc_method || 'method1', assessments);
            const showTotal = showsTotalScoreColumn(config?.secondary_calc_method || 'method1');
            
            return (
              <View style={[s.resultCard, { backgroundColor: c.card, borderColor: c.border }]}>
                <Text style={[s.subjectName, { color: c.text }]}>{item.subject_name}</Text>
                
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.scoresScroll}>
                  {assessments.map((a) => {
                    const val = displayScores[a.key];
                    let displayVal = val === null || val === undefined ? '—' : val;
                    if (typeof displayVal === 'number') {
                      displayVal = Number.isInteger(displayVal) ? Math.round(displayVal) : Number(displayVal).toFixed(2);
                    }
                    return (
                      <View key={a.key} style={[s.scoreItem, { borderColor: c.border }]}>
                        <Text style={[s.scoreLabel, { color: c.textMuted }]}>{a.label}</Text>
                        <Text style={[s.scoreValue, { color: c.text }]}>{String(displayVal)}</Text>
                      </View>
                    );
                  })}
                  
                  {showTotal && (
                    <View style={[s.scoreItem, { borderColor: c.border, backgroundColor: 'rgba(0,102,204,0.05)' }]}>
                      <Text style={[s.scoreLabel, { color: c.primary }]}>TOTAL SCORE</Text>
                      <Text style={[s.scoreValue, { color: c.primary }]}>
                        {Math.round(getDisplayTotal(item.scores || {}, config?.secondary_calc_method || 'method1', assessments))}%
                      </Text>
                    </View>
                  )}
                  
                  {!isPrimary && item.points !== undefined && (
                    <View style={[s.scoreItem, { borderColor: c.border, backgroundColor: 'rgba(0,102,204,0.05)' }]}>
                      <Text style={[s.scoreLabel, { color: c.primary }]}>GRADE</Text>
                      <Text style={[s.scoreValue, { color: c.primary }]}>{item.points}</Text>
                    </View>
                  )}
                </ScrollView>
                
                <View style={[s.resultFooter, { borderTopColor: c.border }]}>
                  <View style={s.footerLeft}>
                    <Text style={[s.footerLabel, { color: c.textMuted }]}>FINAL SCORE</Text>
                    <Text style={[s.footerValue, { color: c.primary }]}>{item.subject_score !== null && item.subject_score !== undefined ? (Number.isInteger(Number(item.subject_score)) ? Math.round(Number(item.subject_score)) : Number(item.subject_score).toFixed(2)) : '—'}</Text>
                  </View>
                  {item.comments && (
                    <View style={s.footerRight}>
                      <Text style={[s.commentText, { color: c.text }]}>{item.comments}</Text>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  termScrollWrap: { borderBottomWidth: 1 },
  termScroll: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  pillText: { fontSize: 14, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 40 },
  summaryCard: { borderRadius: 12, borderWidth: 1, padding: 16, marginBottom: 16 },
  summaryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  summaryTitles: { flex: 1 },
  pdfBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginLeft: 12, justifyContent: 'center', alignItems: 'center', minWidth: 60 },
  pdfBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  studentName: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  className: { fontSize: 14, fontWeight: '500' },
  divider: { height: 1, marginVertical: 16 },
  summaryStats: { flexDirection: 'row', justifyContent: 'space-between' },
  statBox: { flex: 1 },
  statLabel: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  statValue: { fontSize: 18, fontWeight: '700' },
  resultCard: { borderRadius: 12, borderWidth: 1, padding: 16, marginBottom: 12 },
  subjectName: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  scoresScroll: { marginHorizontal: -16, paddingHorizontal: 16, marginBottom: 16 },
  scoreItem: { borderWidth: 1, borderRadius: 8, padding: 10, marginRight: 8, minWidth: 64, alignItems: 'center' },
  scoreLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 },
  scoreValue: { fontSize: 14, fontWeight: '600' },
  resultFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTopWidth: 1 },
  footerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  footerLabel: { fontSize: 11, fontWeight: '700' },
  footerValue: { fontSize: 16, fontWeight: '700' },
  footerRight: { backgroundColor: 'rgba(0,102,204,0.1)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  commentText: { fontSize: 12, fontWeight: '600', color: '#0066cc' },
  emptyText: { fontSize: 16 },
  errorText: { fontSize: 16, marginBottom: 16 },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryText: { color: '#ffffff', fontWeight: '600' },
  gradingCard: { borderRadius: 12, borderWidth: 1, padding: 16, marginTop: 8 },
  gradingTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  gradingTable: { borderRadius: 8, overflow: 'hidden' },
  gradingRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1 },
  gradingHeader: { borderBottomWidth: 2 },
  gradingCell: { fontSize: 13, fontWeight: '500' },
});
