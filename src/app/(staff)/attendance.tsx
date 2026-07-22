import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';

interface ClassRow {
  class_id: number;
  class_name: string;
}

type AttendanceStatus = 'present' | 'absent' | 'excused';

interface StudentAttendanceEntry {
  student_id: number;
  name: string;
  class_id: number;
  status: AttendanceStatus | null;
  notes?: string;
  showNotes?: boolean;
}

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; color: string; bg: string }> = {
  present: { label: 'Present', color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
  absent: { label: 'Absent', color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
  excused: { label: 'Excused', color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
};

function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

function buildCalendarDays(year: number, month: number): (string | null)[] {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  }
  return cells;
}

function DatePickerModal({
  visible,
  value,
  onConfirm,
  onClose,
  isDark,
}: {
  visible: boolean;
  value: string;
  onConfirm: (date: string) => void;
  onClose: () => void;
  isDark: boolean;
}) {
  const today = getTodayDate();
  const [viewYear, setViewYear] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : new Date();
    return d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const d = value ? new Date(value + 'T00:00:00') : new Date();
    return d.getMonth();
  });
  const [selected, setSelected] = useState(value || today);

  const bg = isDark ? '#1e293b' : '#ffffff';
  const surface = isDark ? '#0f172a' : '#f8fafc';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';

  const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const cells = buildCalendarDays(viewYear, viewMonth);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalOverlay} onPress={onClose}>
        <Pressable style={[styles.calendarContainer, { backgroundColor: bg, borderColor: border }]}>
          {/* Month / Year nav */}
          <View style={styles.calendarNav}>
            <TouchableOpacity onPress={prevMonth} style={styles.navBtn}>
              <Text style={[styles.navBtnText, { color: primary }]}>‹</Text>
            </TouchableOpacity>
            <Text style={[styles.calendarTitle, { color: text }]}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity onPress={nextMonth} style={styles.navBtn}>
              <Text style={[styles.navBtnText, { color: primary }]}>›</Text>
            </TouchableOpacity>
          </View>

          {/* Day headers */}
          <View style={styles.calendarGrid}>
            {DAYS.map(d => (
              <Text key={d} style={[styles.dayHeader, { color: textMuted }]}>{d}</Text>
            ))}
          </View>

          {/* Date cells */}
          <View style={styles.calendarGrid}>
            {cells.map((cell, i) => {
              if (!cell) return <View key={`empty-${i}`} style={styles.dayCell} />;
              const isSelected = cell === selected;
              const isToday = cell === today;
              const isFuture = cell > today;
              return (
                <TouchableOpacity
                  key={cell}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: primary, borderRadius: 8 },
                    isToday && !isSelected && { borderWidth: 1, borderColor: primary, borderRadius: 8 },
                    isFuture && { opacity: 0.3 },
                  ]}
                  onPress={() => { if (!isFuture) setSelected(cell); }}
                  disabled={isFuture}
                >
                  <Text style={[
                    styles.dayCellText,
                    { color: isSelected ? '#fff' : isToday ? primary : text },
                  ]}>
                    {parseInt(cell.split('-')[2])}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Action row */}
          <View style={[styles.calendarActions, { borderTopColor: border }]}>
            <TouchableOpacity onPress={onClose} style={styles.calendarCancelBtn}>
              <Text style={[styles.calendarCancelText, { color: textMuted }]}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { onConfirm(selected); onClose(); }} style={[styles.calendarConfirmBtn, { backgroundColor: primary }]}>
              <Text style={styles.calendarConfirmText}>Select</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function AttendanceScreen() {
  const isDark = useColorScheme() === 'dark';

  const [classes, setClasses] = useState<ClassRow[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [date, setDate] = useState<string>(getTodayDate());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [students, setStudents] = useState<StudentAttendanceEntry[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function loadInitial() {
      try {
        // Only fetch classes assigned to this teacher
        const clsRes = await api.get('/api/classes?action=classes&assigned_only=true');
        setClasses(clsRes.data || []);
      } catch {
        // Fallback: load all classes if assigned_only isn't supported
        try {
          const clsRes = await api.get('/api/classes?action=classes');
          setClasses(clsRes.data || []);
        } catch (err) {
          console.error(err);
        }
      } finally {
        setLoadingInitial(false);
      }
    }
    loadInitial();
  }, []);

  useEffect(() => {
    if (!selectedClass || !date) return;
    async function fetchAttendance() {
      setLoadingStudents(true);
      try {
        const studentsRes = await api.get(`/api/classes?action=students&class_id=${selectedClass}`);
        const rawStudents = studentsRes.data || [];

        const attendanceRes = await api.get(`/api/attendance?class_id=${selectedClass}&from_date=${date}&to_date=${date}`);
        const records = attendanceRes.data?.data || [];

        const merged = rawStudents.map((s: any) => {
          const match = records.find((r: any) => r.student_id === s.student_id);
          return {
            student_id: s.student_id,
            name: s.name || s.student_code || 'Unknown',
            class_id: parseInt(selectedClass),
            status: match?.status || null,
            notes: match?.notes || '',
            showNotes: false,
          };
        });
        setStudents(merged);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingStudents(false);
      }
    }
    fetchAttendance();
  }, [selectedClass, date]);

  const handleStatusChange = (studentId: number, status: AttendanceStatus) => {
    setStudents(prev => prev.map(s =>
      s.student_id === studentId
        ? { ...s, status, showNotes: status === 'absent' || status === 'excused' ? s.showNotes : false }
        : s
    ));
  };

  const handleNotesChange = (studentId: number, notes: string) => {
    setStudents(prev => prev.map(s => s.student_id === studentId ? { ...s, notes } : s));
  };

  const toggleNotes = (studentId: number) => {
    setStudents(prev => prev.map(s => s.student_id === studentId ? { ...s, showNotes: !s.showNotes } : s));
  };

  const handleSave = async () => {
    if (!selectedClass || !date) return;
    const payload = {
      class_id: selectedClass,
      date,
      records: students.map(s => ({
        student_id: s.student_id,
        status: s.status,
        notes: s.notes || '',
      })),
    };
    setIsSaving(true);
    try {
      await api.post('/api/attendance', payload);
      Alert.alert('Success', 'Attendance saved successfully!');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save attendance');
    } finally {
      setIsSaving(false);
    }
  };

  // Summary counts
  const presentCount = students.filter(s => s.status === 'present').length;
  const absentCount = students.filter(s => s.status === 'absent').length;
  const excusedCount = students.filter(s => s.status === 'excused').length;
  const unmarkedCount = students.filter(s => !s.status).length;

  const bg = isDark ? '#0a0a0a' : '#f8fafc';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const surface = isDark ? '#111111' : '#ffffff';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';
  const inputBg = isDark ? '#0f172a' : '#f8fafc';

  if (loadingInitial) {
    return (
      <SafeAreaView style={[styles.flex, { backgroundColor: bg, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: bg }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: border, backgroundColor: surface }]}>
        <Text style={[styles.headerTitle, { color: text }]}>Attendance</Text>
      </View>

      {/* Controls */}
      <View style={[styles.controls, { backgroundColor: surface, borderBottomColor: border }]}>
        {/* Date picker */}
        <TouchableOpacity
          style={[styles.datePicker, { borderColor: border, backgroundColor: inputBg }]}
          onPress={() => setShowDatePicker(true)}
        >
          <Text style={[styles.datePickerIcon, { color: primary }]}>📅</Text>
          <View style={styles.datePickerText}>
            <Text style={[styles.datePickerLabel, { color: textMuted }]}>DATE</Text>
            <Text style={[styles.datePickerValue, { color: text }]}>{formatDateDisplay(date)}</Text>
          </View>
          <Text style={[styles.datePickerChevron, { color: textMuted }]}>›</Text>
        </TouchableOpacity>

        {/* Class selector */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pillScroll}>
          {classes.length === 0 ? (
            <Text style={{ color: textMuted, paddingVertical: 8, paddingHorizontal: 4 }}>No assigned classes</Text>
          ) : (
            classes.map(c => {
              const isSelected = selectedClass === String(c.class_id);
              return (
                <TouchableOpacity
                  key={c.class_id}
                  style={[styles.pill, {
                    borderColor: isSelected ? primary : border,
                    backgroundColor: isSelected ? primary : inputBg,
                  }]}
                  onPress={() => { setSelectedClass(String(c.class_id)); setStudents([]); }}
                >
                  <Text style={[styles.pillText, { color: isSelected ? '#fff' : text }]}>{c.class_name}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      </View>

      {/* Summary bar */}
      {students.length > 0 && (
        <View style={[styles.summaryBar, { backgroundColor: surface, borderBottomColor: border }]}>
          {([
            { label: 'Present', count: presentCount, color: '#10b981' },
            { label: 'Absent', count: absentCount, color: '#ef4444' },
            { label: 'Excused', count: excusedCount, color: '#f59e0b' },
            { label: 'Unmarked', count: unmarkedCount, color: textMuted },
          ] as const).map(item => (
            <View key={item.label} style={styles.summaryItem}>
              <Text style={[styles.summaryCount, { color: item.color }]}>{item.count}</Text>
              <Text style={[styles.summaryLabel, { color: textMuted }]}>{item.label}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Student list */}
      <ScrollView style={styles.list}>
        {loadingStudents ? (
          <ActivityIndicator size="large" color={primary} style={{ marginTop: 40 }} />
        ) : !selectedClass ? (
          <View style={styles.emptyState}>
            <Text style={{ color: textMuted, textAlign: 'center' }}>Select a class to begin taking attendance.</Text>
          </View>
        ) : students.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={{ color: textMuted, textAlign: 'center' }}>No students found for this class.</Text>
          </View>
        ) : (
          students.map(s => (
            <View key={s.student_id} style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
              {/* Student name + status badge */}
              <View style={styles.cardTop}>
                <Text style={[styles.studentName, { color: text }]}>{s.name}</Text>
                {s.status && (
                  <View style={[styles.statusBadge, { backgroundColor: STATUS_CONFIG[s.status].bg }]}>
                    <Text style={[styles.statusBadgeText, { color: STATUS_CONFIG[s.status].color }]}>
                      {STATUS_CONFIG[s.status].label}
                    </Text>
                  </View>
                )}
              </View>

              {/* Status buttons */}
              <View style={styles.statusRow}>
                {(['present', 'absent', 'excused'] as AttendanceStatus[]).map(status => {
                  const cfg = STATUS_CONFIG[status];
                  const isActive = s.status === status;
                  return (
                    <TouchableOpacity
                      key={status}
                      style={[styles.statusBtn, {
                        borderColor: isActive ? cfg.color : border,
                        backgroundColor: isActive ? cfg.bg : inputBg,
                      }]}
                      onPress={() => handleStatusChange(s.student_id, status)}
                    >
                      <Text style={[styles.statusBtnText, { color: isActive ? cfg.color : textMuted }]}>
                        {cfg.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Notes toggle (only for absent / excused) */}
              {(s.status === 'absent' || s.status === 'excused') && (
                <TouchableOpacity onPress={() => toggleNotes(s.student_id)} style={styles.notesToggle}>
                  <Text style={[styles.notesToggleText, { color: primary }]}>
                    {s.showNotes ? '▲ Hide notes' : '▼ Add notes'}
                  </Text>
                </TouchableOpacity>
              )}
              {s.showNotes && (s.status === 'absent' || s.status === 'excused') && (
                <TextInput
                  style={[styles.notesInput, { color: text, borderColor: border, backgroundColor: inputBg }]}
                  placeholder="Optional reason or notes..."
                  placeholderTextColor={textMuted}
                  value={s.notes || ''}
                  onChangeText={val => handleNotesChange(s.student_id, val)}
                  multiline
                  numberOfLines={2}
                />
              )}
            </View>
          ))
        )}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Save footer */}
      {students.length > 0 && (
        <View style={[styles.footer, { backgroundColor: surface, borderTopColor: border }]}>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: primary, opacity: isSaving ? 0.7 : 1 }]}
            onPress={handleSave}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Save Attendance</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Date picker modal */}
      <DatePickerModal
        visible={showDatePicker}
        value={date}
        onConfirm={(d) => { setDate(d); setStudents([]); }}
        onClose={() => setShowDatePicker(false)}
        isDark={isDark}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: 16, borderBottomWidth: 1 },
  headerTitle: { fontSize: 20, fontWeight: '800' },
  controls: { borderBottomWidth: 1, paddingVertical: 12, paddingHorizontal: 12, gap: 10 },
  datePicker: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, padding: 10, gap: 10 },
  datePickerIcon: { fontSize: 18 },
  datePickerText: { flex: 1 },
  datePickerLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginBottom: 2 },
  datePickerValue: { fontSize: 14, fontWeight: '600' },
  datePickerChevron: { fontSize: 20, fontWeight: '300' },
  pillScroll: { gap: 8, paddingVertical: 2 },
  pill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  pillText: { fontSize: 13, fontWeight: '600' },
  summaryBar: { flexDirection: 'row', borderBottomWidth: 1, paddingVertical: 10 },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryCount: { fontSize: 18, fontWeight: '800' },
  summaryLabel: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', marginTop: 1 },
  list: { flex: 1, paddingHorizontal: 12, paddingTop: 12 },
  emptyState: { flex: 1, alignItems: 'center', marginTop: 60 },
  card: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  studentName: { fontSize: 15, fontWeight: '600', flex: 1 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, marginLeft: 8 },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusBtn: { flex: 1, paddingVertical: 9, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  statusBtnText: { fontSize: 12, fontWeight: '700' },
  notesToggle: { marginTop: 10 },
  notesToggleText: { fontSize: 12, fontWeight: '600' },
  notesInput: { marginTop: 8, borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 13 },
  footer: { padding: 12, borderTopWidth: 1 },
  saveBtn: { padding: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  // Calendar modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  calendarContainer: { width: '100%', borderRadius: 16, borderWidth: 1, padding: 16 },
  calendarNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  navBtn: { padding: 8 },
  navBtnText: { fontSize: 28, lineHeight: 28 },
  calendarTitle: { fontSize: 16, fontWeight: '700' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayHeader: { width: '14.28%', textAlign: 'center', fontSize: 11, fontWeight: '700', paddingVertical: 4 },
  dayCell: { width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center' },
  dayCellText: { fontSize: 13, fontWeight: '600' },
  calendarActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 12, borderTopWidth: 1 },
  calendarCancelBtn: { paddingHorizontal: 16, paddingVertical: 10 },
  calendarCancelText: { fontSize: 14, fontWeight: '600' },
  calendarConfirmBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  calendarConfirmText: { color: '#fff', fontSize: 14, fontWeight: '700' },
});
