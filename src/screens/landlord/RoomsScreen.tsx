import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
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
    return { text: `Sắp hết hạn (${daysLeft} ngày)`, bg: '#FFEDD5', color: '#C2410C' };
  }
  return null;
}

export default function RoomsScreen({ navigation }: RoomsScreenProps) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  const filteredRooms = rooms.filter((r) =>
    filter === 'all' ? true : r.status === filter
  );

  const filterTabs: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: `Tất cả (${rooms.length})` },
    {
      key: 'empty',
      label: `Trống (${rooms.filter((r) => r.status === 'empty').length})`,
    },
    {
      key: 'occupied',
      label: `Đang thuê (${rooms.filter((r) => r.status === 'occupied').length})`,
    },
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
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
          <Text style={styles.addBtnText}>+ Thêm phòng</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.bankBtn}
          onPress={() => navigation.navigate('BankSetting')}
        >
          <Text style={styles.bankBtnText}>Cài đặt VietQR</Text>
        </TouchableOpacity>
      </View>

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

      <FlatList
        data={filteredRooms}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <Text style={styles.emptyText}>Chưa có phòng nào. Bấm "+ Thêm phòng" để tạo mới.</Text>
        }
        renderItem={({ item }) => {
          const warning = getContractBadge(item.contract_end);
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.roomTitle}>{item.room_name}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: item.status === 'empty' ? '#DCFCE7' : '#DBEAFE' },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: item.status === 'empty' ? '#15803D' : '#1D4ED8',
                    }}
                  >
                    {item.status === 'empty' ? 'Phòng trống' : 'Đang thuê'}
                  </Text>
                </View>
              </View>

              <Text style={styles.infoLine}>
                Giá thuê:{' '}
                <Text style={styles.bold}>{Number(item.price).toLocaleString('vi-VN')}đ/tháng</Text>
              </Text>
              <Text style={styles.infoLine}>
                Mã mời vào phòng: <Text style={styles.inviteCode}>{item.invite_code}</Text>
              </Text>
              {item.contract_end && (
                <Text style={styles.infoLine}>Hạn hợp đồng: {item.contract_end}</Text>
              )}

              {warning && (
                <View style={[styles.warningBox, { backgroundColor: warning.bg }]}>
                  <Text style={{ color: warning.color, fontWeight: '700', fontSize: 12 }}>
                    {warning.text}
                  </Text>
                </View>
              )}

              <View style={styles.cardActions}>
                <TouchableOpacity style={styles.editBtn} onPress={() => openEditModal(item)}>
                  <Text style={styles.editBtnText}>Sửa</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => handleDeactivateRoom(item)}
                >
                  <Text style={styles.delBtnText}>Ngừng HĐ</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ScrollView>
              <Text style={styles.modalTitle}>
                {editingRoom ? `Sửa ${editingRoom.room_name}` : 'Thêm phòng trọ mới'}
              </Text>

              <Text style={styles.label}>Tên phòng *</Text>
              <TextInput
                style={styles.input}
                value={roomName}
                onChangeText={setRoomName}
                placeholder="VD: Phòng 305"
              />

              <Text style={styles.label}>Giá thuê phòng (VNĐ)</Text>
              <TextInput
                style={styles.input}
                value={price}
                onChangeText={setPrice}
                keyboardType="numeric"
              />

              <Text style={styles.label}>Đơn giá điện (VNĐ/kWh)</Text>
              <TextInput
                style={styles.input}
                value={elecPrice}
                onChangeText={setElecPrice}
                keyboardType="numeric"
              />

              <Text style={styles.label}>Đơn giá nước (VNĐ/m³)</Text>
              <TextInput
                style={styles.input}
                value={waterPrice}
                onChangeText={setWaterPrice}
                keyboardType="numeric"
              />

              <Text style={styles.label}>Phí Internet/dịch vụ (VNĐ)</Text>
              <TextInput
                style={styles.input}
                value={internetPrice}
                onChangeText={setInternetPrice}
                keyboardType="numeric"
              />

              <Text style={styles.label}>Tiền đặt cọc (VNĐ)</Text>
              <TextInput
                style={styles.input}
                value={deposit}
                onChangeText={setDeposit}
                keyboardType="numeric"
              />

              <Text style={styles.label}>Ngày hết hạn hợp đồng (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={contractEnd}
                onChangeText={setContractEnd}
                placeholder="VD: 2026-12-25"
              />

              <View style={styles.modalBtns}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={{ fontWeight: '600', color: '#475569' }}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.saveBtn, saving && styles.disabledBtn]}
                  onPress={handleSaveRoom}
                  disabled={saving}
                >
                  <Text style={{ fontWeight: '700', color: '#FFF' }}>
                    {saving ? 'Đang lưu...' : 'Lưu phòng'}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 14 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12, gap: 10 },
  addBtn: { flex: 1, backgroundColor: '#1E3A8A', padding: 12, borderRadius: 8, alignItems: 'center' },
  addBtnText: { color: '#FFF', fontWeight: '700' },
  bankBtn: { backgroundColor: '#0F766E', padding: 12, borderRadius: 8, alignItems: 'center' },
  bankBtnText: { color: '#FFF', fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  filterChipActive: { backgroundColor: '#1E3A8A' },
  filterText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  filterTextActive: { color: '#FFF' },
  emptyText: { textAlign: 'center', color: '#64748B', marginTop: 40 },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  roomTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  infoLine: { fontSize: 14, color: '#334155', marginBottom: 3 },
  bold: { fontWeight: '700', color: '#0F172A' },
  inviteCode: { fontWeight: '700', color: '#B45309', letterSpacing: 1 },
  warningBox: { marginTop: 6, paddingVertical: 4, paddingHorizontal: 8, borderRadius: 6, alignSelf: 'flex-start' },
  cardActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 },
  editBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 6, backgroundColor: '#E0F2FE' },
  editBtnText: { color: '#0369A1', fontWeight: '600' },
  delBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 6, backgroundColor: '#FEE2E2' },
  delBtnText: { color: '#B91C1C', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 16 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, maxHeight: '88%' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1E3A8A', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    fontSize: 14,
  },
  modalBtns: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 8 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 18, borderRadius: 8, backgroundColor: '#E2E8F0' },
  saveBtn: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8, backgroundColor: '#1E3A8A' },
  disabledBtn: { opacity: 0.6 },
});