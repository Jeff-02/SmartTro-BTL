import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import {
  ViewingAppointment,
  formatDateVN,
  getAppointmentStatusMeta,
} from '../../lib/appointments';

interface LandlordAppointmentItem extends ViewingAppointment {
  room_name: string;
  room_status: string;
}

type AppointmentFilter = 'pending' | 'confirmed' | 'all';

const QUICK_REJECT_REASONS = [
  'Phòng vừa có người đặt cọc',
  'Khung giờ này mình bận, bạn chọn giờ khác nhé',
  'Vui lòng gọi trực tiếp SĐT để hẹn lại giờ',
];

function getTodayVN(): string {
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = vnNow.getUTCFullYear();
  const m = String(vnNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnNow.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function LandlordAppointmentsScreen() {
  const insets = useSafeAreaInsets();

  const [appointments, setAppointments] = useState<LandlordAppointmentItem[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<AppointmentFilter>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] =
    useState<LandlordAppointmentItem | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const todayVN = getTodayVN();

  const fetchAppointments = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('viewing_appointments')
        .select('*, rooms(room_name, status)')
        .eq('landlord_id', user.id)
        .order('scheduled_date', { ascending: true })
        .order('scheduled_time', { ascending: true });

      if (error) throw error;

      setAppointments(
        ((data as any[]) || []).map((row) => ({
          ...row,
          room_name: row.rooms?.room_name || 'Phòng trọ',
          room_status: row.rooms?.status || 'empty',
        })),
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không tải được lịch hẹn xem phòng';
      Alert.alert('Lỗi', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchAppointments();
    }, [fetchAppointments]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchAppointments();
  };

  const pendingCount = useMemo(
    () => appointments.filter((a) => a.status === 'pending').length,
    [appointments],
  );
  const confirmedCount = useMemo(
    () => appointments.filter((a) => a.status === 'confirmed').length,
    [appointments],
  );

  const filteredAppointments = useMemo(() => {
    if (filter === 'all') return appointments;
    return appointments.filter((a) => a.status === filter);
  }, [appointments, filter]);

  const conflictSlotKeys = useMemo(() => {
    const counts: Record<string, number> = {};
    appointments.forEach((a) => {
      if (a.status !== 'pending' && a.status !== 'confirmed') return;
      const key = `${a.room_id}_${a.scheduled_date}_${a.scheduled_time}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return new Set(Object.keys(counts).filter((key) => counts[key] > 1));
  }, [appointments]);

  const handleCallStudent = (phone: string) => {
    const clean = phone.replace(/\s+/g, '');
    if (!clean) return;
    Linking.openURL(`tel:${clean}`).catch(() => {
      Alert.alert('Số điện thoại sinh viên', clean);
    });
  };

  const executeConfirm = async (item: LandlordAppointmentItem) => {
    setProcessingId(item.id);
    try {
      const { data: latestRoom, error: roomError } = await supabase
        .from('rooms')
        .select('status')
        .eq('id', item.room_id)
        .single();
      if (roomError) throw roomError;

      if (latestRoom?.status !== 'empty') {
        await fetchAppointments();
        Alert.alert(
          'Không thể xác nhận',
          'Phòng này vừa được cho thuê nên không thể xác nhận lịch hẹn.',
        );
        return;
      }

      const { error } = await supabase
        .from('viewing_appointments')
        .update({ status: 'confirmed' })
        .eq('id', item.id)
        .eq('status', 'pending');
      if (error) throw error;

      try {
        await supabase.from('notifications').insert({
          user_id: item.tenant_id,
          title: 'Lịch hẹn xem phòng đã được xác nhận',
          content: `Chủ trọ đã xác nhận lịch xem ${item.room_name} lúc ${item.scheduled_time} ngày ${formatDateVN(
            item.scheduled_date,
          )}.`,
          is_read: false,
        });
      } catch {
        // Không chặn xác nhận nếu gửi thông báo lỗi tạm thời
      }

      await fetchAppointments();
      Alert.alert('Đã xác nhận', 'Lịch hẹn đã được chuyển sang Đã xác nhận.');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể xác nhận lịch hẹn';
      Alert.alert('Lỗi', msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirm = (item: LandlordAppointmentItem) => {
    if (item.status !== 'pending' || item.room_status !== 'empty') {
      Alert.alert(
        'Không thể xác nhận',
        'Phòng này đã được cho thuê hoặc lịch hẹn không còn ở trạng thái chờ duyệt.',
      );
      return;
    }

    const hasConfirmedSameSlot = appointments.some(
      (a) =>
        a.id !== item.id &&
        a.status === 'confirmed' &&
        a.room_id === item.room_id &&
        a.scheduled_date === item.scheduled_date &&
        a.scheduled_time === item.scheduled_time,
    );

    if (hasConfirmedSameSlot) {
      Alert.alert(
        'Trùng khung giờ đã xác nhận',
        `${item.room_name} đã có một lịch hẹn được xác nhận vào ${item.scheduled_time} ngày ${formatDateVN(
          item.scheduled_date,
        )}. Bạn vẫn muốn xác nhận thêm lịch này?`,
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Vẫn xác nhận', onPress: () => executeConfirm(item) },
        ],
      );
      return;
    }

    executeConfirm(item);
  };

  const handleConfirmReject = async () => {
    Keyboard.dismiss();
    if (!rejectTarget) return;
    const item = rejectTarget;
    const cleanNote = rejectNote.trim();

    setProcessingId(item.id);
    try {
      const { error } = await supabase
        .from('viewing_appointments')
        .update({
          status: 'rejected',
          landlord_note: cleanNote || null,
        })
        .eq('id', item.id);
      if (error) throw error;

      try {
        await supabase.from('notifications').insert({
          user_id: item.tenant_id,
          title: 'Lịch hẹn xem phòng chưa được chấp nhận',
          content: `Yêu cầu xem ${item.room_name} lúc ${item.scheduled_time} ngày ${formatDateVN(
            item.scheduled_date,
          )} đã bị từ chối.${cleanNote ? ` Lý do: ${cleanNote}` : ''}`,
          is_read: false,
        });
      } catch {
        // Không chặn thao tác nếu thông báo lỗi tạm thời
      }

      setRejectTarget(null);
      setRejectNote('');
      await fetchAppointments();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể từ chối lịch hẹn';
      Alert.alert('Lỗi', msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleAssignRoom = (item: LandlordAppointmentItem) => {
    Alert.alert(
      'Chốt cho thuê phòng',
      `Xác nhận gán ${item.tenant_name} vào ${item.room_name}? Phòng sẽ chuyển sang trạng thái Đang thuê.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Chốt cho thuê',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const { error } = await supabase.rpc('assign_tenant_to_room', {
                p_appointment_id: item.id,
              });
              if (error) throw error;

              await fetchAppointments();
              Alert.alert(
                'Thành công',
                `${item.tenant_name} đã được gán vào ${item.room_name}.`,
              );
            } catch (err: unknown) {
              const errObj = err as {
                message?: string;
                details?: string;
                code?: string;
              };
              const msg =
                errObj?.message ||
                (err instanceof Error ? err.message : null) ||
                'Không thể gán sinh viên vào phòng';
              const extra = [errObj?.code, errObj?.details]
                .filter(Boolean)
                .join(' - ');
              Alert.alert(
                'Không thể chốt phòng',
                extra ? `${msg} (${extra})` : msg,
              );
            } finally {
              setProcessingId(null);
            }
          },
        },
      ],
    );
  };

  const filterTabs: { key: AppointmentFilter; label: string }[] = [
    { key: 'pending', label: `Chờ duyệt (${pendingCount})` },
    { key: 'confirmed', label: `Đã hẹn (${confirmedCount})` },
    { key: 'all', label: `Tất cả (${appointments.length})` },
  ];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.filterRow}>
        {filterTabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, active && styles.filterTabActive]}
              onPress={() => setFilter(tab.key)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  active && styles.filterTabTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filteredAppointments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 24 + insets.bottom },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1E3A8A']}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-outline" size={44} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có lịch hẹn nào</Text>
            <Text style={styles.emptyDesc}>
              Khi sinh viên đặt lịch xem phòng trống, yêu cầu sẽ xuất hiện tại
              đây để bạn xác nhận và chốt cho thuê.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const meta = getAppointmentStatusMeta(item.status);
          const busy = processingId === item.id;
          const isActiveStatus =
            item.status === 'pending' || item.status === 'confirmed';
          const canAssign = isActiveStatus && item.room_status === 'empty';
          const isConflict =
            isActiveStatus &&
            conflictSlotKeys.has(
              `${item.room_id}_${item.scheduled_date}_${item.scheduled_time}`,
            );
          const isPast = isActiveStatus && item.scheduled_date < todayVN;
          const isRoomAlreadyOccupied =
            isActiveStatus && item.room_status !== 'empty';

          return (
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <View style={styles.roomPill}>
                  <Ionicons name="home-outline" size={14} color="#1E3A8A" />
                  <Text style={styles.roomPillText}>{item.room_name}</Text>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                  <Text style={[styles.statusText, { color: meta.color }]}>
                    {meta.label}
                  </Text>
                </View>
              </View>

              <View style={styles.timeBanner}>
                <Ionicons name="time-outline" size={16} color="#1E3A8A" />
                <Text style={styles.timeBannerText}>
                  {item.scheduled_time} · {formatDateVN(item.scheduled_date)}
                </Text>
                {isPast && (
                  <View style={styles.pastPill}>
                    <Text style={styles.pastPillText}>Đã qua ngày hẹn</Text>
                  </View>
                )}
                {isConflict && (
                  <View style={styles.conflictPill}>
                    <Text style={styles.conflictPillText}>Trùng giờ</Text>
                  </View>
                )}
              </View>

              <View style={styles.studentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName}>{item.tenant_name}</Text>
                  <Text style={styles.studentPhone}>{item.tenant_phone}</Text>
                </View>
                <TouchableOpacity
                  style={styles.callIconBtn}
                  onPress={() => handleCallStudent(item.tenant_phone)}
                >
                  <Ionicons name="call" size={16} color="#059669" />
                  <Text style={styles.callIconText}>Gọi</Text>
                </TouchableOpacity>
              </View>

              {!!item.note && (
                <View style={styles.noteBox}>
                  <Text style={styles.noteLabel}>Ghi chú sinh viên:</Text>
                  <Text style={styles.noteText}>{item.note}</Text>
                </View>
              )}

              {!!item.landlord_note && (
                <View style={styles.replyBox}>
                  <Text style={styles.replyLabel}>Ghi chú của bạn:</Text>
                  <Text style={styles.replyText}>{item.landlord_note}</Text>
                </View>
              )}

              {isRoomAlreadyOccupied && (
                <View style={styles.occupiedNotice}>
                  <Ionicons
                    name="information-circle-outline"
                    size={15}
                    color="#B45309"
                  />
                  <Text style={styles.occupiedNoticeText}>
                    Phòng này đã có người thuê. Bạn có thể từ chối hoặc đóng
                    lịch hẹn này.
                  </Text>
                </View>
              )}

              {item.status === 'pending' && (
                <View style={styles.actionRow}>
                  {item.room_status === 'empty' && (
                    <TouchableOpacity
                      style={[styles.confirmBtn, busy && { opacity: 0.6 }]}
                      disabled={busy}
                      onPress={() => handleConfirm(item)}
                    >
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={17}
                        color="#FFFFFF"
                      />
                      <Text style={styles.confirmBtnText}>Xác nhận lịch</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.rejectBtn, busy && { opacity: 0.6 }]}
                    disabled={busy}
                    onPress={() => {
                      setRejectTarget(item);
                      setRejectNote('');
                    }}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={17}
                      color="#DC2626"
                    />
                    <Text style={styles.rejectBtnText}>Từ chối</Text>
                  </TouchableOpacity>
                </View>
              )}

              {item.status === 'confirmed' && isRoomAlreadyOccupied && (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.rejectBtn, busy && { opacity: 0.6 }]}
                    disabled={busy}
                    onPress={() => {
                      setRejectTarget(item);
                      setRejectNote('Phòng vừa có người thuê');
                    }}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={17}
                      color="#DC2626"
                    />
                    <Text style={styles.rejectBtnText}>Đóng lịch hẹn</Text>
                  </TouchableOpacity>
                </View>
              )}

              {canAssign && (
                <TouchableOpacity
                  style={[styles.assignBtn, busy && { opacity: 0.6 }]}
                  disabled={busy}
                  onPress={() => handleAssignRoom(item)}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={17}
                    color="#FFFFFF"
                  />
                  <Text style={styles.assignBtnText}>
                    Chốt cho thuê & Gán vào phòng
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />

      <Modal
        visible={Boolean(rejectTarget)}
        animationType="slide"
        transparent
        onRequestClose={() => setRejectTarget(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 12) },
            ]}
          >
            <Text style={styles.modalTitle}>Từ chối lịch xem phòng</Text>
            <Text style={styles.modalSub}>
              {rejectTarget
                ? `${rejectTarget.tenant_name} · ${rejectTarget.room_name}`
                : ''}
            </Text>

            <View style={styles.quickReasonWrap}>
              {QUICK_REJECT_REASONS.map((reason) => {
                const selected = rejectNote === reason;
                return (
                  <TouchableOpacity
                    key={reason}
                    style={[
                      styles.quickReasonChip,
                      selected && styles.quickReasonChipActive,
                    ]}
                    onPress={() => setRejectNote(selected ? '' : reason)}
                  >
                    <Text
                      style={[
                        styles.quickReasonText,
                        selected && styles.quickReasonTextActive,
                      ]}
                    >
                      {reason}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={styles.rejectInput}
              value={rejectNote}
              onChangeText={setRejectNote}
              placeholder="Lý do / gợi ý khung giờ khác (không bắt buộc)..."
              placeholderTextColor="#94A3B8"
              multiline
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setRejectTarget(null)}
              >
                <Text style={styles.cancelModalText}>Đóng</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmRejectBtn}
                onPress={handleConfirmReject}
                disabled={Boolean(processingId)}
              >
                <Text style={styles.confirmRejectText}>Xác nhận từ chối</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F5F9' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  filterTabActive: { backgroundColor: '#1E3A8A' },
  filterTabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTabTextActive: { color: '#FFFFFF' },
  listContent: { padding: 14 },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  roomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roomPillText: { fontSize: 13, fontWeight: '700', color: '#1E3A8A' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '700' },
  timeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  timeBannerText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A' },
  pastPill: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pastPillText: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  conflictPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  conflictPillText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  studentName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  studentPhone: { fontSize: 13, color: '#64748B', marginTop: 2 },
  callIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  callIconText: { fontSize: 13, fontWeight: '700', color: '#059669' },
  noteBox: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
  },
  noteLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  noteText: { fontSize: 13, color: '#334155', marginTop: 2 },
  replyBox: {
    marginTop: 8,
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 8,
  },
  replyLabel: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  replyText: { fontSize: 13, color: '#7F1D1D', marginTop: 2 },
  occupiedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  occupiedNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    height: 42,
    borderRadius: 10,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    height: 42,
    borderRadius: 10,
  },
  rejectBtnText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },
  assignBtn: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E3A8A',
    height: 44,
    borderRadius: 10,
  },
  assignBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 10 },
  quickReasonWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  quickReasonChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickReasonChipActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FCA5A5',
  },
  quickReasonText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  quickReasonTextActive: {
    color: '#DC2626',
  },
  rejectInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelModalBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelModalText: { fontWeight: '700', color: '#475569' },
  confirmRejectBtn: {
    flex: 2,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmRejectText: { fontWeight: '700', color: '#FFFFFF' },
});