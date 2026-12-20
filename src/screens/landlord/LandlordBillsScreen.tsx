import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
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
import { getImageSignedUrl, supabase } from '../../lib/supabase';

interface Invoice {
  id: string;
  room_id: string;
  elec_old: number;
  elec_new: number;
  water_old: number;
  water_new: number;
  total_amount: number;
  meter_img: string | null;
  proof_img: string | null;
  status: 'unpaid' | 'pending' | 'paid';
  created_at: string;
  rooms: {
    room_name: string;
    price: number;
    elec_price: number;
    water_price: number;
    internet_price: number;
  } | null;
}

type FilterStatus = 'all' | 'unpaid' | 'pending' | 'paid';

function extractStoragePath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return trimmed.replace(/^\/+/, '');
  }
  const publicMarker = '/storage/v1/object/public/images/';
  const signMarker = '/storage/v1/object/sign/images/';
  const publicIdx = trimmed.indexOf(publicMarker);
  if (publicIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(publicIdx + publicMarker.length).split('?')[0]
    );
  }
  const signIdx = trimmed.indexOf(signMarker);
  if (signIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(signIdx + signMarker.length).split('?')[0]
    );
  }
  return null;
}

export default function LandlordBillsScreen() {
  const insets = useSafeAreaInsets();

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [meterUrl, setMeterUrl] = useState<string | null>(null);
  const [loadingSignedUrl, setLoadingSignedUrl] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const fetchInvoices = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data, error } = await supabase
        .from('invoices')
        .select('*, rooms!inner(room_name, price, elec_price, water_price, internet_price, landlord_id)')
        .eq('rooms.landlord_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setInvoices(data as unknown as Invoice[]);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải danh sách hóa đơn';
      Alert.alert('Lỗi tải hóa đơn', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchInvoices();
    }, [fetchInvoices])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchInvoices();
    } finally {
      setRefreshing(false);
    }
  };

  const openInvoiceDetail = async (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setShowRejectBox(false);
    setRejectReason('');
    setProofUrl(null);
    setMeterUrl(null);
    setLoadingSignedUrl(true);

    try {
      if (invoice.proof_img) {
        const url = await getImageSignedUrl(invoice.proof_img);
        setProofUrl(url);
      }
      if (invoice.meter_img) {
        const url = await getImageSignedUrl(invoice.meter_img);
        setMeterUrl(url);
      }
    } catch {
      // Ignored
    } finally {
      setLoadingSignedUrl(false);
    }
  };

  const handleConfirmPayment = async () => {
    if (!selectedInvoice) return;

    setConfirming(true);
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ status: 'paid' })
        .eq('id', selectedInvoice.id);

      if (error) throw error;

      try {
        const { data: tenantsData } = await supabase
          .from('users')
          .select('id')
          .eq('room_id', selectedInvoice.room_id)
          .eq('role', 'tenant');

        if (tenantsData && tenantsData.length > 0) {
          const notificationsPayload = tenantsData.map((tenant) => ({
            user_id: tenant.id,
            title: 'Xác nhận thanh toán',
            content: `Chủ trọ đã xác nhận thanh toán cho hóa đơn tiền nhà ${selectedInvoice.rooms?.room_name || ''}.`,
            is_read: false,
          }));
          await supabase.from('notifications').insert(notificationsPayload);
        }
      } catch {
        // Không chặn thao tác xác nhận thanh toán nếu gửi thông báo lỗi tạm thời
      }

      Alert.alert('Thành công', 'Đã xác nhận thanh toán hóa đơn!');
      setSelectedInvoice(null);
      await fetchInvoices();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể xác nhận thanh toán';
      Alert.alert('Lỗi', message);
    } finally {
      setConfirming(false);
    }
  };

  const handleRejectPayment = async () => {
    if (!selectedInvoice) return;
    const cleanReason = rejectReason.trim();
    if (!cleanReason) {
      Alert.alert(
        'Thiếu lý do',
        'Vui lòng nhập lý do từ chối biên lai để sinh viên biết và gửi lại.'
      );
      return;
    }

    setRejecting(true);
    try {
      const { data: latestInv } = await supabase
        .from('invoices')
        .select('proof_img')
        .eq('id', selectedInvoice.id)
        .maybeSingle();

      const oldProofPath = extractStoragePath(
        latestInv?.proof_img ?? selectedInvoice.proof_img
      );

      const { data: updatedRow, error } = await supabase
        .from('invoices')
        .update({ status: 'unpaid', proof_img: null })
        .eq('id', selectedInvoice.id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!updatedRow) {
        Alert.alert(
          'Không thể từ chối',
          'Trạng thái hóa đơn đã thay đổi trước đó. Vui lòng tải lại danh sách.'
        );
        setSelectedInvoice(null);
        await fetchInvoices();
        return;
      }

      if (oldProofPath) {
        try {
          await supabase.storage.from('images').remove([oldProofPath]);
        } catch {
          // Không chặn thao tác nếu xóa file cũ trên Storage lỗi tạm thời
        }
      }

      try {
        const { data: tenantsData } = await supabase
          .from('users')
          .select('id')
          .eq('room_id', selectedInvoice.room_id)
          .eq('role', 'tenant');

        if (tenantsData && tenantsData.length > 0) {
          const notificationsPayload = tenantsData.map((tenant) => ({
            user_id: tenant.id,
            title: 'Biên lai thanh toán bị từ chối',
            content: `Biên lai hóa đơn ${
              selectedInvoice.rooms?.room_name || 'phòng trọ'
            } chưa được duyệt. Lý do: ${cleanReason}. Vui lòng kiểm tra và gửi lại.`,
            is_read: false,
          }));
          await supabase.from('notifications').insert(notificationsPayload);
        }
      } catch {
        // Không chặn thao tác nếu gửi thông báo lỗi tạm thời
      }

      Alert.alert(
        'Đã từ chối biên lai',
        'Hóa đơn đã quay lại trạng thái Chưa đóng để sinh viên gửi lại biên lai.'
      );
      setSelectedInvoice(null);
      setShowRejectBox(false);
      setRejectReason('');
      await fetchInvoices();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể từ chối biên lai';
      Alert.alert('Lỗi', message);
    } finally {
      setRejecting(false);
    }
  };

  const getStatusBadge = (status: Invoice['status']) => {
    switch (status) {
      case 'unpaid':
        return { text: 'Chưa đóng', bg: '#FEE2E2', color: '#DC2626' };
      case 'pending':
        return { text: 'Chờ duyệt', bg: '#FEF3C7', color: '#D97706' };
      case 'paid':
        return { text: 'Đã đóng', bg: '#DCFCE7', color: '#16A34A' };
    }
  };

  const unpaidCount = invoices.filter((i) => i.status === 'unpaid').length;
  const pendingCount = invoices.filter((i) => i.status === 'pending').length;
  const paidCount = invoices.filter((i) => i.status === 'paid').length;

  const filteredInvoices =
    filter === 'all' ? invoices : invoices.filter((i) => i.status === filter);

  const filterTabs: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: 'Tất cả' },
    { key: 'unpaid', label: `Chưa đóng (${unpaidCount})` },
    { key: 'pending', label: `Chờ duyệt (${pendingCount})` },
    { key: 'paid', label: `Đã đóng (${paidCount})` },
  ];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        {filterTabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.filterChip, filter === tab.key && styles.filterChipActive]}
            onPress={() => setFilter(tab.key)}
          >
            <Text
              style={[
                styles.filterText,
                filter === tab.key && styles.filterTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filteredInvoices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có hóa đơn nào</Text>
            <Text style={styles.emptyText}>
              Chuyển sang Tab "Chốt số" để khởi tạo hóa đơn tiền nhà đầu tiên.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const badge = getStatusBadge(item.status);
          const formattedDate = new Date(item.created_at).toLocaleDateString('vi-VN');

          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => openInvoiceDetail(item)}
            >
              <View style={styles.cardHeader}>
                <View style={styles.roomRow}>
                  <Ionicons name="home-outline" size={18} color="#1E3A8A" />
                  <Text style={styles.roomName}>
                    {item.rooms?.room_name || 'Phòng trọ'}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeText, { color: badge.color }]}>
                    {badge.text}
                  </Text>
                </View>
              </View>

              <View style={styles.amountRow}>
                <Text style={styles.amountText}>
                  {Number(item.total_amount).toLocaleString('vi-VN')}đ
                </Text>
                <Text style={styles.dateText}>{formattedDate}</Text>
              </View>

              <Text style={styles.detailText}>
                Điện: {item.elec_old} → {item.elec_new} ({item.elec_new - item.elec_old} kWh) •
                Nước: {item.water_old} → {item.water_new} ({item.water_new - item.water_old} m³)
              </Text>

              <View style={styles.cardFooter}>
                <Text style={styles.actionText}>Bấm để xem chi tiết & biên lai →</Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={selectedInvoice !== null} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Chi tiết Hóa đơn {selectedInvoice?.rooms?.room_name}
              </Text>
              <TouchableOpacity onPress={() => setSelectedInvoice(null)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {selectedInvoice && (
              <FlatList
                data={[selectedInvoice]}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                renderItem={() => (
                  <View>
                    <View style={styles.detailBox}>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Tiền phòng:</Text>
                        <Text style={styles.detailValue}>
                          {Number(selectedInvoice.rooms?.price || 0).toLocaleString('vi-VN')}đ
                        </Text>
                      </View>

                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>
                          Tiền điện ({selectedInvoice.elec_new - selectedInvoice.elec_old} kWh):
                        </Text>
                        <Text style={styles.detailValue}>
                          {(
                            (selectedInvoice.elec_new - selectedInvoice.elec_old) *
                            Number(selectedInvoice.rooms?.elec_price || 0)
                          ).toLocaleString('vi-VN')}
                          đ
                        </Text>
                      </View>

                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>
                          Tiền nước ({selectedInvoice.water_new - selectedInvoice.water_old} m³):
                        </Text>
                        <Text style={styles.detailValue}>
                          {(
                            (selectedInvoice.water_new - selectedInvoice.water_old) *
                            Number(selectedInvoice.rooms?.water_price || 0)
                          ).toLocaleString('vi-VN')}
                          đ
                        </Text>
                      </View>

                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Mạng Internet:</Text>
                        <Text style={styles.detailValue}>
                          {Number(selectedInvoice.rooms?.internet_price || 0).toLocaleString(
                            'vi-VN'
                          )}
                          đ
                        </Text>
                      </View>

                      <View style={[styles.detailRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>TỔNG CỘNG:</Text>
                        <Text style={styles.totalValue}>
                          {Number(selectedInvoice.total_amount).toLocaleString('vi-VN')}đ
                        </Text>
                      </View>
                    </View>

                    {loadingSignedUrl ? (
                      <ActivityIndicator size="small" color="#1E3A8A" style={{ marginVertical: 20 }} />
                    ) : (
                      <>
                        {meterUrl && (
                          <View style={styles.imgSection}>
                            <Text style={styles.imgTitle}>Ảnh công tơ điện nước:</Text>
                            <Image source={{ uri: meterUrl }} style={styles.imgDisplay} />
                          </View>
                        )}

                        {proofUrl && (
                          <View style={styles.imgSection}>
                            <Text style={styles.imgTitle}>Ảnh biên lai khách chuyển khoản:</Text>
                            <Image source={{ uri: proofUrl }} style={styles.imgDisplay} />
                          </View>
                        )}
                      </>
                    )}

                    {selectedInvoice.status === 'pending' && (
                      <View>
                        {showRejectBox && (
                          <View style={styles.rejectBox}>
                            <Text style={styles.rejectTitle}>
                              Lý do từ chối biên lai *
                            </Text>
                            <TextInput
                              style={styles.rejectInput}
                              value={rejectReason}
                              onChangeText={setRejectReason}
                              placeholder="VD: Ảnh bị mờ / Chưa nhận được tiền / Chuyển thiếu..."
                              placeholderTextColor="#94A3B8"
                              multiline
                            />
                            <View style={styles.rejectActions}>
                              <TouchableOpacity
                                style={styles.rejectCancelBtn}
                                onPress={() => {
                                  setShowRejectBox(false);
                                  setRejectReason('');
                                }}
                              >
                                <Text style={styles.rejectCancelText}>Hủy</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                style={[
                                  styles.rejectSubmitBtn,
                                  rejecting && styles.disabledBtn,
                                ]}
                                onPress={handleRejectPayment}
                                disabled={rejecting}
                              >
                                {rejecting ? (
                                  <ActivityIndicator color="#FFFFFF" />
                                ) : (
                                  <Text style={styles.rejectSubmitText}>
                                    Xác nhận từ chối
                                  </Text>
                                )}
                              </TouchableOpacity>
                            </View>
                          </View>
                        )}

                        <View style={styles.billActionRow}>
                          {!showRejectBox && (
                            <TouchableOpacity
                              style={[
                                styles.rejectBtn,
                                confirming && styles.disabledBtn,
                              ]}
                              onPress={() => setShowRejectBox(true)}
                              disabled={confirming}
                            >
                              <Ionicons
                                name="close-circle-outline"
                                size={20}
                                color="#DC2626"
                              />
                              <Text style={styles.rejectBtnText}>
                                Từ chối
                              </Text>
                            </TouchableOpacity>
                          )}

                          <TouchableOpacity
                            style={[
                              styles.confirmBtn,
                              { flex: 2 },
                              (confirming || rejecting) && styles.disabledBtn,
                            ]}
                            onPress={handleConfirmPayment}
                            disabled={confirming || rejecting}
                          >
                            {confirming ? (
                              <ActivityIndicator color="#FFFFFF" />
                            ) : (
                              <>
                                <Ionicons
                                  name="checkmark-circle-outline"
                                  size={20}
                                  color="#FFFFFF"
                                />
                                <Text style={styles.confirmBtnText}>
                                  Xác nhận đã thu tiền
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', padding: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9' },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 3,
    marginBottom: 12,
  },
  filterChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  filterChipActive: {
    backgroundColor: '#FFFFFF',
    elevation: 1,
  },
  filterText: { fontSize: 11, fontWeight: '600', color: '#475569' },
  filterTextActive: { color: '#1E3A8A', fontWeight: '700' },
  emptyBox: { alignItems: 'center', marginTop: 48, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155', marginTop: 10 },
  emptyText: { textAlign: 'center', color: '#64748B', fontSize: 13, marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  roomRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  roomName: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  amountText: { fontSize: 20, fontWeight: '800', color: '#1E3A8A' },
  dateText: { fontSize: 12, color: '#64748B' },
  detailText: { fontSize: 12, color: '#64748B', marginBottom: 10 },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
    alignItems: 'flex-end',
  },
  actionText: { fontSize: 12, fontWeight: '700', color: '#1E3A8A' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  detailBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  detailLabel: { fontSize: 13, color: '#475569' },
  detailValue: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: '#CBD5E1',
    paddingTop: 10,
    marginTop: 4,
    marginBottom: 0,
  },
  totalLabel: { fontSize: 14, fontWeight: '800', color: '#1E3A8A' },
  totalValue: { fontSize: 17, fontWeight: '800', color: '#1E3A8A' },
  imgSection: { marginBottom: 14 },
  imgTitle: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6 },
  imgDisplay: { width: '100%', height: 200, borderRadius: 10, resizeMode: 'cover' },
  billActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
    marginBottom: 10,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    height: 48,
    borderRadius: 12,
  },
  rejectBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 14 },
  rejectBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  rejectTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 6,
  },
  rejectInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 10,
    padding: 10,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 13,
    color: '#0F172A',
    marginBottom: 10,
  },
  rejectActions: { flexDirection: 'row', gap: 8 },
  rejectCancelBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectCancelText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  rejectSubmitBtn: {
    flex: 2,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectSubmitText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  confirmBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#059669',
    height: 48,
    borderRadius: 12,
  },
  confirmBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  disabledBtn: { opacity: 0.6 },
});