import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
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
import * as ImagePicker from 'expo-image-picker';
import { resolveRoomImageUrl, supabase, uploadImage } from '../../lib/supabase';

interface Room {
  id: string;
  room_name: string;
  price: number;
  elec_price: number;
  water_price: number;
  internet_price: number;
  status: 'empty' | 'occupied';
  contract_end: string | null;
  deposit: number;
  image_url: string | null;
  address: string | null;
  district: string | null;
  area: number | null;
  description: string | null;
  is_active?: boolean;
}

interface MonthlyRevenuePoint {
  key: string;
  label: string;
  amount: number;
  isCurrent: boolean;
}

interface TenantSummary {
  id: string;
  full_name: string | null;
  phone: string | null;
  room_id: string;
}

type FilterStatus = 'all' | 'empty' | 'occupied';

interface RoomsScreenProps {
  navigation: {
    navigate: (screen: string) => void;
  };
}

const DISTRICT_SUGGESTIONS = [
  'Cầu Giấy',
  'Hà Đông',
  'Hoài Đức',
  'Đống Đa',
  'Nam Từ Liêm',
  'Thanh Xuân',
];

function sanitizeDigits(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

function parseMoney(value: string): number {
  const digits = sanitizeDigits(value);
  return digits ? Number(digits) : 0;
}

function sanitizeDecimal(value: string): string {
  const normalized = value.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = normalized.split('.');
  if (parts.length <= 1) return normalized;
  return `${parts[0]}.${parts.slice(1).join('')}`;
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

function formatMillionShort(amount: number): string {
  if (amount <= 0) return '0đ';
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `${Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',')}tr`;
  }
  return `${Math.round(amount / 1000)}k`;
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function getVietnamYearMonth(date: Date = new Date()) {
  const vnDate = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: vnDate.getUTCFullYear(),
    month: vnDate.getUTCMonth(),
  };
}

function buildEmptySixMonths(): MonthlyRevenuePoint[] {
  const { year, month } = getVietnamYearMonth();
  return Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(Date.UTC(year, month - (5 - idx), 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(
      2,
      '0'
    )}`;
    return {
      key,
      label: `T${d.getUTCMonth() + 1}`,
      amount: 0,
      isCurrent: idx === 5,
    };
  });
}

export default function RoomsScreen({ navigation }: RoomsScreenProps) {
  const insets = useSafeAreaInsets();
  const modalScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [landlordName, setLandlordName] = useState('Chủ trọ');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [tenantsByRoom, setTenantsByRoom] = useState<Record<string, TenantSummary>>({});
  const [monthlyRevenue, setMonthlyRevenue] = useState<MonthlyRevenuePoint[]>(
    buildEmptySixMonths
  );
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [signedImageUrls, setSignedImageUrls] = useState<Record<string, string>>({});
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomName, setRoomName] = useState('');
  const [price, setPrice] = useState('2500000');
  const [elecPrice, setElecPrice] = useState('3500');
  const [waterPrice, setWaterPrice] = useState('25000');
  const [internetPrice, setInternetPrice] = useState('100000');
  const [deposit, setDeposit] = useState('2500000');
  const [contractEnd, setContractEnd] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [district, setDistrict] = useState('');
  const [address, setAddress] = useState('');
  const [area, setArea] = useState('20');
  const [description, setDescription] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const scrollModalToBottom = () => {
    setTimeout(() => {
      modalScrollRef.current?.scrollToEnd({ animated: true });
    }, 120);
  };

  useEffect(() => {
    let active = true;
    const trimmed = imageUrl.trim();
    if (!trimmed) {
      setPreviewImageUrl(null);
      return () => {
        active = false;
      };
    }
    resolveRoomImageUrl(trimmed).then((url) => {
      if (active) {
        setPreviewImageUrl(url);
      }
    });
    return () => {
      active = false;
    };
  }, [imageUrl]);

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

      const [{ data: profile }, { data: allRoomsData, error }] =
        await Promise.all([
          supabase
            .from('users')
            .select('full_name')
            .eq('id', user.id)
            .maybeSingle(),
          supabase
            .from('rooms')
            .select('*')
            .eq('landlord_id', user.id)
            .order('room_name', { ascending: true }),
        ]);

      if (profile?.full_name) {
        setLandlordName(profile.full_name);
      }

      if (error) throw error;

      const allRooms = (allRoomsData ?? []) as Room[];
      const activeRooms = allRooms.filter((r) => r.is_active !== false);
      setRooms(activeRooms);

      const signedPairs = await Promise.all(
        activeRooms.map(async (room) => {
          if (!room.image_url) return null;
          const url = await resolveRoomImageUrl(room.image_url);
          return url ? ([room.id, url] as const) : null;
        })
      );
      const nextSignedMap: Record<string, string> = {};
      signedPairs.forEach((pair) => {
        if (pair) nextSignedMap[pair[0]] = pair[1];
      });
      setSignedImageUrls(nextSignedMap);

      const occupiedIds = activeRooms
        .filter((r) => r.status === 'occupied')
        .map((r) => r.id);
      if (occupiedIds.length > 0) {
        const { data: tenantRows } = await supabase
          .from('users')
          .select('id, full_name, phone, room_id')
          .in('room_id', occupiedIds)
          .eq('role', 'tenant');
        const map: Record<string, TenantSummary> = {};
        (tenantRows ?? []).forEach((t: any) => {
          if (t.room_id) map[String(t.room_id)] = t;
        });
        setTenantsByRoom(map);
      } else {
        setTenantsByRoom({});
      }

      // Tính doanh thu thật 6 tháng gần nhất từ các hóa đơn đã thanh toán
      const buckets = buildEmptySixMonths();
      if (allRooms.length > 0) {
        const { year, month } = getVietnamYearMonth();
        const sixMonthsStart = new Date(
          Date.UTC(year, month - 5, 1) - VN_OFFSET_MS
        ).toISOString();

        const { data: paidInvoices } = await supabase
          .from('invoices')
          .select('total_amount, created_at')
          .in(
            'room_id',
            allRooms.map((r) => r.id)
          )
          .eq('status', 'paid')
          .gte('created_at', sixMonthsStart);

        const bucketMap = new Map(buckets.map((b) => [b.key, b]));
        (paidInvoices ?? []).forEach((inv: any) => {
          const d = new Date(inv.created_at);
          if (Number.isNaN(d.getTime())) return;
          const vn = getVietnamYearMonth(d);
          const key = `${vn.year}-${String(vn.month + 1).padStart(
            2,
            '0'
          )}`;
          const target = bucketMap.get(key);
          if (target) {
            const amount = Number(inv.total_amount ?? 0);
            if (Number.isFinite(amount)) target.amount += amount;
          }
        });
      }
      setMonthlyRevenue(buckets);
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
    setImageUrl('');
    setDistrict('');
    setAddress('');
    setArea('20');
    setDescription('');
    setModalVisible(true);
  };

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setRoomName(room.room_name);
    setPrice(sanitizeDigits(String(Math.round(Number(room.price || 0)))));
    setElecPrice(sanitizeDigits(String(Math.round(Number(room.elec_price || 0)))));
    setWaterPrice(sanitizeDigits(String(Math.round(Number(room.water_price || 0)))));
    setInternetPrice(sanitizeDigits(String(Math.round(Number(room.internet_price || 0)))));
    setDeposit(sanitizeDigits(String(Math.round(Number(room.deposit || 0)))));
    setContractEnd(room.contract_end || '');
    setImageUrl(room.image_url || '');
    setDistrict(room.district || '');
    setAddress(room.address || '');
    setArea(String(room.area ?? 20));
    setDescription(room.description || '');
    setModalVisible(true);
  };

  const handlePickAndUploadImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Cần quyền truy cập ảnh',
        'Vui lòng cấp quyền thư viện ảnh để chọn ảnh phòng trọ.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 10],
      quality: 0.75,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setUploadingImage(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Phiên đăng nhập hết hạn');

      const uploadedPath = await uploadImage(asset.uri, `rooms/${user.id}`);
      if (!uploadedPath) {
        throw new Error(
          'Không thể tải ảnh phòng lên hệ thống. Bạn có thể dán trực tiếp link ảnh ở ô bên dưới.'
        );
      }

      setImageUrl(uploadedPath);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải ảnh lên';
      Alert.alert('Thông báo tải ảnh', message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveRoom = async () => {
    Keyboard.dismiss();
    if (!roomName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên phòng (VD: Phòng 101)');
      return;
    }

    const cleanPrice = parseMoney(price);
    const cleanElecPrice = parseMoney(elecPrice);
    const cleanWaterPrice = parseMoney(waterPrice);
    const cleanInternetPrice = parseMoney(internetPrice);
    const cleanDeposit = parseMoney(deposit);

    if (cleanPrice <= 0) {
      Alert.alert(
        'Giá phòng chưa hợp lệ',
        'Vui lòng nhập giá thuê phòng lớn hơn 0đ (chỉ nhập chữ số, không cần dấu chấm/phẩy).'
      );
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
        Alert.alert(
          'Ngày không hợp lệ',
          'Vui lòng kiểm tra lại ngày hết hạn hợp đồng'
        );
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

      const parsedArea = Number(sanitizeDecimal(area));
      const payload = {
        room_name: roomName.trim(),
        price: cleanPrice,
        elec_price: cleanElecPrice,
        water_price: cleanWaterPrice,
        internet_price: cleanInternetPrice,
        deposit: cleanDeposit,
        contract_end: trimmedDate || null,
        image_url: imageUrl.trim() || null,
        district: district.trim() || null,
        address: address.trim() || null,
        area: Number.isFinite(parsedArea) && parsedArea > 0 ? parsedArea : 20,
        description: description.trim() || null,
      };

      if (editingRoom) {
        const { error } = await supabase
          .from('rooms')
          .update(payload)
          .eq('id', editingRoom.id);

        if (error) throw error;
        setBrokenImages((prev) => ({ ...prev, [editingRoom.id]: false }));
      } else {
        const { error } = await supabase.from('rooms').insert({
          ...payload,
          landlord_id: user.id,
          status: 'empty',
          is_active: true,
        });

        if (error) {
          Alert.alert(
            'Lỗi thêm phòng',
            error.message || 'Không thể thêm phòng mới',
          );
          return;
        }
      }

      setModalVisible(false);
      await fetchRooms();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Có lỗi xảy ra khi lưu thông tin phòng';
      Alert.alert('Lỗi lưu phòng', message);
    } finally {
      setSaving(false);
    }
  };

  const handleCallTenant = (phone: string | null) => {
    const clean = String(phone || '').replace(/\s+/g, '');
    if (!clean) {
      Alert.alert('Chưa có SĐT', 'Sinh viên này chưa cập nhật số điện thoại.');
      return;
    }
    Linking.openURL(`tel:${clean}`).catch(() => {
      Alert.alert('Số điện thoại người thuê', clean);
    });
  };

  const handleCheckoutRoom = (room: Room) => {
    const tenant = tenantsByRoom[room.id];
    const tenantLabel = tenant?.full_name || 'người thuê hiện tại';
    Alert.alert(
      'Xác nhận trả phòng',
      `Kết thúc hợp đồng của ${tenantLabel} tại ${room.room_name}? Phòng sẽ chuyển về trạng thái Đang trống và lịch sử hóa đơn cũ vẫn được giữ nguyên.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Trả phòng',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase.rpc('checkout_room', {
                p_room_id: room.id,
              });
              if (error) throw error;
              await fetchRooms();
              Alert.alert(
                'Đã trả phòng',
                `${room.room_name} đã chuyển về trạng thái Đang trống.`
              );
            } catch (err: unknown) {
              const message =
                err instanceof Error
                  ? err.message
                  : 'Không thể thực hiện trả phòng';
              Alert.alert('Lỗi trả phòng', message);
            }
          },
        },
      ]
    );
  };

  const handleDeactivateRoom = (room: Room) => {
    if (room.status === 'occupied') {
      Alert.alert(
        'Không thể ngừng hoạt động',
        'Phòng đang có người thuê. Vui lòng bấm "Trả phòng" để kết thúc hợp đồng trước.'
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
                err instanceof Error
                  ? err.message
                  : 'Không thể ngừng hoạt động phòng';
              Alert.alert('Lỗi', message);
            }
          },
        },
      ]
    );
  };

  const emptyCount = rooms.filter((r) => r.status === 'empty').length;
  const occupiedCount = rooms.filter((r) => r.status === 'occupied').length;
  const occupancyRate =
    rooms.length > 0 ? Math.round((occupiedCount / rooms.length) * 100) : 0;

  const expectedRevenue = useMemo(
    () =>
      rooms
        .filter((r) => r.status === 'occupied')
        .reduce((sum, r) => sum + Number(r.price || 0), 0),
    [rooms]
  );

  const sixMonthsTotal = useMemo(
    () => monthlyRevenue.reduce((sum, item) => sum + item.amount, 0),
    [monthlyRevenue]
  );

  const maxMonthlyRevenue = useMemo(
    () => Math.max(...monthlyRevenue.map((item) => item.amount), 0),
    [monthlyRevenue]
  );

  const filteredRooms = rooms.filter((r) =>
    filter === 'all' ? true : r.status === filter
  );

  const filterTabs: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: `Tất cả (${rooms.length})` },
    { key: 'empty', label: `Trống (${emptyCount})` },
    { key: 'occupied', label: `Đang thuê (${occupiedCount})` },
  ];

  const renderDashboardHeader = () => (
    <View>
      {/* Banner chào mừng */}
      <View style={styles.welcomeBanner}>
        <View style={styles.bannerLeft}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={22} color="#1E3A8A" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.greetingSub}>Hân hạnh chào đón,</Text>
            <Text style={styles.greetingName} numberOfLines={1}>
              {landlordName}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.vietQrPill}
          onPress={() => navigation.navigate('BankSetting')}
        >
          <Ionicons name="qr-code-outline" size={16} color="#FFFFFF" />
          <Text style={styles.vietQrPillText}>VietQR</Text>
        </TouchableOpacity>
      </View>

      {/* Dãy thẻ KPI màu lướt ngang */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.kpiScroll}
      >
        <View style={[styles.kpiCard, { backgroundColor: '#1E3A8A' }]}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabelLight}>Tổng số phòng</Text>
            <Ionicons name="business-outline" size={18} color="#93C5FD" />
          </View>
          <Text style={styles.kpiValueLight}>{rooms.length}</Text>
          <Text style={styles.kpiSubLight}>Đang quản lý</Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: '#2563EB' }]}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabelLight}>Đang cho thuê</Text>
            <Ionicons name="people-outline" size={18} color="#BFDBFE" />
          </View>
          <Text style={styles.kpiValueLight}>{occupiedCount}</Text>
          <Text style={styles.kpiSubLight}>Lấp đầy {occupancyRate}%</Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: '#F59E0B' }]}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabelLight}>Phòng còn trống</Text>
            <Ionicons name="key-outline" size={18} color="#FEF3C7" />
          </View>
          <Text style={styles.kpiValueLight}>{emptyCount}</Text>
          <Text style={styles.kpiSubLight}>Hiển thị Tìm trọ</Text>
        </View>

        <View style={[styles.kpiCard, { backgroundColor: '#059669' }]}>
          <View style={styles.kpiTop}>
            <Text style={styles.kpiLabelLight}>Tiền phòng/tháng</Text>
            <Ionicons name="cash-outline" size={18} color="#A7F3D0" />
          </View>
          <Text style={styles.kpiValueLight}>
            {formatMillionShort(expectedRevenue)}
          </Text>
          <Text style={styles.kpiSubLight}>Dự kiến thu</Text>
        </View>
      </ScrollView>

      {/* Biểu đồ doanh thu thực tế 6 tháng từ bảng invoices */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text style={styles.chartTitle}>Doanh thu đã thu (6 tháng)</Text>
            <Text style={styles.chartSub}>
              {sixMonthsTotal > 0
                ? `Tổng thu: ${Math.round(sixMonthsTotal).toLocaleString('vi-VN')}đ`
                : 'Chưa có hóa đơn đã thanh toán trong 6 tháng gần đây'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.chartDetailBtn}
            onPress={() => navigation.navigate('Stats')}
          >
            <Text style={styles.chartDetailText}>Chi tiết</Text>
            <Ionicons name="chevron-forward" size={14} color="#1E3A8A" />
          </TouchableOpacity>
        </View>

        <View style={styles.barChartRow}>
          {monthlyRevenue.map((col) => {
            const heightPct =
              maxMonthlyRevenue > 0
                ? Math.max(
                    col.amount > 0 ? 12 : 4,
                    Math.round((col.amount / maxMonthlyRevenue) * 100)
                  )
                : 4;
            return (
              <View key={col.key} style={styles.barCol}>
                <Text
                  style={[
                    styles.barValue,
                    col.isCurrent && col.amount > 0
                      ? { color: '#1E3A8A', fontWeight: '800' }
                      : null,
                  ]}
                >
                  {col.amount > 0 ? formatMillionShort(col.amount) : '0'}
                </Text>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: `${heightPct}%`,
                        backgroundColor:
                          col.amount === 0
                            ? '#CBD5E1'
                            : col.isCurrent
                              ? '#1E3A8A'
                              : '#60A5FA',
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.barLabel,
                    col.isCurrent && { color: '#0F172A', fontWeight: '700' },
                  ]}
                >
                  {col.label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>

      {/* Tiêu đề danh sách & nút Thêm phòng */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Danh sách phòng trọ</Text>
        <TouchableOpacity style={styles.addBtnSmall} onPress={openAddModal}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
          <Text style={styles.addBtnSmallText}>Thêm phòng</Text>
        </TouchableOpacity>
      </View>

      {/* Bộ lọc trạng thái */}
      <View style={styles.filterRow}>
        {filterTabs.map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.filterChip,
              filter === tab.key && styles.filterChipActive,
            ]}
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
    </View>
  );

  if (initialLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredRooms}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderDashboardHeader}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 28 + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1E3A8A']}
          />
        }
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
          const resolvedImageUri =
            signedImageUrls[item.id] ??
            (item.image_url && item.image_url.startsWith('http')
              ? item.image_url
              : null);
          const hasImage = Boolean(resolvedImageUri) && !brokenImages[item.id];
          const roomArea = Number(item.area ?? 20);
          const locationLabel =
            item.district || item.address || 'Chưa cập nhật vị trí';

          return (
            <View style={styles.card}>
              <View style={styles.cardTopSection}>
                <View style={styles.thumbWrap}>
                  {hasImage ? (
                    <Image
                      source={{ uri: resolvedImageUri! }}
                      style={styles.thumbImage}
                      resizeMode="cover"
                      onError={() =>
                        setBrokenImages((prev) => ({
                          ...prev,
                          [item.id]: true,
                        }))
                      }
                    />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons name="home-outline" size={28} color="#1E3A8A" />
                    </View>
                  )}
                  <View style={styles.thumbAreaBadge}>
                    <Text style={styles.thumbAreaText}>{roomArea}m²</Text>
                  </View>
                </View>

                <View style={styles.cardMainInfo}>
                  <Text style={styles.roomTitle} numberOfLines={2}>
                    {item.room_name}
                  </Text>

                  <View style={styles.metaRow}>
                    <Ionicons
                      name="location-outline"
                      size={13}
                      color="#64748B"
                    />
                    <Text style={styles.metaText} numberOfLines={1}>
                      {locationLabel}
                    </Text>
                  </View>

                  <View style={styles.priceRow}>
                    <Text style={styles.priceText}>
                      {Number(item.price).toLocaleString('vi-VN')}đ
                    </Text>
                    <Text style={styles.priceUnit}>/tháng</Text>
                  </View>

                  <View style={styles.badgeRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: isEmpty ? '#DCFCE7' : '#DBEAFE' },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: isEmpty ? '#15803D' : '#1D4ED8',
                        }}
                      >
                        {isEmpty ? 'ĐANG TRỐNG' : 'ĐANG THUÊ'}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <Text style={styles.subRates}>
                Điện {Number(item.elec_price).toLocaleString('vi-VN')}đ • Nước{' '}
                {Number(item.water_price).toLocaleString('vi-VN')}đ • Mạng{' '}
                {Number(item.internet_price).toLocaleString('vi-VN')}đ
              </Text>

              {item.contract_end && (
                <View style={styles.contractRow}>
                  <Ionicons name="calendar-outline" size={14} color="#64748B" />
                  <Text style={styles.contractText}>
                    Hạn HĐ: {item.contract_end}
                  </Text>
                </View>
              )}

              {warning && (
                <View
                  style={[styles.warningBox, { backgroundColor: warning.bg }]}
                >
                  <Ionicons
                    name="alert-circle-outline"
                    size={14}
                    color={warning.color}
                  />
                  <Text
                    style={{
                      color: warning.color,
                      fontWeight: '700',
                      fontSize: 12,
                    }}
                  >
                    {warning.text}
                  </Text>
                </View>
              )}

              {!isEmpty && (
                <View style={styles.tenantBox}>
                  <View style={styles.tenantInfo}>
                    <Ionicons name="person-circle-outline" size={18} color="#1E3A8A" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tenantName} numberOfLines={1}>
                        Đang thuê: {tenantsByRoom[item.id]?.full_name || 'Khách thuê'}
                      </Text>
                      {!!tenantsByRoom[item.id]?.phone && (
                        <Text style={styles.tenantPhone}>
                          SĐT: {tenantsByRoom[item.id].phone}
                        </Text>
                      )}
                    </View>
                  </View>
                  {!!tenantsByRoom[item.id]?.phone && (
                    <TouchableOpacity
                      style={styles.callTenantBtn}
                      onPress={() => handleCallTenant(tenantsByRoom[item.id].phone)}
                    >
                      <Ionicons name="call" size={14} color="#059669" />
                      <Text style={styles.callTenantText}>Gọi</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <View style={styles.cardFooter}>
                {!isEmpty && (
                  <TouchableOpacity
                    style={styles.checkoutBtn}
                    onPress={() => handleCheckoutRoom(item)}
                  >
                    <Ionicons name="log-out-outline" size={15} color="#B45309" />
                    <Text style={styles.checkoutBtnText}>Trả phòng</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => openEditModal(item)}
                >
                  <Ionicons name="create-outline" size={15} color="#1E3A8A" />
                  <Text style={styles.editBtnText}>Chỉnh sửa</Text>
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
                {editingRoom
                  ? `Sửa ${editingRoom.room_name}`
                  : 'Thêm phòng trọ mới'}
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
              <Text style={styles.label}>Hình ảnh phòng trọ</Text>
              {previewImageUrl && (
                <Image
                  source={{ uri: previewImageUrl }}
                  style={styles.previewBanner}
                  resizeMode="cover"
                />
              )}

              <View style={styles.imageActionRow}>
                <TouchableOpacity
                  style={styles.pickImageBtn}
                  onPress={handlePickAndUploadImage}
                  disabled={uploadingImage}
                >
                  {uploadingImage ? (
                    <ActivityIndicator size="small" color="#1E3A8A" />
                  ) : (
                    <>
                      <Ionicons
                        name="images-outline"
                        size={17}
                        color="#1E3A8A"
                      />
                      <Text style={styles.pickImageText}>Chọn ảnh từ máy</Text>
                    </>
                  )}
                </TouchableOpacity>

                {imageUrl.trim().length > 0 && (
                  <TouchableOpacity
                    style={styles.clearImageBtn}
                    onPress={() => setImageUrl('')}
                  >
                    <Ionicons name="trash-outline" size={16} color="#DC2626" />
                  </TouchableOpacity>
                )}
              </View>

              <TextInput
                style={styles.input}
                value={imageUrl}
                onChangeText={setImageUrl}
                placeholder="Hoặc dán link ảnh (https://...)"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
              />

              <View style={styles.gridRow}>
                <View style={{ flex: 2 }}>
                  <Text style={styles.label}>Tên phòng *</Text>
                  <TextInput
                    style={styles.input}
                    value={roomName}
                    onChangeText={setRoomName}
                    placeholder="VD: Phòng 305"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Diện tích (m²)</Text>
                  <TextInput
                    style={styles.input}
                    value={area}
                    onChangeText={(text) => setArea(sanitizeDecimal(text))}
                    keyboardType="numeric"
                    placeholder="20"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              <Text style={styles.label}>Quận / Huyện</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.districtChipsRow}
              >
                {DISTRICT_SUGGESTIONS.map((item) => {
                  const active = district.trim() === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[
                        styles.districtChip,
                        active && styles.districtChipActive,
                      ]}
                      onPress={() => setDistrict(item)}
                    >
                      <Text
                        style={[
                          styles.districtChipText,
                          active && styles.districtChipTextActive,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TextInput
                style={styles.input}
                value={district}
                onChangeText={setDistrict}
                placeholder="VD: Cầu Giấy, Hà Nội"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.label}>Địa chỉ chi tiết</Text>
              <TextInput
                style={styles.input}
                value={address}
                onChangeText={setAddress}
                placeholder="VD: Số 12, ngõ 64 Nguyễn Khánh Toàn, Cầu Giấy"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.label}>Giá thuê phòng (VNĐ/tháng)</Text>
              <TextInput
                style={styles.input}
                value={price}
                onChangeText={(text) => setPrice(sanitizeDigits(text))}
                keyboardType="number-pad"
                placeholder="VD: 2500000"
                placeholderTextColor="#94A3B8"
              />

              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Giá điện (đ/kWh)</Text>
                  <TextInput
                    style={styles.input}
                    value={elecPrice}
                    onChangeText={(text) => setElecPrice(sanitizeDigits(text))}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Giá nước (đ/m³)</Text>
                  <TextInput
                    style={styles.input}
                    value={waterPrice}
                    onChangeText={(text) => setWaterPrice(sanitizeDigits(text))}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              <View style={styles.gridRow}>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Phí Internet (đ)</Text>
                  <TextInput
                    style={styles.input}
                    value={internetPrice}
                    onChangeText={(text) => setInternetPrice(sanitizeDigits(text))}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.gridCol}>
                  <Text style={styles.label}>Tiền đặt cọc (đ)</Text>
                  <TextInput
                    style={styles.input}
                    value={deposit}
                    onChangeText={(text) => setDeposit(sanitizeDigits(text))}
                    onFocus={scrollModalToBottom}
                    keyboardType="number-pad"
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

              <Text style={styles.label}>Mô tả & Tiện ích phòng</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                onFocus={scrollModalToBottom}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                placeholder="VD: Full nội thất, điều hòa, nóng lạnh, gác xép, giờ giấc tự do..."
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
  container: { flex: 1, backgroundColor: '#F1F5F9' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  welcomeBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 8,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  greetingSub: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  greetingName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  vietQrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0F766E',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  vietQrPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  kpiScroll: {
    gap: 10,
    paddingBottom: 4,
    marginBottom: 12,
  },
  kpiCard: {
    width: 146,
    borderRadius: 16,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  kpiLabelLight: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.88)',
  },
  kpiValueLight: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  kpiSubLight: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '500',
  },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  chartSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  chartDetailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  chartDetailText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  barChartRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 112,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barValue: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 4,
    fontWeight: '600',
  },
  barTrack: {
    width: 20,
    height: 68,
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 6,
  },
  barLabel: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  addBtnSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  addBtnSmallText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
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
  emptyBox: { alignItems: 'center', marginTop: 36, paddingHorizontal: 24 },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginTop: 10,
  },
  emptyText: {
    textAlign: 'center',
    color: '#64748B',
    fontSize: 13,
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTopSection: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  thumbWrap: {
    position: 'relative',
  },
  thumbImage: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
  },
  thumbPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  thumbAreaBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  thumbAreaText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  cardMainInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  roomTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  metaText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
  },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 4 },
  priceText: { fontSize: 16, fontWeight: '800', color: '#EA580C' },
  priceUnit: { fontSize: 12, color: '#64748B', marginLeft: 2 },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  subRates: { fontSize: 12, color: '#64748B', marginBottom: 6 },
  contractRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  contractText: { fontSize: 12, color: '#475569' },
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
  tenantBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 8,
  },
  tenantInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tenantName: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  tenantPhone: { fontSize: 11, color: '#64748B', marginTop: 1 },
  callTenantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  callTenantText: { fontSize: 12, fontWeight: '700', color: '#059669' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  checkoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
  },
  checkoutBtnText: { color: '#B45309', fontWeight: '700', fontSize: 12 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  editBtnText: { color: '#1E3A8A', fontWeight: '700', fontSize: 12 },
  delBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  delBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 12 },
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
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  previewBanner: {
    width: '100%',
    height: 140,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: '#E2E8F0',
  },
  imageActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  pickImageBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  pickImageText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  clearImageBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  districtChipsRow: {
    gap: 6,
    marginBottom: 8,
  },
  districtChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  districtChipActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  districtChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  districtChipTextActive: {
    color: '#FFFFFF',
  },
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
  textArea: {
    height: 76,
    paddingTop: 10,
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