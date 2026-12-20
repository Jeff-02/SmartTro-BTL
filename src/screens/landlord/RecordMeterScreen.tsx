import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import * as ImagePicker from 'expo-image-picker';
import { supabase, uploadImage } from '../../lib/supabase';

interface Room {
  id: string;
  room_name: string;
  price: number;
  elec_price: number;
  water_price: number;
  internet_price: number;
  status: 'empty' | 'occupied';
}

const VALID_METER_REGEX = /^\d+(\.\d+)?$/;

export default function RecordMeterScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const selectedRoomIdRef = useRef<string | null>(null);

  const [rooms, setRooms] = useState<Room[]>([]);
  const [billedThisMonthIds, setBilledThisMonthIds] = useState<Set<string>>(
    new Set()
  );
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [elecOld, setElecOld] = useState('0');
  const [elecNew, setElecNew] = useState('');
  const [waterOld, setWaterOld] = useState('0');
  const [waterNew, setWaterNew] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [roomPickerVisible, setRoomPickerVisible] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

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

  const handleSelectRoom = useCallback(async (room: Room) => {
    selectedRoomIdRef.current = room.id;
    setSelectedRoom(room);
    setRoomPickerVisible(false);
    setElecNew('');
    setWaterNew('');
    setImageUri(null);

    try {
      const { data } = await supabase
        .from('invoices')
        .select('elec_new, water_new')
        .eq('room_id', room.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) {
        setElecOld(String(data.elec_new ?? 0));
        setWaterOld(String(data.water_new ?? 0));
      } else {
        setElecOld('0');
        setWaterOld('0');
      }
    } catch {
      setElecOld('0');
      setWaterOld('0');
    }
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
        .eq('status', 'occupied')
        .eq('is_active', true)
        .order('room_name', { ascending: true });

      if (error) throw error;
      if (data) {
        const list = data as Room[];
        setRooms(list);

        if (list.length > 0) {
          const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
          const monthStart = new Date(
            Date.UTC(vnNow.getUTCFullYear(), vnNow.getUTCMonth(), 1) -
              7 * 60 * 60 * 1000
          ).toISOString();
          const { data: monthInvoices } = await supabase
            .from('invoices')
            .select('room_id')
            .in(
              'room_id',
              list.map((r) => r.id)
            )
            .gte('created_at', monthStart);

          setBilledThisMonthIds(
            new Set((monthInvoices ?? []).map((inv: any) => String(inv.room_id)))
          );
        } else {
          setBilledThisMonthIds(new Set());
        }

        const currentMatch = list.find((r) => r.id === selectedRoomIdRef.current);
        if (currentMatch) {
          setSelectedRoom(currentMatch);
        } else if (list.length > 0) {
          handleSelectRoom(list[0]);
        } else {
          selectedRoomIdRef.current = null;
          setSelectedRoom(null);
        }
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải danh sách phòng';
      Alert.alert('Lỗi', message);
    } finally {
      setLoadingRooms(false);
    }
  }, [handleSelectRoom]);

  useFocusEffect(
    useCallback(() => {
      fetchRooms();
    }, [fetchRooms])
  );

  const pickImage = async (useCamera: boolean) => {
    try {
      const permissionResult = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        Alert.alert(
          'Thiếu quyền truy cập',
          'Vui lòng cấp quyền truy cập camera/thư viện ảnh để tiếp tục'
        );
        return;
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            quality: 0.6,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            quality: 0.6,
          });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setImageUri(result.assets[0].uri);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể chọn ảnh';
      Alert.alert('Lỗi chọn ảnh', message);
    }
  };

  const calculateTotal = () => {
    if (!selectedRoom) return 0;
    const eOld = Number(elecOld) || 0;
    const eNew = VALID_METER_REGEX.test(elecNew.trim()) ? Number(elecNew.trim()) : eOld;
    const wOld = Number(waterOld) || 0;
    const wNew = VALID_METER_REGEX.test(waterNew.trim()) ? Number(waterNew.trim()) : wOld;

    const eDiff = Math.max(0, eNew - eOld);
    const wDiff = Math.max(0, wNew - wOld);

    return (
      Number(selectedRoom.price || 0) +
      eDiff * Number(selectedRoom.elec_price || 0) +
      wDiff * Number(selectedRoom.water_price || 0) +
      Number(selectedRoom.internet_price || 0)
    );
  };

  const submitInvoice = async () => {
    if (!selectedRoom) return;
    const eOld = Number(elecOld.trim());
    const eNew = Number(elecNew.trim());
    const wOld = Number(waterOld.trim());
    const wNew = Number(waterNew.trim());

    setSubmitting(true);
    try {
      let meterImgPath: string | null = null;
      if (imageUri) {
        meterImgPath = await uploadImage(imageUri, 'meters');
        if (!meterImgPath) {
          throw new Error(
            'Không thể tải ảnh đồng hồ lên hệ thống. Vui lòng thử lại hoặc bỏ chọn ảnh.'
          );
        }
      }

      const totalAmount = calculateTotal();

      const { error: invoiceError } = await supabase
        .from('invoices')
        .insert({
          room_id: selectedRoom.id,
          elec_old: eOld,
          elec_new: eNew,
          water_old: wOld,
          water_new: wNew,
          total_amount: totalAmount,
          meter_img: meterImgPath,
          status: 'unpaid',
        })
        .select('id')
        .single();

      if (invoiceError) throw invoiceError;

      try {
        const { data: tenantsData } = await supabase
          .from('users')
          .select('id')
          .eq('room_id', selectedRoom.id)
          .eq('role', 'tenant');

        if (tenantsData && tenantsData.length > 0) {
          const notificationsPayload = tenantsData.map((tenant) => ({
            user_id: tenant.id,
            title: 'Hóa đơn tiền nhà mới',
            content: `Hóa đơn tháng này của ${selectedRoom.room_name} là ${totalAmount.toLocaleString('vi-VN')}đ. Vui lòng thanh toán!`,
            is_read: false,
          }));
          await supabase.from('notifications').insert(notificationsPayload);
        }
      } catch {
        // Không chặn luồng tạo hóa đơn nếu gửi thông báo lỗi tạm thời
      }

      Alert.alert(
        'Thành công',
        `Đã tạo hóa đơn ${selectedRoom.room_name} với tổng tiền ${totalAmount.toLocaleString('vi-VN')}đ`
      );

      setElecNew('');
      setWaterNew('');
      setImageUri(null);
      await fetchRooms();
      handleSelectRoom(selectedRoom);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi tạo hóa đơn';
      Alert.alert('Lỗi tạo hóa đơn', message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateInvoice = async () => {
    Keyboard.dismiss();
    if (!selectedRoom) {
      Alert.alert('Chưa chọn phòng', 'Vui lòng chọn phòng trọ để chốt chỉ số');
      return;
    }

    const cleanElecOld = elecOld.trim() || '0';
    const cleanWaterOld = waterOld.trim() || '0';
    const cleanElec = elecNew.trim();
    const cleanWater = waterNew.trim();

    if (!cleanElec || !cleanWater) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập chỉ số điện và nước mới');
      return;
    }

    if (
      !VALID_METER_REGEX.test(cleanElecOld) ||
      !VALID_METER_REGEX.test(cleanWaterOld) ||
      !VALID_METER_REGEX.test(cleanElec) ||
      !VALID_METER_REGEX.test(cleanWater)
    ) {
      Alert.alert(
        'Sai định dạng số',
        'Chỉ số điện và nước phải là số không âm hợp lệ (VD: 1250)'
      );
      return;
    }

    const eOld = Number(cleanElecOld);
    const eNew = Number(cleanElec);
    const wOld = Number(cleanWaterOld);
    const wNew = Number(cleanWater);

    if (eNew < eOld) {
      Alert.alert('Sai chỉ số', 'Chỉ số điện mới không được nhỏ hơn chỉ số cũ');
      return;
    }

    if (wNew < wOld) {
      Alert.alert('Sai chỉ số', 'Chỉ số nước mới không được nhỏ hơn chỉ số cũ');
      return;
    }

    if (billedThisMonthIds.has(selectedRoom.id)) {
      Alert.alert(
        'Phòng đã chốt tháng này',
        `${selectedRoom.room_name} đã có hóa đơn được tạo trong tháng hiện tại. Bạn có chắc muốn lập thêm hóa đơn nữa không?`,
        [
          { text: 'Hủy', style: 'cancel' },
          { text: 'Vẫn lập hóa đơn', onPress: () => void submitInvoice() },
        ]
      );
      return;
    }

    await submitInvoice();
  };

  if (loadingRooms) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  const totalAmount = calculateTotal();
  const parsedElecNew = VALID_METER_REGEX.test(elecNew.trim())
    ? Number(elecNew.trim())
    : Number(elecOld) || 0;
  const parsedWaterNew = VALID_METER_REGEX.test(waterNew.trim())
    ? Number(waterNew.trim())
    : Number(waterOld) || 0;
  const eUsage = Math.max(0, parsedElecNew - (Number(elecOld) || 0));
  const wUsage = Math.max(0, parsedWaterNew - (Number(waterOld) || 0));

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom:
              24 +
              Math.max(insets.bottom, 16) +
              (Platform.OS === 'android' ? keyboardHeight : 0),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {rooms.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="information-circle-outline" size={44} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Không có phòng đang thuê</Text>
            <Text style={styles.emptyText}>
              Chỉ có thể chốt chỉ số điện nước cho các phòng đang có trạng thái "Đang thuê".
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.label}>Chọn phòng trọ</Text>
            <TouchableOpacity
              style={styles.selectRoomBox}
              onPress={() => setRoomPickerVisible(true)}
            >
              <View style={styles.selectRoomLeft}>
                <Ionicons name="bed-outline" size={20} color="#1E3A8A" />
                <Text style={styles.selectRoomText}>
                  {selectedRoom?.room_name || 'Chọn phòng'}
                </Text>
              </View>
              <View style={styles.selectRoomRight}>
                {selectedRoom && (
                  <View
                    style={[
                      styles.monthBadge,
                      billedThisMonthIds.has(selectedRoom.id)
                        ? styles.monthBadgeDone
                        : styles.monthBadgeTodo,
                    ]}
                  >
                    <Text
                      style={[
                        styles.monthBadgeText,
                        billedThisMonthIds.has(selectedRoom.id)
                          ? styles.monthBadgeDoneText
                          : styles.monthBadgeTodoText,
                      ]}
                    >
                      {billedThisMonthIds.has(selectedRoom.id)
                        ? 'Đã chốt tháng này'
                        : 'Chưa chốt'}
                    </Text>
                  </View>
                )}
                <Ionicons name="chevron-down" size={20} color="#64748B" />
              </View>
            </TouchableOpacity>

            {selectedRoom && billedThisMonthIds.has(selectedRoom.id) && (
              <View style={styles.alreadyBilledBanner}>
                <Ionicons name="checkmark-circle" size={16} color="#15803D" />
                <Text style={styles.alreadyBilledText}>
                  Phòng này đã lập hóa đơn trong tháng hiện tại. Hãy kiểm tra
                  tab Hóa đơn trước khi chốt thêm.
                </Text>
              </View>
            )}

            {selectedRoom && (
              <View style={styles.ratesBox}>
                <Text style={styles.ratesTitle}>Đơn giá đang áp dụng:</Text>
                <Text style={styles.ratesText}>
                  Tiền phòng: {Number(selectedRoom.price).toLocaleString('vi-VN')}đ • Điện:{' '}
                  {Number(selectedRoom.elec_price).toLocaleString('vi-VN')}đ/kWh • Nước:{' '}
                  {Number(selectedRoom.water_price).toLocaleString('vi-VN')}đ/m³ • Mạng:{' '}
                  {Number(selectedRoom.internet_price).toLocaleString('vi-VN')}đ
                </Text>
              </View>
            )}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Chỉ số Điện (kWh)</Text>
              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.inputLabel}>Chỉ số cũ (sửa nếu bàn giao)</Text>
                  <TextInput
                    style={styles.input}
                    value={elecOld}
                    onChangeText={(text) => setElecOld(text.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.inputLabel}>Chỉ số mới *</Text>
                  <TextInput
                    style={styles.input}
                    value={elecNew}
                    onChangeText={(text) => setElecNew(text.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    placeholder="Nhập số mới"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>
              <Text style={styles.usageText}>
                Sử dụng: <Text style={styles.usageHighlight}>{eUsage} kWh</Text> (
                {(eUsage * Number(selectedRoom?.elec_price || 0)).toLocaleString('vi-VN')}đ)
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Chỉ số Nước (m³)</Text>
              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.inputLabel}>Chỉ số cũ (sửa nếu bàn giao)</Text>
                  <TextInput
                    style={styles.input}
                    value={waterOld}
                    onChangeText={(text) => setWaterOld(text.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.inputLabel}>Chỉ số mới *</Text>
                  <TextInput
                    style={styles.input}
                    value={waterNew}
                    onChangeText={(text) => setWaterNew(text.replace(/[^0-9.]/g, ''))}
                    keyboardType="numeric"
                    placeholder="Nhập số mới"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>
              <Text style={styles.usageText}>
                Sử dụng: <Text style={styles.usageHighlight}>{wUsage} m³</Text> (
                {(wUsage * Number(selectedRoom?.water_price || 0)).toLocaleString('vi-VN')}đ)
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Ảnh đồng hồ điện nước</Text>
              {imageUri ? (
                <View style={styles.imagePreviewBox}>
                  <Image source={{ uri: imageUri }} style={styles.previewImage} />
                  <TouchableOpacity
                    style={styles.removeImgBtn}
                    onPress={() => setImageUri(null)}
                  >
                    <Ionicons name="close-circle" size={24} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.imgActionRow}>
                  <TouchableOpacity
                    style={styles.imgBtn}
                    onPress={() => pickImage(true)}
                  >
                    <Ionicons name="camera-outline" size={20} color="#1E3A8A" />
                    <Text style={styles.imgBtnText}>Chụp ảnh</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.imgBtn}
                    onPress={() => pickImage(false)}
                  >
                    <Ionicons name="image-outline" size={20} color="#1E3A8A" />
                    <Text style={styles.imgBtnText}>Chọn thư viện</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.totalCard}>
              <Text style={styles.totalLabel}>TỔNG TIỀN HÓA ĐƠN DỰ KIẾN</Text>
              <Text style={styles.totalValue}>
                {totalAmount.toLocaleString('vi-VN')}đ
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.submitBtn, submitting && styles.disabledBtn]}
              onPress={handleCreateInvoice}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="send-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.submitBtnText}>Lưu & Gửi hóa đơn</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      <Modal visible={roomPickerVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn phòng đang thuê</Text>
              <TouchableOpacity onPress={() => setRoomPickerVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {rooms.map((room) => {
                const isBilled = billedThisMonthIds.has(room.id);
                return (
                  <TouchableOpacity
                    key={room.id}
                    style={[
                      styles.roomSelectItem,
                      selectedRoom?.id === room.id && styles.roomSelectItemActive,
                    ]}
                    onPress={() => handleSelectRoom(room)}
                  >
                    <View style={styles.roomSelectInfo}>
                      <Text
                        style={[
                          styles.roomSelectText,
                          selectedRoom?.id === room.id && styles.roomSelectTextActive,
                        ]}
                      >
                        {room.room_name}
                      </Text>
                      <View
                        style={[
                          styles.monthBadge,
                          isBilled ? styles.monthBadgeDone : styles.monthBadgeTodo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.monthBadgeText,
                            isBilled
                              ? styles.monthBadgeDoneText
                              : styles.monthBadgeTodoText,
                          ]}
                        >
                          {isBilled ? 'Đã chốt' : 'Chưa chốt'}
                        </Text>
                      </View>
                    </View>
                    {selectedRoom?.id === room.id && (
                      <Ionicons name="checkmark" size={20} color="#1E3A8A" />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  content: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    marginTop: 40,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginTop: 12 },
  emptyText: { textAlign: 'center', color: '#64748B', fontSize: 14, marginTop: 6 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6 },
  selectRoomBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 10,
  },
  selectRoomLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectRoomRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectRoomText: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  monthBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  monthBadgeDone: { backgroundColor: '#DCFCE7' },
  monthBadgeTodo: { backgroundColor: '#FEF3C7' },
  monthBadgeText: { fontSize: 11, fontWeight: '700' },
  monthBadgeDoneText: { color: '#15803D' },
  monthBadgeTodoText: { color: '#B45309' },
  alreadyBilledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  alreadyBilledText: { flex: 1, fontSize: 12, color: '#166534', lineHeight: 17 },
  roomSelectInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratesBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  ratesTitle: { fontSize: 12, fontWeight: '700', color: '#1E3A8A', marginBottom: 2 },
  ratesText: { fontSize: 12, color: '#3B82F6', lineHeight: 17 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 10 },
  gridRow: { flexDirection: 'row', gap: 10 },
  gridCol: { flex: 1 },
  inputLabel: { fontSize: 12, fontWeight: '600', color: '#64748B', marginBottom: 4 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 15,
    color: '#0F172A',
  },
  disabledInput: { backgroundColor: '#E2E8F0', color: '#64748B' },
  usageText: { fontSize: 12, color: '#64748B', marginTop: 8 },
  usageHighlight: { fontWeight: '700', color: '#1E3A8A' },
  imgActionRow: { flexDirection: 'row', gap: 10 },
  imgBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    backgroundColor: '#EFF6FF',
  },
  imgBtnText: { color: '#1E3A8A', fontWeight: '700', fontSize: 13 },
  imagePreviewBox: { position: 'relative', height: 160, borderRadius: 10, overflow: 'hidden' },
  previewImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  removeImgBtn: { position: 'absolute', top: 8, right: 8 },
  totalCard: {
    backgroundColor: '#1E3A8A',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  totalLabel: { color: '#93C5FD', fontSize: 12, fontWeight: '700', letterSpacing: 0.5 },
  totalValue: { color: '#FFFFFF', fontSize: 26, fontWeight: '800', marginTop: 4 },
  submitBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#059669',
    height: 50,
    borderRadius: 12,
  },
  submitBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  disabledBtn: { opacity: 0.6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 16,
    maxHeight: '60%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  roomSelectItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  roomSelectItemActive: { backgroundColor: '#EFF6FF', paddingHorizontal: 8, borderRadius: 8 },
  roomSelectText: { fontSize: 15, fontWeight: '600', color: '#334155' },
  roomSelectTextActive: { color: '#1E3A8A', fontWeight: '700' },
});