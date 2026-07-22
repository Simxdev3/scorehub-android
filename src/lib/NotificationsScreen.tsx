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
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { AppSymbol } from '@/lib/AppSymbol';

interface AppNotification {
  id: number | string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  actor_name?: string;
  relativeTime?: string;
}

function formatTime(dateString: string): string {
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function getNotificationIconName(type: string): string {
  switch (type) {
    case 'REQUEST_CREATED': return 'marks';
    case 'REQUEST_APPROVED': return 'approved';
    case 'REQUEST_REJECTED': return 'rejected';
    case 'ASSIGNMENT_CREATED': return 'book';
    case 'SYSTEM_ALERT': return 'warning';
    case 'TIMETABLE_UPDATED': return 'calendar';
    default: return 'notifications';
  }
}

/**
 * Shared notifications screen used by both staff and student layouts.
 */
export default function NotificationsScreen() {
  const isDark = useColorScheme() === 'dark';
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/api/notifications');
      const data = res.data || {};
      const mapped = (data.notifications || []).map((n: any) => ({
        ...n,
        relativeTime: formatTime(n.created_at),
      }));
      setNotifications(mapped);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      console.error('Error fetching notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchNotifications(true);
  };

  const handleMarkAsRead = async (id: number | string) => {
    try {
      await api.patch('/api/notifications', { notificationId: id });
      setNotifications(prev =>
        prev.map(n => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      console.error('Failed to mark notification as read');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/api/notifications', { all: true });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      Alert.alert('Error', 'Failed to mark all as read');
    }
  };

  const handleClearAll = async () => {
    Alert.alert(
      'Clear Notifications',
      'Are you sure you want to delete all notifications?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete('/api/notifications');
              setNotifications([]);
              setUnreadCount(0);
            } catch {
              Alert.alert('Error', 'Failed to clear notifications');
            }
          },
        },
      ]
    );
  };

  const bg = isDark ? '#0a0a0a' : '#f8fafc';
  const surface = isDark ? '#111111' : '#ffffff';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: bg }]} edges={['top']}>
      <View style={[s.header, { borderBottomColor: border, backgroundColor: surface }]}>
        <View style={s.headerRow}>
          <Text style={[s.headerTitle, { color: text }]}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={[s.unreadBadge, { backgroundColor: primary + '20' }]}>
              <Text style={[s.unreadBadgeText, { color: primary }]}>{unreadCount}</Text>
            </View>
          )}
        </View>
        <View style={s.actionsRow}>
          {unreadCount > 0 && (
            <TouchableOpacity onPress={handleMarkAllRead} style={s.actionButton}>
              <Text style={[s.actionButtonText, { color: primary }]}>Mark all read</Text>
            </TouchableOpacity>
          )}
          {notifications.length > 0 && (
            <TouchableOpacity onPress={handleClearAll} style={s.actionButton}>
              <Text style={[s.actionButtonText, { color: '#ef4444' }]}>Clear all</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={primary} style={{ marginTop: 40 }} />
        ) : notifications.length === 0 ? (
          <View style={s.emptyState}>
            <AppSymbol name="notifications" size={40} color={textMuted} style={{ marginBottom: 12 }} />
            <Text style={[s.emptyText, { color: text }]}>No Notifications</Text>
            <Text style={[s.emptySubtext, { color: textMuted }]}>You're all caught up. Check back later.</Text>
          </View>
        ) : (
          notifications.map(n => (
            <TouchableOpacity
              key={n.id}
              style={[
                s.notificationCard,
                { backgroundColor: surface, borderColor: border },
                !n.is_read && { borderLeftWidth: 4, borderLeftColor: primary },
              ]}
              onPress={() => !n.is_read && handleMarkAsRead(n.id)}
              disabled={n.is_read}
            >
              <View style={s.cardIconContainer}>
                <AppSymbol name={getNotificationIconName(n.type) as any} size={18} color={primary} />
              </View>

              <View style={s.cardContent}>
                <View style={s.cardHeaderRow}>
                  <Text style={[s.cardTitle, { color: text }, !n.is_read && s.boldText]} numberOfLines={1}>
                    {n.title}
                  </Text>
                  <Text style={[s.cardTime, { color: textMuted }]}>{n.relativeTime}</Text>
                </View>
                <Text style={[s.cardMessage, { color: textMuted }]} numberOfLines={3}>
                  {n.message}
                </Text>
                {n.actor_name && (
                  <Text style={[s.cardActor, { color: textMuted }]}>— by {n.actor_name}</Text>
                )}
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: 16, borderBottomWidth: 1, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  unreadBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  unreadBadgeText: { fontSize: 12, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 16 },
  actionButton: { paddingVertical: 4 },
  actionButtonText: { fontSize: 13, fontWeight: '600' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center', gap: 8 },
  emptyText: { fontSize: 16, fontWeight: '700' },
  emptySubtext: { fontSize: 13, textAlign: 'center' },
  notificationCard: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 12,
    alignItems: 'flex-start',
  },
  cardIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,102,204,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: { flex: 1, gap: 4 },
  cardHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '500', flex: 1 },
  boldText: { fontWeight: '700' },
  cardTime: { fontSize: 11 },
  cardMessage: { fontSize: 13, lineHeight: 18 },
  cardActor: { fontSize: 11, fontStyle: 'italic', marginTop: 2 },
});
