import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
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
};

const DARK = {
  bg: '#0a0a0a',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textMuted: 'rgba(255,255,255,0.5)',
  primary: '#0066cc',
};

export default function StudentDashboardScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { user } = useAuthStore();
  const [schoolName, setSchoolName] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    getSchoolName().then((name) => {
      if (name) setSchoolName(name);
    });
  }, []);

  const fetchUnreadCount = async () => {
    try {
      const res = await api.get('/api/notifications');
      setUnreadCount(res.data?.unreadCount || 0);
    } catch (err) {
      console.error('Error fetching unread count:', err);
    }
  };

  useFocusEffect(
    React.useCallback(() => {
      fetchUnreadCount();
    }, [])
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
              {getGreeting()}
              {name ? ',' : ''}
              {name ? <Text style={{ color: c.primary }}> {name}</Text> : null}
            </Text>
            <Text style={[s.subtitle, { color: c.textMuted }]}>
              Select an option below to view your results.
            </Text>
          </View>
          
          <View style={s.headerWidgets}>
            <TouchableOpacity
              style={[s.bellBtn, { backgroundColor: c.card, borderColor: c.border }]}
              onPress={() => router.push('/(student)/notifications')}
            >
              <AppSymbol name="notifications" size={22} color={c.primary} />
              {unreadCount > 0 && (
                <View style={s.badge}>
                  <Text style={s.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={[s.dateWidget, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[s.dateDay, { color: c.text }]}>{dayStr}</Text>
              <Text style={[s.dateMonth, { color: c.textMuted }]}>{monthDayStr}</Text>
            </View>
          </View>
        </View>

        <View style={s.actionsGrid}>
          <TouchableOpacity 
            style={[s.actionCard, { backgroundColor: c.card, borderColor: c.border }]}
            onPress={() => router.push('/(student)/results')}
          >
            <View style={[s.actionIconWrap, { backgroundColor: 'rgba(0,102,204,0.1)' }]}>
              <AppSymbol name="grade_assessments" size={20} color={c.primary} />
            </View>
            <Text style={[s.actionTitle, { color: c.text }]}>Results</Text>
            <Text style={[s.actionDesc, { color: c.textMuted }]}>View your grades and download reports</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[s.actionCard, { backgroundColor: c.card, borderColor: c.border }]}
            onPress={() => router.push('/(student)/timetable')}
          >
            <View style={[s.actionIconWrap, { backgroundColor: 'rgba(0,102,204,0.1)' }]}>
              <AppSymbol name="calendar" size={20} color={c.primary} />
            </View>
            <Text style={[s.actionTitle, { color: c.text }]}>Timetable</Text>
            <Text style={[s.actionDesc, { color: c.textMuted }]}>Check your class schedule</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[s.actionCard, { backgroundColor: c.card, borderColor: c.border }]}
            onPress={() => router.push('/(student)/notifications')}
          >
            <View style={[s.actionIconWrap, { backgroundColor: 'rgba(0,102,204,0.1)' }]}>
              <AppSymbol name="notifications" size={20} color={c.primary} />
            </View>
            <Text style={[s.actionTitle, { color: c.text }]}>Notifications</Text>
            <Text style={[s.actionDesc, { color: c.textMuted }]}>Check your notifications inbox</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[s.actionCard, { backgroundColor: c.card, borderColor: c.border }]}
            onPress={() => router.push('/(student)/profile')}
          >
            <View style={[s.actionIconWrap, { backgroundColor: 'rgba(0,102,204,0.1)' }]}>
              <AppSymbol name="profile" size={20} color={c.primary} />
            </View>
            <Text style={[s.actionTitle, { color: c.text }]}>Profile</Text>
            <Text style={[s.actionDesc, { color: c.textMuted }]}>View your student details</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 24 },
  schoolBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    marginBottom: 16,
  },
  schoolBadgeText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 32 },
  greetingCol: { flex: 1, paddingRight: 16 },
  greeting: { fontSize: 24, fontWeight: '700', marginBottom: 8, lineHeight: 32 },
  subtitle: { fontSize: 14, lineHeight: 20 },
  headerWidgets: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  bellBtn: { width: 50, height: 50, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', minWidth: 50, position: 'relative' },
  bellIcon: { fontSize: 20 },
  badge: { position: 'absolute', top: -4, right: -4, backgroundColor: '#ef4444', borderRadius: 9, minWidth: 18, height: 18, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  dateWidget: { padding: 12, borderRadius: 12, borderWidth: 1, alignItems: 'center', minWidth: 64, height: 50, justifyContent: 'center' },
  dateDay: { fontSize: 18, fontWeight: '800', lineHeight: 20 },
  dateMonth: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase' },
  actionsGrid: { gap: 12 },
  actionCard: { padding: 16, borderRadius: 16, borderWidth: 1, flexDirection: 'column' },
  actionIconWrap: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  actionIcon: { fontSize: 20 },
  actionTitle: { fontSize: 16, fontWeight: '700', marginBottom: 4 },
  actionDesc: { fontSize: 13, lineHeight: 18 },
});
