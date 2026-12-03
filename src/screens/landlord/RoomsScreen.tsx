import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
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

interface Room {
  id: string;
  room_name: string;
  price: number;
  elec_price: number;
  water_price: number;
  internet_price: number;
  status: 'empty' | 'occupied';
  invite_code: string;
  contract_end: string | null;
  deposit: number;
}

type FilterStatus = 'all' | 'empty' | 'occupied';

interface RoomsScreenProps {
  navigation: {
    navigate: (screen: string) => void;
  };
}

function generateInviteCode(roomName: string): string {
  const prefix = roomName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  while (prefix.length + suffix.length < 6) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}${suffix}`;
}

function getContractBadge(contractEnd: string | null) {
  if (!contractEnd) return null;
  const parts = contractEnd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

  const [year, month, day] = parts;
  const today = new Date();
  const todayStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );
  const endDate = new Date(year, month - 1, day);

  const daysLeft = Math.round(
    (endDate.getTime() - todayStart.getTime()) / 86400000
  );

  if (daysLeft < 0) {
    return { text: 'Đã hết hạn HĐ', bg: '#FEE2E2', color: '#B91C1C' };
  }
  if (daysLeft <= 30) {
    return {
      text: `Sắp hết hạn (${daysLeft} ngày)`,
      bg: '#FFEDD5',
      color: '#C2410C',
    };
  }
  return null;
}

export default function RoomsScreen({ navigation }: RoomsScreenProps) {
  const insets = useSafeAreaInsets();
  const modalScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomName, setRoomName] = useState('');
  const [price, setPrice] = useState('2500000');
  const [elecPrice, setElecPrice] = useState('3500');
  const [waterPrice, setWaterPrice] = useState('25000');
  const [internetPrice, setInternetPrice] = useState('100000');
  const [deposit, setDeposit] = useState('2500000');
  const [contractEnd, setContractEnd] = useState('');
  const [saving, setSaving] = useState(false);

  const scrollModalToBottom = () => {
    setTimeout(() => {
      modalScrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
  };

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const fetchRooms = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('landlord_id', user.id)
        .eq('is_active', true)
        .order('room_name', { ascending: true });

      if (error) throw error;
      if (data) {
        setRooms(data as Room[]);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải danh sách phòng';
      Alert.alert('Lỗi tải dữ liệu', message);
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchRooms();
    }, [fetchRooms])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchRooms();
    } finally {
      setRefreshing(false);
    }
  };

  const openAddModal = () => {
    setEditingRoom(null);
    setRoomName('');
    setPrice('2500000');
    setElecPrice('3500');
    setWaterPrice('25000');
    setInternetPrice('100000');
    setDeposit('2500000');
    setContractEnd('');
    setModalVisible(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setRoomName(room.room_name);
    setPrice(String(room.price));
    setElecPrice(String(room.elec_price));
    setWaterPrice(String(room.water_price));
    setInternetPrice(String(room.internet_price));
    setDeposit(String(room.deposit || 0));
    setContractEnd(room.contract_end || '');
    setModalVisible(true);
  };

  const handleSaveRoom = async () => {
    Keyboard.dismiss();
    if (!roomName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên phòng (VD: Phòng 101)');
      return;
    }

    const trimmedDate = contractEnd.trim();
    if (trimmedDate) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedDate);
      if (!match) {
        Alert.alert(
          'Sai định dạng ngày',
          'Ngày hết hạn nhập theo dạng YYYY-MM-DD (VD: 2026-12-25)'
        );
        return;
      }
      const y = Number(match[1]);
      const m = Number(match[2]);
      const d = Number(match[3]);
      const checkDate = new Date(y, m - 1, d);
      if (
        checkDate.getFullYear() !== y ||
        checkDate.getMonth() !== m - 1 ||
        checkDate.getDate() !== d
      ) {
        Alert.alert('Ngày không hợp lệ', 'Vui lòng kiểm tra lại ngày hết hạn hợp đồng');
        return;
      }
    }

    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) {
        Alert.alert('Phiên đăng nhập hết hạn', 'Vui lòng đăng nhập lại');
        return;
      }

      const payload = {
        room_name: roomName.trim(),
        price: Number(price) || 0,
        elec_price: Number(elecPrice) || 3500,
        water_price: Number(waterPrice) || 25000,
        internet_price: Number(internetPrice) || 100000,
        deposit: Number(deposit) || 0,
        contract_end: trimmedDate || null,
      };

      if (editingRoom) {
        const { error } = await supabase
          .from('rooms')
          .update(payload)
          .eq('id', editingRoom.id);

        if (error) throw error;
      } else {
        let inserted = false;
        let lastErrorMessage = 'Không thể thêm phòng mới';

        for (let attempt = 0; attempt < 5; attempt++) {
          const inviteCode = generateInviteCode(roomName.trim());
          const { error } = await supabase.from('rooms').insert({
            ...payload,
            landlord_id: user.id,
            invite_code: inviteCode,
            status: 'empty',
          });

          if (!error) {
            inserted = true;
            break;
          }

          if (error.code === '23505') {
            lastErrorMessage = 'Không tạo được mã mời duy nhất, vui lòng thử lại';
            continue;
          }

          lastErrorMessage = error.message;
          break;
        }

        if (!inserted) {
          Alert.alert('Lỗi thêm phòng', lastErrorMessage);
          return;
        }
      }

      setModalVisible(false);
      await fetchRooms();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu thông tin phòng';
      Alert.alert('Lỗi lưu phòng', message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateRoom = (room: Room) => {
    if (room.status === 'occupied') {
      Alert.alert(
        'Không thể ngừng hoạt động',
        'Phòng đang có người thuê. Vui lòng xử lý hợp đồng trước.'
      );
      return;
    }

    Alert.alert(
      'Ngừng hoạt động phòng',
      `Ngừng sử dụng ${room.room_name}? Lịch sử hóa đơn cũ vẫn được giữ nguyên.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xác nhận',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('rooms')
                .update({ is_active: false })
                .eq('id', room.id);

              if (error) throw error;
              await fetchRooms();
            } catch (err: unknown) {
              const message =
                err instanceof Error ? err.message : 'Không thể ngừng hoạt động phòng';
              Alert.alert('Lỗi', message);
            }
          },
        },
      ]
    );
  };

  const emptyCount = rooms.filter((r) => r.status === 'empty').length;
  const occupiedCount = rooms.filter((r) => r.status === 'occupied').length;
  const filteredRooms = rooms.filter((r) =>
    filter === 'all' ? true : r.status === filter
  );

  const filterTabs: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: `Tất cả (${rooms.length})` },
    { key: 'empty', label: `Trống (${emptyCount})` },
    { key: 'occupied', label: `Đang thuê (${occupiedCount})` },
  ];

  if (initialLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Thống kê nhanh 3 chỉ số */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>{rooms.length}</Text>
          <Text style={styles.summaryLabel}>Tổng phòng</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={[styles.summaryValue, { color: '#059669' }]}>
            {emptyCount}
          </Text>
          <Text style={styles.summaryLabel}>Đang trống</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={[styles.summaryValue, { color: '#1E3A8A' }]}>
            {occupiedCount}
          </Text>
          <Text style={styles.summaryLabel}>Đang thuê</Text>
        </View>
      </View>

      {/* Thanh hành động chính */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
          <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Thêm phòng</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bankBtn}
          onPress={() => navigation.navigate('BankSetting')}
        >
          <Ionicons name="qr-code-outline" size={18} color="#0F766E" />
          <Text style={styles.bankBtnText}>VietQR</Text>
        </TouchableOpacity>
      </View>

      {/* Bộ lọc trạng thái */}
      <View style={styles.filterRow}>
        {filterTabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.filterChip, filter === tab.key && styles.filterChipActive]}
            onPress={() => setFilter(tab.key)}
          >
            <Text style={[styles.filterText, filter === tab.key && styles.filterTextActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Danh sách phòng */}
      <FlatList
        data={filteredRooms}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="home-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có phòng nào</Text>
            <Text style={styles.emptyText}>
              Bấm "Thêm phòng" ở trên để khởi tạo danh sách phòng trọ.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const warning = getContractBadge(item.contract_end);
          const isEmpty = item.status === 'empty';

          return (
            <View
              style={[
                styles.card,
                { borderLeftColor: isEmpty ? '#10B981' : '#1E3A8A' },
              ]}
            >
              <View style={styles.cardHeader}>
                <View style={styles.roomNameRow}>
                  <View style={styles.roomIconCircle}>
                    <Ionicons name="bed-outline" size={17} color="#1E3A8A" />
                  </View>
                  <Text style={styles.roomTitle}>{item.room_name}</Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: isEmpty ? '#DCFCE7' : '#DBEAFE' },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: isEmpty ? '#15803D' : '#1D4ED8',
                    }}
                  >
                    {isEmpty ? 'Phòng trống' : 'Đang thuê'}
                  </Text>
                </View>
              </View>

              <View style={styles.priceRow}>
                <Text style={styles.priceText}>
                  {Number(item.price).toLocaleString('vi-VN')}đ
                </Text>
                <Text style={styles.priceUnit}>/tháng</Text>
              </View>

              <Text style={styles.subRates}>
                Điện {Number(item.elec_price).toLocaleString('vi-VN')}đ • Nước{' '}
                {Number(item.water_price).toLocaleString('vi-VN')}đ • Mạng{' '}
                {Number(item.internet_price).toLocaleString('vi-VN')}đ
              </Text>

              {/* Khung mã mời nổi bật */}
              <View style={styles.inviteBox}>
                <View style={styles.inviteLeft}>
                  <Ionicons name="key-outline" size={16} color="#B45309" />
                  <Text style={styles.inviteLabel}>Mã mời phòng:</Text>
                </View>
                <Text style={styles.inviteCode}>{item.invite_code}</Text>
              </View>

              {item.contract_end && (
                <View style={styles.contractRow}>
                  <Ionicons name="calendar-outline" size={15} color="#64748B" />
                  <Text style={styles.contractText}>
                    Hạn HĐ: {item.contract_end}
                  </Text>
                </View>
              )}

              {warning && (
                <View style={[styles.warningBox, { backgroundColor: warning.bg }]}>
                  <Ionicons name="alert-circle-outline" size={15} color={warning.color} />
                  <Text style={{ color: warning.color, fontWeight: '700', fontSize: 12 }}>
                    {warning.text}
                  </Text>
                </View>
              )}

              <View style={styles.cardFooter}>
                <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
                  <Ionicons name="create-outline" size={16} color="#1E3A8A" />
                  <Text style={styles.editBtnText}>Sửa</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => handleDeactivateRoom(item)}
                >
                  <Ionicons name="ban-outline" size={15} color="#DC2626" />
                  <Text style={styles.delBtnText}>Ngừng HĐ</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Modal Thêm / Sửa phòng */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingRoom ? `Sửa ${editingRoom.room_name}` : 'Thêm phòng trọ mới'}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={modalScrollRef}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingBottom: Platform.OS === 'android' ? keyboardHeight : 0,
              }}
            >
              <Text style={styles.label}>Tên phòng *</Text>
              <TextInput
                style={styles.input}
                value={roomName}
                onChangeText={setRoomName}
                placeholder="VD: Phòng 305"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.label}>Giá thuê phòng (VNĐ/tháng)</Text>
              <TextInput
                style={styles.input}
                value={price}
                onChangeText={setPrice}
                keyboardType="numeric"
              />

              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Giá điện (đ/kWh)</Text>
                  <TextInput
                    style={styles.input}
                    value={elecPrice}
                    onChangeText={setElecPrice}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Giá nước (đ/m³)</Text>
                  <TextInput
                    style={styles.input}
                    value={waterPrice}
                    onChangeText={setWaterPrice}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Phí Internet (đ)</Text>
                  <TextInput
                    style={styles.input}
                    value={internetPrice}
                    onChangeText={setInternetPrice}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Tiền đặt cọc (đ)</Text>
                  <TextInput
                    style={styles.input}
                    value={deposit}
                    onChangeText={setDeposit}
                    onFocus={scrollModalToBottom}
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <Text style={styles.label}>Ngày hết hạn hợp đồng (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={contractEnd}
                onChangeText={setContractEnd}
                onFocus={scrollModalToBottom}
                placeholder="VD: 2026-12-25 (bỏ trống nếu chưa thuê)"
                placeholderTextColor="#94A3B8"
              />

              <View style={styles.modalBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelBtnText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, saving && styles.disabledBtn]}
                  onPress={handleSaveRoom}
                  disabled={saving}
                >
                  <Text style={styles.saveBtnText}>
                    {saving ? 'Đang lưu...' : 'Lưu thông tin'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9', paddingHorizontal: 14, paddingTop: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9' },
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryValue: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  summaryLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 2 },
  topBar: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  addBtn: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: '#1E3A8A',
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  bankBtn: {
    flexDirection: 'row',
    backgroundColor: '#CCFBF1',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  bankBtnText: { color: '#0F766E', fontWeight: '700', fontSize: 14 },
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
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: '#475569' },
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
    borderLeftWidth: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  roomNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  roomIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  roomTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
  priceText: { fontSize: 18, fontWeight: '800', color: '#1E3A8A' },
  priceUnit: { fontSize: 13, color: '#64748B', marginLeft: 2 },
  subRates: { fontSize: 12, color: '#64748B', marginBottom: 10 },
  inviteBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  inviteLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  inviteLabel: { fontSize: 13, fontWeight: '600', color: '#92400E' },
  inviteCode: {
    fontSize: 15,
    fontWeight: '800',
    color: '#B45309',
    letterSpacing: 1.5,
  },
  contractRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  contractText: { fontSize: 13, color: '#475569' },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    marginBottom: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  editBtnText: { color: '#1E3A8A', fontWeight: '700', fontSize: 13 },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  delBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 13 },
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
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  gridRow: { flexDirection: 'row', gap: 10 },
  gridCol: { flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 5 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
    fontSize: 14,
    color: '#0F172A',
  },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 6, marginBottom: 8 },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 2,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: { fontWeight: '700', color: '#FFFFFF', fontSize: 15 },
  disabledBtn: { opacity: 0.6 },
});