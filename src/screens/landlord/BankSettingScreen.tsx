import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

interface BankSettingScreenProps {
  navigation: any;
}

const POPULAR_BANKS = [
  { code: 'MB', label: 'MB Bank' },
  { code: 'VCB', label: 'Vietcombank' },
  { code: 'TCB', label: 'Techcombank' },
  { code: 'BIDV', label: 'BIDV' },
  { code: 'ICB', label: 'VietinBank' },
  { code: 'ACB', label: 'ACB' },
  { code: 'TPB', label: 'TPBank' },
  { code: 'VPB', label: 'VPBank' },
];

type UserRow = Record<string, any>;

function toAsciiUpper(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

export default function BankSettingScreen({
  navigation,
}: BankSettingScreenProps) {
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [rawUserRow, setRawUserRow] = useState<UserRow | null>(null);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bankCode, setBankCode] = useState('');
  const [bankAccount, setBankAccount] = useState('');

  const [roomStats, setRoomStats] = useState({ total: 0, occupied: 0 });
  const [qrPreviewError, setQrPreviewError] = useState(false);

  const loadAccountData = useCallback(async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) return;

      setUserId(user.id);
      setEmail(user.email || '');

      const [{ data: profile }, { data: rooms }] = await Promise.all([
        supabase.from('users').select('*').eq('id', user.id).maybeSingle(),
        supabase
          .from('rooms')
          .select('id, status')
          .eq('landlord_id', user.id)
          .eq('is_active', true),
      ]);

      if (profile) {
        const row = profile as UserRow;
        setRawUserRow(row);
        setFullName(String(row.full_name ?? ''));
        setPhone(String(row.phone ?? ''));
        setBankCode(
          String(row.bank_code ?? row.bank_name ?? row.bank_id ?? '')
        );
        setBankAccount(
          String(
            row.bank_account ??
              row.account_number ??
              row.bank_account_number ??
              ''
          )
        );
      }

      if (rooms) {
        const occupied = rooms.filter((r) => r.status === 'occupied').length;
        setRoomStats({ total: rooms.length, occupied });
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải thông tin tài khoản';
      Alert.alert('Lỗi tải dữ liệu', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const qrPreviewUrl = useMemo(() => {
    const cleanBank = bankCode.trim().toUpperCase();
    const cleanAcc = bankAccount.trim().replace(/\s+/g, '');
    if (!cleanBank || !cleanAcc) return null;
    const asciiOwner = toAsciiUpper(fullName);
    const ownerParam = asciiOwner
      ? `?accountName=${encodeURIComponent(asciiOwner)}`
      : '';
    return `https://img.vietqr.io/image/${cleanBank}-${cleanAcc}-compact2.png${ownerParam}`;
  }, [bankCode, bankAccount, fullName]);

  useEffect(() => {
    setQrPreviewError(false);
  }, [qrPreviewUrl]);

  const handleSave = async () => {
    if (!userId) return;

    if (!fullName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ và tên chủ trọ.');
      return;
    }

    setSaving(true);
    try {
      const row = rawUserRow || {};
      const cleanBank = bankCode.trim().toUpperCase() || null;
      const cleanAcc = bankAccount.trim().replace(/\s+/g, '') || null;

      const payload: Record<string, any> = {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      };

      if ('bank_code' in row) payload.bank_code = cleanBank;
      if ('bank_name' in row) payload.bank_name = cleanBank;
      if ('bank_id' in row) payload.bank_id = cleanBank;
      if (!('bank_code' in row) && !('bank_name' in row) && !('bank_id' in row)) {
        payload.bank_code = cleanBank;
      }

      if ('bank_account' in row) payload.bank_account = cleanAcc;
      if ('account_number' in row) payload.account_number = cleanAcc;
      if ('bank_account_number' in row) payload.bank_account_number = cleanAcc;
      if (
        !('bank_account' in row) &&
        !('account_number' in row) &&
        !('bank_account_number' in row)
      ) {
        payload.bank_account = cleanAcc;
      }

      const { error } = await supabase
        .from('users')
        .update(payload)
        .eq('id', userId);

      if (error) throw error;

      Alert.alert(
        'Đã lưu thành công',
        'Thông tin liên hệ và cấu hình VietQR của bạn đã được cập nhật.'
      );
      await loadAccountData();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể lưu thay đổi';
      Alert.alert('Lỗi lưu thông tin', message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất khỏi tài khoản?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => {
          supabase.auth.signOut();
        },
      },
    ]);
  };

  const navigateToTab = (tabName: string) => {
    navigation.navigate('LandlordMain', { screen: tabName });
  };

  const hasVietQR = Boolean(bankCode.trim() && bankAccount.trim());

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 32 + insets.bottom }}
      >
        <View style={styles.heroHeader}>
          <View style={styles.profileRow}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person" size={28} color="#1E3A8A" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroName} numberOfLines={1}>
                {fullName.trim() || 'Chủ nhà trọ'}
              </Text>
              <Text style={styles.heroEmail} numberOfLines={1}>
                {email}
              </Text>
              <View style={styles.rolePill}>
                <Ionicons name="shield-checkmark" size={12} color="#1E3A8A" />
                <Text style={styles.rolePillText}>Tài khoản Chủ trọ</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.floatingCard}>
          <View style={styles.floatingCol}>
            <View style={styles.floatingLabelRow}>
              <Ionicons name="business-outline" size={15} color="#1E3A8A" />
              <Text style={styles.floatingLabel}>Quy mô quản lý</Text>
            </View>
            <Text style={styles.floatingValue}>
              {roomStats.occupied}/{roomStats.total} phòng
            </Text>
            <Text style={styles.floatingSub}>Đang cho thuê</Text>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.floatingCol}>
            <View style={styles.floatingLabelRow}>
              <Ionicons name="qr-code-outline" size={15} color="#0F766E" />
              <Text style={styles.floatingLabel}>Thanh toán VietQR</Text>
            </View>
            <Text
              style={[
                styles.floatingValue,
                { color: hasVietQR ? '#059669' : '#D97706' },
              ]}
            >
              {hasVietQR ? bankCode.toUpperCase() : 'Chưa cài đặt'}
            </Text>
            <Text style={styles.floatingSub} numberOfLines={1}>
              {hasVietQR ? bankAccount : 'Nhập STK bên dưới'}
            </Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Tiện ích quản lý</Text>
          <View style={styles.quickGrid}>
            <TouchableOpacity
              style={styles.quickItem}
              onPress={() => navigateToTab('Rooms')}
            >
              <View style={[styles.quickIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="home-outline" size={22} color="#1E3A8A" />
              </View>
              <Text style={styles.quickLabel}>Danh sách phòng</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickItem}
              onPress={() => navigateToTab('RecordMeter')}
            >
              <View style={[styles.quickIconBox, { backgroundColor: '#FEF3C7' }]}>
                <Ionicons name="flash-outline" size={22} color="#D97706" />
              </View>
              <Text style={styles.quickLabel}>Chốt điện nước</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickItem}
              onPress={() => navigateToTab('LandlordBills')}
            >
              <View style={[styles.quickIconBox, { backgroundColor: '#DCFCE7' }]}>
                <Ionicons name="receipt-outline" size={22} color="#059669" />
              </View>
              <Text style={styles.quickLabel}>Hóa đơn tháng</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.quickItem}
              onPress={() => navigateToTab('Stats')}
            >
              <View style={[styles.quickIconBox, { backgroundColor: '#F3E8FF' }]}>
                <Ionicons name="stats-chart-outline" size={22} color="#7C3AED" />
              </View>
              <Text style={styles.quickLabel}>Thống kê thu</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Thông tin liên hệ & VietQR</Text>

          <Text style={styles.label}>Họ tên chủ trọ / Chủ tài khoản *</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Nhập họ và tên chủ trọ"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>
            Số điện thoại liên hệ (hiện ở nút Gọi chủ trọ)
          </Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Nhập số điện thoại"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Ngân hàng nhận tiền (mã VietQR)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.bankChipRow}
          >
            {POPULAR_BANKS.map((bank) => {
              const active = bankCode.trim().toUpperCase() === bank.code;
              return (
                <TouchableOpacity
                  key={bank.code}
                  style={[styles.bankChip, active && styles.bankChipActive]}
                  onPress={() => setBankCode(bank.code)}
                >
                  <Text
                    style={[
                      styles.bankChipText,
                      active && styles.bankChipTextActive,
                    ]}
                  >
                    {bank.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TextInput
            style={styles.input}
            value={bankCode}
            onChangeText={setBankCode}
            autoCapitalize="characters"
            placeholder="VD: MB, VCB, TCB, BIDV..."
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Số tài khoản ngân hàng</Text>
          <TextInput
            style={styles.input}
            value={bankAccount}
            onChangeText={setBankAccount}
            keyboardType="number-pad"
            placeholder="Nhập số tài khoản nhận tiền phòng"
            placeholderTextColor="#94A3B8"
          />

          {qrPreviewUrl && !qrPreviewError && (
            <View style={styles.qrPreviewBox}>
              <Text style={styles.qrPreviewTitle}>Xem trước mã VietQR</Text>
              <Image
                source={{ uri: qrPreviewUrl }}
                style={styles.qrPreviewImage}
                resizeMode="contain"
                onError={() => setQrPreviewError(true)}
              />
            </View>
          )}

          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.disabledBtn]}
            onPress={handleSave}
            disabled={saving}
          >
            <Ionicons name="checkmark-circle-outline" size={19} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>
              {saving ? 'Đang lưu...' : 'Lưu thông tin'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Trợ giúp và Hỗ trợ</Text>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigateToTab('Maintenance')}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="build-outline" size={20} color="#1E3A8A" />
              <Text style={styles.menuText}>Quản lý báo cáo sự cố</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() =>
              Alert.alert(
                'Hướng dẫn nhanh SmartTro',
                '1. Tạo phòng kèm ảnh & giá dịch vụ tại tab Phòng trọ.\n2. Duyệt lịch hẹn xem phòng từ sinh viên và bấm chốt cho thuê để gán vào phòng.\n3. Hàng tháng chốt điện nước, hệ thống tự tạo hóa đơn kèm mã VietQR.'
              )
            }
          >
            <View style={styles.menuLeft}>
              <Ionicons name="help-circle-outline" size={20} color="#1E3A8A" />
              <Text style={styles.menuText}>Hướng dẫn vận hành</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>

          <View style={[styles.menuRow, { borderBottomWidth: 0 }]}>
            <View style={styles.menuLeft}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color="#64748B"
              />
              <Text style={styles.menuText}>Phiên bản ứng dụng</Text>
            </View>
            <Text style={styles.versionText}>SmartTro v1.0</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutBtn}
          activeOpacity={0.85}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={19} color="#DC2626" />
          <Text style={styles.logoutBtnText}>Đăng xuất tài khoản</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
  heroHeader: {
    backgroundColor: '#1E3A8A',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 46,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#93C5FD',
  },
  heroName: { fontSize: 19, fontWeight: '800', color: '#FFFFFF' },
  heroEmail: { fontSize: 12, color: '#BFDBFE', marginTop: 2 },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DBEAFE',
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    marginTop: 6,
  },
  rolePillText: { fontSize: 11, fontWeight: '700', color: '#1E3A8A' },
  floatingCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: -28,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 14,
  },
  floatingCol: { flex: 1, paddingHorizontal: 6 },
  floatingLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  floatingLabel: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  floatingValue: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  floatingSub: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  verticalDivider: { width: 1, backgroundColor: '#E2E8F0', marginVertical: 4 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginBottom: 14,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 12,
  },
  quickGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  quickItem: { flex: 1, alignItems: 'center' },
  quickIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
    lineHeight: 15,
  },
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
  bankChipRow: { gap: 6, marginBottom: 8 },
  bankChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bankChipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  bankChipText: { fontSize: 12, fontWeight: '600', color: '#475569' },
  bankChipTextActive: { color: '#FFFFFF' },
  qrPreviewBox: {
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  qrPreviewTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  qrPreviewImage: { width: 190, height: 190, borderRadius: 8 },
  saveBtn: {
    flexDirection: 'row',
    backgroundColor: '#1E3A8A',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  disabledBtn: { opacity: 0.6 },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  menuText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  versionText: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  logoutBtn: {
    flexDirection: 'row',
    marginHorizontal: 14,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  logoutBtnText: { color: '#DC2626', fontSize: 15, fontWeight: '700' },
});