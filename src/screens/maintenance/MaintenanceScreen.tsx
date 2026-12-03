import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import { Session } from '@supabase/supabase-js';
import { getImageSignedUrl, supabase, uploadImage } from '../../lib/supabase';

type Role = 'landlord' | 'tenant';
type MaintenanceStatus = 'pending' | 'done';

interface MaintenanceItem {
  id: string;
  room_id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  status: MaintenanceStatus;
  repair_cost: number | null;
  created_at: string;
}

interface RoomOption {
  id: string;
  room_name: string;
  landlord_id?: string;
}

interface MaintenanceScreenProps {
  role: Role;
  session?: Session | null;
}

const COLORS = {
  navy: '#1E3A8A',
  ink: '#0F172A',
  muted: '#64748B',
  bg: '#F8FAFC',
  line: '#E2E8F0',
  orange: '#C2410C',
  green: '#15803D',
  red: '#B91C1C',
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function imageBucketPath(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith('http')) return value;
  const marker = '/storage/v1/object/public/images/';
  const signedMarker = '/storage/v1/object/sign/images/';
  const markerAt = value.indexOf(marker);
  if (markerAt >= 0) return decodeURIComponent(value.slice(markerAt + marker.length).split('?')[0]);
  const signedAt = value.indexOf(signedMarker);
  if (signedAt >= 0) return decodeURIComponent(value.slice(signedAt + signedMarker.length).split('?')[0]);
  return null;
}

function MaintenanceCard({
  item,
  roomName,
  onResolve,
}: {
  item: MaintenanceItem;
  roomName?: string;
  onResolve: (item: MaintenanceItem) => void;
}) {
  const [image, setImage] = useState<string | null>(null);
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  React.useEffect(() => {
    let active = true;
    const path = imageBucketPath(item.image_url);
    if (!path) {
      setImage(item.image_url);
      setImageError(!item.image_url);
      return () => { active = false; };
    }
    setImageLoading(true);
    getImageSignedUrl(path).then((url) => {
      if (active) {
        setImage(url);
        setImageError(!url);
      }
    }).finally(() => {
      if (active) setImageLoading(false);
    });
    return () => { active = false; };
  }, [item.image_url]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeading}>
        <View style={styles.cardHeadingText}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardMeta}>{roomName ? `${roomName} · ` : ''}{new Date(item.created_at).toLocaleDateString('vi-VN')}</Text>
        </View>
        <View style={[styles.statusChip, item.status === 'done' ? styles.doneChip : styles.pendingChip]}>
          <Text style={[styles.statusText, item.status === 'done' ? styles.doneText : styles.pendingText]}>
            {item.status === 'done' ? 'Đã hoàn thành' : 'Đang chờ'}
          </Text>
        </View>
      </View>
      {!!item.description && <Text style={styles.description}>{item.description}</Text>}
      {!!item.image_url && (
        imageLoading ? <ActivityIndicator style={styles.photoLoading} color={COLORS.navy} /> :
          image && !imageError ? <Image source={{ uri: image }} style={styles.photo} resizeMode="cover" /> :
            <Text style={styles.imageError}>Không tải được ảnh đính kèm.</Text>
      )}
      {item.status === 'done' ? (
        <Text style={styles.costLabel}>Chi phí sửa chữa: {Number(item.repair_cost || 0).toLocaleString('vi-VN')} đ</Text>
      ) : (
        <TouchableOpacity style={styles.resolveButton} onPress={() => onResolve(item)} accessibilityRole="button">
          <Text style={styles.resolveButtonText}>Cập nhật xử lý</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function MaintenanceScreen({ role, session: providedSession }: MaintenanceScreenProps) {
  const [session, setSession] = useState<Session | null>(providedSession ?? null);
  const [tenantRoomId, setTenantRoomId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [roomNames, setRoomNames] = useState<Record<string, string>>({});
  const [items, setItems] = useState<MaintenanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const [resolveItem, setResolveItem] = useState<MaintenanceItem | null>(null);
  const [repairCost, setRepairCost] = useState('0');

  const loadData = useCallback(async () => {
    try {
      let currentSession = session;
      if (!currentSession) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        currentSession = data.session;
        setSession(currentSession);
      }
      const user = currentSession?.user;
      if (!user) throw new Error('Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.');

      if (role === 'tenant') {
        const { data: profile, error: profileError } = await supabase
          .from('users').select('room_id').eq('id', user.id).maybeSingle();
        if (profileError) throw profileError;
        const roomId = profile?.room_id ?? null;
        setTenantRoomId(roomId);
        if (!roomId) {
          setRooms([]);
          setItems([]);
          setRoomNames({});
          return;
        }
        const { data, error } = await supabase.from('maintenance').select('*')
          .eq('room_id', roomId).order('created_at', { ascending: false });
        if (error) throw error;
        setItems((data ?? []) as MaintenanceItem[]);
        const { data: room, error: roomError } = await supabase.from('rooms')
          .select('id, room_name').eq('id', roomId).maybeSingle();
        if (roomError) throw roomError;
        setRoomNames(room ? { [room.id]: room.room_name } : {});
        return;
      }

      const { data: landlordRooms, error: roomsError } = await supabase
        .from('rooms').select('id, room_name, landlord_id').eq('landlord_id', user.id)
        .order('room_name', { ascending: true });
      if (roomsError) throw roomsError;
      const ownedRooms = (landlordRooms ?? []) as RoomOption[];
      setRooms(ownedRooms);
      setRoomNames(Object.fromEntries(ownedRooms.map((room) => [room.id, room.room_name])));
      if (!ownedRooms.length) {
        setItems([]);
        return;
      }
      const { data, error } = await supabase.from('maintenance').select('*')
        .in('room_id', ownedRooms.map((room) => room.id))
        .order('created_at', { ascending: false });
      if (error) throw error;
      setItems((data ?? []) as MaintenanceItem[]);
    } catch (error: unknown) {
      Alert.alert('Không tải được báo cáo sự cố', errorMessage(error, 'Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  }, [role, session]);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const onRefresh = async () => {
    setRefreshing(true);
    try { await loadData(); } finally { setRefreshing(false); }
  };

  const pickPhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Cần quyền truy cập ảnh', 'Hãy cho phép truy cập thư viện ảnh để đính kèm hình chỗ hỏng.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.6,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setPhotoUri(asset.uri);
      setPhotoName(asset.fileName || 'Ảnh hiện trường');
    } catch (error: unknown) {
      Alert.alert('Không chọn được ảnh', errorMessage(error, 'Vui lòng thử lại.'));
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Cần quyền dùng camera', 'Hãy cho phép dùng camera để chụp ảnh chỗ hỏng.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.6,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setPhotoUri(asset.uri);
      setPhotoName(asset.fileName || 'Ảnh hiện trường');
    } catch (error: unknown) {
      Alert.alert('Không chụp được ảnh', errorMessage(error, 'Vui lòng thử lại.'));
    }
  };

  const submitReport = async () => {
    if (!session?.user) {
      Alert.alert('Phiên đăng nhập hết hạn', 'Hãy đăng nhập lại rồi gửi báo cáo.');
      return;
    }
    if (!tenantRoomId) {
      Alert.alert('Chưa tham gia phòng', 'Hãy liên kết tài khoản với phòng trọ trước khi gửi báo cáo.');
      return;
    }
    if (!title.trim()) {
      Alert.alert('Thiếu tiêu đề', 'Hãy nhập nội dung ngắn gọn về chỗ hỏng.');
      return;
    }
    setSaving(true);
    try {
      let imagePath: string | null = null;
      if (photoUri) {
        imagePath = await uploadImage(photoUri, `maintenance/${session.user.id}`);
        if (!imagePath) throw new Error('Tải ảnh lên không thành công. Hãy thử chọn ảnh khác hoặc gửi lại.');
      }
      const { error } = await supabase.from('maintenance').insert({
        room_id: tenantRoomId,
        title: title.trim(),
        description: description.trim() || null,
        image_url: imagePath,
        status: 'pending',
        repair_cost: 0,
      });
      if (error) throw error;
      setTitle('');
      setDescription('');
      setPhotoUri(null);
      setPhotoName(null);
      Alert.alert('Đã gửi báo cáo', 'Chủ trọ đã nhận được yêu cầu sửa chữa.');
      await loadData();
    } catch (error: unknown) {
      Alert.alert('Gửi báo cáo chưa thành công', errorMessage(error, 'Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  const completeReport = async () => {
    if (!resolveItem || !session?.user) return;
    const cost = Number(repairCost.trim());
    if (!Number.isFinite(cost) || cost < 0) {
      Alert.alert('Chi phí chưa hợp lệ', 'Nhập số tiền bằng 0 hoặc lớn hơn.');
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.from('maintenance')
        .update({ status: 'done', repair_cost: cost })
        .eq('id', resolveItem.id).eq('status', 'pending');
      if (updateError) throw updateError;

      setResolveItem(null);
      try {
        const { data: tenantProfile, error: tenantError } = await supabase.from('users')
          .select('id').eq('room_id', resolveItem.room_id).eq('role', 'tenant').maybeSingle();
        if (tenantError) throw tenantError;
        if (!tenantProfile) throw new Error('Không tìm thấy tài khoản người thuê trong phòng.');
        const { error: notificationError } = await supabase.from('notifications').insert({
          user_id: tenantProfile.id,
          title: 'Yêu cầu sửa chữa đã hoàn thành',
          content: `${roomNames[resolveItem.room_id] || 'Phòng của bạn'}: ${resolveItem.title}. Chi phí sửa chữa ${cost.toLocaleString('vi-VN')} đ.`,
        });
        if (notificationError) throw notificationError;
        Alert.alert('Đã hoàn thành', 'Đã cập nhật chi phí sửa chữa và gửi thông báo cho người thuê.');
      } catch (notificationFailure: unknown) {
        Alert.alert('Đã cập nhật sự cố', `Trạng thái và chi phí đã lưu, nhưng chưa gửi được thông báo: ${errorMessage(notificationFailure, 'Lỗi không xác định')}`);
      }
      await loadData();
    } catch (error: unknown) {
      Alert.alert('Chưa cập nhật được sự cố', errorMessage(error, 'Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  const renderTenantForm = () => (
    <View style={styles.formCard}>
      <Text style={styles.sectionTitle}>Gửi yêu cầu sửa chữa</Text>
      <Text style={styles.helpText}>Mô tả sự cố và đính kèm ảnh để chủ trọ kiểm tra.</Text>
      <Text style={styles.label}>Tiêu đề sự cố *</Text>
      <TextInput
        style={styles.input}
        placeholder="Ví dụ: Vòi nước bị rò"
        value={title}
        onChangeText={setTitle}
        maxLength={100}
      />
      <Text style={styles.label}>Mô tả</Text>
      <TextInput
        style={[styles.input, styles.multilineInput]}
        placeholder="Mô tả vị trí và tình trạng hỏng"
        value={description}
        onChangeText={setDescription}
        multiline
        textAlignVertical="top"
        maxLength={1000}
      />
      <View style={styles.photoActions}>
        <TouchableOpacity style={[styles.photoButton, styles.photoAction]} onPress={pickPhoto} accessibilityRole="button">
          <Text style={styles.photoButtonText}>{photoName ? 'Chọn ảnh khác' : 'Chọn từ thư viện'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.photoButton, styles.photoAction]} onPress={takePhoto} accessibilityRole="button">
          <Text style={styles.photoButtonText}>Chụp ảnh</Text>
        </TouchableOpacity>
      </View>
      {photoUri && <Image source={{ uri: photoUri }} style={styles.photo} resizeMode="cover" />}
      <TouchableOpacity
        style={[styles.primaryButton, saving && styles.disabledButton]}
        onPress={submitReport}
        disabled={saving}
        accessibilityRole="button"
      >
        {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryButtonText}>Gửi báo cáo</Text>}
      </TouchableOpacity>
    </View>
  );

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.navy} /></View>;

  const pending = items.filter((item) => item.status === 'pending');
  const done = items.filter((item) => item.status === 'done');

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {role === 'tenant' ? (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={<>{!tenantRoomId ? <View style={styles.notice}><Text style={styles.noticeText}>Tài khoản chưa được liên kết với phòng trọ.</Text></View> : renderTenantForm()}<Text style={styles.sectionTitle}>Yêu cầu của bạn</Text></>}
          ListEmptyComponent={<Text style={styles.emptyText}>{tenantRoomId ? 'Bạn chưa gửi yêu cầu sửa chữa nào.' : 'Tham gia phòng để sử dụng chức năng này.'}</Text>}
          renderItem={({ item }) => <MaintenanceCard item={item} roomName={roomNames[item.room_id]} onResolve={() => undefined} />}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={<View><Text style={styles.pageTitle}>Báo cáo sự cố</Text><Text style={styles.helpText}>{pending.length} đang chờ · {done.length} đã hoàn thành</Text></View>}
          ListEmptyComponent={<Text style={styles.emptyText}>{rooms.length ? 'Chưa có báo cáo sự cố.' : 'Bạn chưa có phòng trọ nào.'}</Text>}
          renderItem={({ item }) => <MaintenanceCard item={item} roomName={roomNames[item.room_id]} onResolve={(selected) => { setRepairCost(String(selected.repair_cost || 0)); setResolveItem(selected); }} />}
        />
      )}

      <Modal visible={!!resolveItem} transparent animationType="fade" onRequestClose={() => setResolveItem(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Hoàn thành sửa chữa</Text>
            <Text style={styles.helpText}>{resolveItem?.title}{resolveItem ? ` · ${roomNames[resolveItem.room_id] || ''}` : ''}</Text>
            <Text style={styles.label}>Chi phí sửa chữa (đ)</Text>
            <TextInput
              style={styles.input}
              value={repairCost}
              onChangeText={(value) => setRepairCost(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="0"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setResolveItem(null)} disabled={saving}>
                <Text style={styles.cancelButtonText}>Để sau</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.primaryButton, styles.modalPrimary, saving && styles.disabledButton]} onPress={completeReport} disabled={saving}>
                {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryButtonText}>Đã hoàn thành</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg },
  listContent: { padding: 16, paddingBottom: 30, flexGrow: 1 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: COLORS.ink, marginBottom: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, marginBottom: 6 },
  helpText: { color: COLORS.muted, fontSize: 13, lineHeight: 19, marginBottom: 14 },
  formCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: COLORS.line },
  label: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: COLORS.ink, marginBottom: 13 },
  multilineInput: { minHeight: 92 },
  photoButton: { borderWidth: 1, borderColor: COLORS.navy, borderRadius: 9, padding: 12, alignItems: 'center', marginBottom: 12 },
  photoActions: { flexDirection: 'row', gap: 8 },
  photoAction: { flex: 1 },
  photoButtonText: { color: COLORS.navy, fontWeight: '700' },
  photo: { width: '100%', height: 190, borderRadius: 9, backgroundColor: '#E2E8F0', marginBottom: 12 },
  photoLoading: { height: 100 },
  imageError: { color: COLORS.muted, fontSize: 13, marginVertical: 8 },
  primaryButton: { backgroundColor: COLORS.navy, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 9, alignItems: 'center', justifyContent: 'center', minHeight: 46 },
  primaryButtonText: { color: '#FFF', fontWeight: '800', fontSize: 15 },
  disabledButton: { opacity: 0.6 },
  card: { backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, padding: 14, marginTop: 12 },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardHeadingText: { flex: 1 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.ink },
  cardMeta: { fontSize: 12, color: COLORS.muted, marginTop: 4 },
  statusChip: { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
  pendingChip: { backgroundColor: '#FFEDD5' },
  doneChip: { backgroundColor: '#DCFCE7' },
  statusText: { fontSize: 11, fontWeight: '800' },
  pendingText: { color: COLORS.orange },
  doneText: { color: COLORS.green },
  description: { fontSize: 14, color: '#334155', lineHeight: 20, marginTop: 10 },
  resolveButton: { alignSelf: 'flex-start', marginTop: 12, backgroundColor: '#E0E7FF', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  resolveButtonText: { color: COLORS.navy, fontWeight: '800' },
  costLabel: { marginTop: 11, color: COLORS.green, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: COLORS.muted, paddingVertical: 28 },
  notice: { borderRadius: 10, padding: 12, backgroundColor: '#FEF3C7', marginBottom: 16 },
  noticeText: { color: '#92400E', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: '#FFF', borderRadius: 14, padding: 18 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  cancelButton: { minHeight: 46, paddingHorizontal: 15, justifyContent: 'center', backgroundColor: '#E2E8F0', borderRadius: 9 },
  cancelButtonText: { color: '#334155', fontWeight: '700' },
  modalPrimary: { flexGrow: 1 },
});
