import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '@/store/authStore';
import { getSchoolName } from '@/lib/storage';
import { router, useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { AppSymbol } from '@/lib/AppSymbol';

const LIGHT = {
  bg: '#f8fafc',
  card: 'rgba(0,0,0,0.03)',
  border: '#e2e8f0',
  text: '#1e293b',
  textMuted: 'rgba(0,0,0,0.5)',
  primary: '#0066cc',
  statBg: '#ffffff',
};

const DARK = {
  bg: '#0a0a0a',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textMuted: 'rgba(255,255,255,0.5)',
  primary: '#0066cc',
  statBg: 'rgba(255,255,255,0.06)',
};

interface DashStats {
  unread_notifications: number;
  pending_requests: number;
  today_attendance_pct: number | null;
  assigned_subjects: number;
}

export default function StaffDashboardScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { user } = useAuthStore();
  const [schoolName, setSchoolName] = useState('');
  const [stats, setStats] = useState<DashStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    getSchoolName().then((name) => {
      if (name) setSchoolName(name);
    });
  }, []);

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const [notifRes, reqRes, subRes] = await Promise.all([
        api.get('/api/notifications'),
        api.get('/api/requests?all=true').catch(() => ({ data: [] })),
        user?.staff_id
          ? api.get(`/api/subjects?staff_id=${user.staff_id}`).catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] }),
      ]);

      const pending = (reqRes.data || []).filter((r: any) => r.status === 'pending').length;

      setStats({
        unread_notifications: notifRes.data?.unreadCount || 0,
        pending_requests: pending,
        today_attendance_pct: null, // Could be fetched separately if an endpoint exists
        assigned_subjects: (subRes.data || []).length,
      });
    } catch {
      // Stats are non-critical — fail silently
    } finally {
      setStatsLoading(false);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchStats();
    }, [user])
  );

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const name = user?.name || '';
  const date = new Date();
  const dayStr = date.getDate().toString();
  const monthDayStr = date.toLocaleDateString('en-US', { month: 'short', weekday: 'short' });
  const isAdmin = user?.is_admin || user?.is_super_admin;

  const ACTIONS = [
    {
      route: '/(staff)/marks',
      icon: 'marks',
      color: 'rgba(0,102,204,0.1)',
      iconColor: '#0066cc',
      title: 'Enter Marks',
      desc: 'Input and manage student grades',
    },
    {
      route: '/(staff)/attendance',
      icon: 'attendance',
      color: 'rgba(16,185,129,0.1)',
      iconColor: '#10b981',
      title: 'Attendance',
      desc: 'Record daily class attendance',
    },
    {
      route: '/(staff)/requests',
      icon: 'requests',
      color: 'rgba(245,158,11,0.1)',
      iconColor: '#f59e0b',
      title: 'Requests',
      desc: 'Manage class and subject assignments',
    },
    {
      route: '/(staff)/observations',
      icon: 'observations',
      color: 'rgba(139,92,246,0.1)',
      iconColor: '#a855f7',
      title: 'Observations',
      desc: 'Record lesson observation reports',
    },
    ...(isAdmin ? [
      {
        route: '/(staff)/approvals',
        icon: 'approved',
        color: 'rgba(239,68,68,0.1)',
        iconColor: '#ef4444',
        title: 'Approvals',
        desc: 'Review and action pending staff requests',
        badge: stats?.pending_requests && stats.pending_requests > 0 ? stats.pending_requests : null,
      },
      {
        route: '/(staff)/students',
        icon: 'profile',
        color: 'rgba(16,185,129,0.1)',
        iconColor: '#10b981',
        title: 'Students',
        desc: 'View, edit and manage student records',
      },
      {
        route: '/(staff)/analysis',
        icon: 'marks',
        color: 'rgba(139,92,246,0.1)',
        iconColor: '#8b5cf6',
        title: 'Analysis',
        desc: 'School-wide performance statistics',
      },
    ] : []),
    {
      route: '/(staff)/notifications',
      icon: 'notifications',
      color: 'rgba(0,102,204,0.1)',
      iconColor: '#0066cc',
      title: 'Notifications',
      desc: 'View your notifications and messages',
      badge: stats?.unread_notifications && stats.unread_notifications > 0 ? stats.unread_notifications : null,
    },
  ] as const;

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
      <ScrollView contentContainerStyle={s.content}>

        {schoolName ? (
          <View style={[s.schoolBadge, { backgroundColor: c.card, borderColor: c.border }]}>
            <Text style={[s.schoolBadgeText, { color: c.textMuted }]}>{schoolName}</Text>
          </View>
        ) : null}

        <View style={s.headerRow}>
          <View style={s.greetingCol}>
            <Text style={[s.greeting, { color: c.text }]}>
              {getGreeting()}{name ? ',' : ''}
              {name ? <Text style={{ color: c.primary }}> {name}</Text> : null}
            </Text>
            <Text style={[s.subtitle, { color: c.textMuted }]}>
              Welcome back! Here's your workspace.
            </Text>
          </View>

          <View style={s.headerWidgets}>
            <TouchableOpacity
              style={[s.bellBtn, { backgroundColor: c.card, borderColor: c.border }]}
              onPress={() => router.push('/(staff)/notifications')}
            >
              <AppSymbol name="notifications" size={22} color={c.primary} />
              {(stats?.unread_notifications ?? 0) > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>
                    {(stats!.unread_notifications) > 9 ? '9+' : stats!.unread_notifications}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={[s.dateWidget, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[s.dateDay, { color: c.text }]}>{dayStr}</Text>
              <Text style={[s.dateMonth, { color: c.textMuted }]}>{monthDayStr}</Text>
            </View>
          </View>
        </View>

        {/* Stats strip */}
        <View style={[s.statsStrip, { borderColor: c.border }]}>
          {statsLoading ? (
            <ActivityIndicator size="small" color={c.primary} style={{ flex: 1 }} />
          ) : (
            <>
              <View style={[s.statItem, { borderRightColor: c.border }]}>
                <Text style={[s.statValue, { color: c.primary }]}>{stats?.assigned_subjects ?? '—'}</Text>
                <Text style={[s.statLabel, { color: c.textMuted }]}>Subjects</Text>
              </View>
              <View style={[s.statItem, { borderRightColor: c.border }]}>
                <Text style={[s.statValue, { color: stats?.unread_notifications ? '#f59e0b' : c.text }]}>
                  {stats?.unread_notifications ?? '—'}
                </Text>
                <Text style={[s.statLabel, { color: c.textMuted }]}>Unread</Text>
              </View>
              {isAdmin && (
                <View style={s.statItem}>
                  <Text style={[s.statValue, { color: (stats?.pending_requests ?? 0) > 0 ? '#ef4444' : c.text }]}>
                    {stats?.pending_requests ?? '—'}
                  </Text>
                  <Text style={[s.statLabel, { color: c.textMuted }]}>Pending</Text>
                </View>
              )}
            </>
          )}
        </View>

        {/* Action grid */}
        <View style={s.actionsGrid}>
          {ACTIONS.map((action) => (
            <TouchableOpacity
              key={action.route}
              style={[s.actionCard, { backgroundColor: c.card, borderColor: c.border }]}
              onPress={() => router.push(action.route as any)}
            >
              <View style={s.actionCardTop}>
                <View style={[s.actionIconWrap, { backgroundColor: action.color }]}>
                  <AppSymbol name={action.icon as any} size={20} color={action.iconColor} />
                </View>
                {(action as any).badge && (
                  <View style={[s.actionBadge, { backgroundColor: '#ef4444' }]}>
                    <Text style={s.actionBadgeText}>
                      {(action as any).badge > 9 ? '9+' : (action as any).badge}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[s.actionTitle, { color: c.text }]}>{action.title}</Text>
              <Text style={[s.actionDesc, { color: c.textMuted }]}>{action.desc}</Text>
            </TouchableOpacity>
          ))}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 24, paddingBottom: 40 },
  schoolBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 16,
  },
  schoolBadgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 },
  greetingCol: { flex: 1, paddingRight: 16 },
  greeting: { fontSize: 24, fontWeight: '700', marginBottom: 6, lineHeight: 32 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  headerWidgets: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  bellBtn: {
    width: 50, height: 50, borderRadius: 12, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center', position: 'relative',
  },
  badge: {
    position: 'absolute', top: -4, right: -4, backgroundColor: '#ef4444',
    borderRadius: 9, minWidth: 18, height: 18,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
  },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  dateWidget: { padding: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', minWidth: 64 },
  dateDay: { fontSize: 22, fontWeight: '800', marginBottom: 2 },
  dateMonth: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  // Stats strip
  statsStrip: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 24,
    overflow: 'hidden',
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRightWidth: 1,
  },
  statValue: { fontSize: 22, fontWeight: '800', lineHeight: 26 },
  statLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', marginTop: 2 },
  // Actions
  actionsGrid: { gap: 12 },
  actionCard: { padding: 16, borderRadius: 16, borderWidth: 1 },
  actionCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 },
  actionIconWrap: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  actionBadge: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10,
    alignSelf: 'flex-start',
  },
  actionBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  actionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  actionDesc: { fontSize: 13, lineHeight: 18 },
});
