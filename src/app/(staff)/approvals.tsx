import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  useColorScheme,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { router } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { AppSymbol } from '@/lib/AppSymbol';

interface RequestDetails {
  class_name?: string;
  subject_name?: string;
  email?: string;
  phone?: string;
  role?: string;
}

interface RequestItem {
  request_id: number;
  staff_id: number;
  staff_name?: string;
  request_type: string;
  details: RequestDetails;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export default function ApprovalsScreen() {
  const isDark = useColorScheme() === 'dark';
  
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const { user } = useAuthStore();

  const fetchRequests = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/api/requests?all=true');
      setRequests(res.data || []);
    } catch (err: any) {
      console.error('Error fetching requests:', err);
      Alert.alert('Error', 'Failed to fetch requests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Check permissions
    if (user && !user.is_admin && !user.is_super_admin) {
      Alert.alert('Unauthorized', 'You do not have permission to view approvals.');
      router.back();
      return;
    }
    Promise.resolve().then(() => {
      fetchRequests();
    });
  }, [user, fetchRequests]);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchRequests(true);
  };

  const handleAction = async (requestId: number, newStatus: 'approved' | 'rejected') => {
    setProcessingId(requestId);
    try {
      await api.put(`/api/requests/${requestId}`, { status: newStatus });
      Alert.alert('Success', `Request has been ${newStatus}.`);
      // Update locally rather than full reload
      setRequests(prev =>
        prev.map(r => (r.request_id === requestId ? { ...r, status: newStatus } : r))
      );
    } catch (err: any) {
      console.error('Failed to update request:', err);
      Alert.alert('Error', err.response?.data?.error || 'Failed to update request status.');
    } finally {
      setProcessingId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    let result = requests;

    // Filter by status
    if (selectedStatus !== 'all') {
      result = result.filter(r => r.status === selectedStatus);
    }

    // Filter by search term
    if (searchTerm.trim()) {
      const q = searchTerm.trim().toLowerCase();
      result = result.filter(r =>
        (r.staff_name || '').toLowerCase().includes(q) ||
        `staff id: ${r.staff_id}`.includes(q) ||
        (r.details?.class_name || '').toLowerCase().includes(q) ||
        (r.details?.subject_name || '').toLowerCase().includes(q) ||
        (r.details?.email || '').toLowerCase().includes(q) ||
        (r.details?.role || '').toLowerCase().includes(q)
      );
    }

    // Sort by created_at descending
    return [...result].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [requests, selectedStatus, searchTerm]);

  const bg = isDark ? '#000000' : '#f8fafc';
  const surface = isDark ? '#111111' : '#ffffff';
  const text = isDark ? '#ffffff' : '#0f172a';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0';
  const primary = '#0066cc';

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'approved': return '#10b981';
      case 'pending': return '#f59e0b';
      case 'rejected': return '#ef4444';
      default: return textMuted;
    }
  };

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: bg }]} edges={['top']}>
      {/* Header with Back Button */}
      <View style={[s.header, { borderBottomColor: border, backgroundColor: surface }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <AppSymbol name="back" size={16} color={primary} />
            <Text style={[s.backBtnText, { color: primary }]}>Back</Text>
          </View>
        </TouchableOpacity>
        <Text style={[s.headerTitle, { color: text, marginLeft: 8 }]}>Approvals</Text>
      </View>

      {/* Search Input */}
      <View style={[s.searchContainer, { backgroundColor: surface, borderBottomColor: border }]}>
        <TextInput
          style={[s.searchInput, { color: text, borderColor: border, backgroundColor: isDark ? '#0f172a' : '#f1f5f9' }]}
          placeholder="Search by staff name, class, subject..."
          placeholderTextColor={textMuted}
          value={searchTerm}
          onChangeText={setSearchTerm}
        />
      </View>

      {/* Filter Chips */}
      <View style={[s.filterRow, { backgroundColor: surface, borderBottomColor: border }]}>
        {(['all', 'pending', 'approved', 'rejected'] as const).map(status => {
          const active = selectedStatus === status;
          return (
            <TouchableOpacity
              key={status}
              style={[
                s.chip,
                { borderColor: border },
                active && { backgroundColor: status === 'all' ? primary : getStatusColor(status), borderColor: 'transparent' }
              ]}
              onPress={() => setSelectedStatus(status)}
            >
              <Text style={[s.chipText, { color: active ? '#fff' : text }]}>
                {status.toUpperCase()}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Main List */}
      <ScrollView
        contentContainerStyle={s.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={primary} />
        }
      >
        {loading ? (
          <ActivityIndicator size="large" color={primary} style={{ marginTop: 40 }} />
        ) : filteredRequests.length === 0 ? (
          <View style={s.emptyState}>
            <AppSymbol name="requests" size={40} color={textMuted} style={{ marginBottom: 12 }} />
            <Text style={[s.emptyText, { color: text }]}>No Requests Found</Text>
            <Text style={[s.emptySubtext, { color: textMuted }]}>
              There are no requests matching the current filters.
            </Text>
          </View>
        ) : (
          filteredRequests.map(r => {
            const isReg = r.request_type === 'staff_registration';
            const isSub = r.request_type === 'subject' || r.request_type === 'class_assignment';
            const statusColor = getStatusColor(r.status);
            const isItemProcessing = processingId === r.request_id;

            return (
              <View key={r.request_id} style={[s.card, { backgroundColor: surface, borderColor: border }]}>
                {/* Header Row */}
                <View style={s.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[s.staffName, { color: text }]}>
                      {r.staff_name || `Staff ID: ${r.staff_id}`}
                    </Text>
                    <Text style={[s.cardDate, { color: textMuted }]}>
                      {new Date(r.created_at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </Text>
                  </View>

                  <View style={[
                    s.typeBadge,
                    { backgroundColor: isReg ? 'rgba(99,102,241,0.1)' : 'rgba(16,185,129,0.1)' }
                  ]}>
                    <Text style={[
                      s.typeBadgeText,
                      { color: isReg ? '#818cf8' : '#34d399' }
                    ]}>
                      {isReg ? 'Registration' : isSub ? 'Subject' : 'Class Teacher'}
                    </Text>
                  </View>
                </View>

                {/* Details Section */}
                <View style={[s.detailsWrap, { backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)' }]}>
                  {isReg ? (
                    <>
                      <Text style={[s.detailText, { color: text }]}>
                        Role: <Text style={s.bold}>{r.details?.role || 'N/A'}</Text>
                      </Text>
                      <Text style={[s.detailText, { color: textMuted, fontSize: 12, marginTop: 2 }]}>
                        {r.details?.email || r.details?.phone || 'No contact provided'}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text style={[s.detailText, { color: text }]}>
                        Class: <Text style={s.bold}>{r.details?.class_name || 'N/A'}</Text>
                      </Text>
                      {isSub && (
                        <Text style={[s.detailText, { color: text, marginTop: 4 }]}>
                          Subject: <Text style={s.bold}>{r.details?.subject_name || 'N/A'}</Text>
                        </Text>
                      )}
                    </>
                  )}
                </View>

                {/* Footer and Actions */}
                <View style={s.cardFooter}>
                  <View style={s.statusRow}>
                    <View style={[s.statusDot, { backgroundColor: statusColor }]} />
                    <Text style={[s.statusText, { color: statusColor }]}>
                      {r.status.toUpperCase()}
                    </Text>
                  </View>

                  {r.status === 'pending' && (
                    <View style={s.actionsRow}>
                      {isItemProcessing ? (
                        <ActivityIndicator size="small" color={primary} style={{ marginRight: 24 }} />
                      ) : (
                        <>
                          <TouchableOpacity
                            onPress={() => handleAction(r.request_id, 'rejected')}
                            style={[s.actionBtnReject, { borderColor: '#ef4444' }]}
                          >
                            <Text style={s.actionBtnRejectText}>Reject</Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            onPress={() => handleAction(r.request_id, 'approved')}
                            style={[s.actionBtnApprove, { backgroundColor: '#10b981' }]}
                          >
                            <Text style={s.actionBtnApproveText}>Approve</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    marginRight: 12,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  backBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 6,
    borderBottomWidth: 1,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 13,
    textAlign: 'center',
  },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  staffName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 2,
  },
  cardDate: {
    fontSize: 11,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  detailsWrap: {
    padding: 12,
    borderRadius: 8,
  },
  detailText: {
    fontSize: 13,
  },
  bold: {
    fontWeight: '600',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtnReject: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnRejectText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '700',
  },
  actionBtnApprove: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnApproveText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
});
