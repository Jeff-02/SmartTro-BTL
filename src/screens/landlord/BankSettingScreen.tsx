import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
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

const BANKS = ['MB', 'VCB', 'TCB', 'BIDV', 'ACB', 'VPB', 'TPB'] as const;

export default function BankSettingScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bankCode, setBankCode] = useState<string>('MB');
  const [bankAccount, setBankAccount] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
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

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      try {
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError) throw userError;
        if (!user) return;

        const { data, error } = await supabase
          .from('users')
          .select('full_name, phone, bank_code, bank_account')
          .eq('id', user.id)
          .single();

        if (error) throw error;

        if (isMounted && data) {
          setFullName(data.full_name ?? '');
          setPhone(data.phone ?? '');
          setBankCode(data.bank_code ?? 'MB');
          setBankAccount(data.bank_account ?? '');
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : 'Không thể tải thông tin tài khoản';
        if (isMounted) {
          Alert.alert('Lỗi tải dữ liệu', message);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadProfile();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSave = async () => {
    Keyboard.dismiss();
    if (!fullName.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ tên chủ trọ');
      return;
    }
    if (!bankAccount.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập số tài khoản ngân hàng');
      return;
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

      const { error } = await supabase
        .from('users')
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          bank_code: bankCode.trim().toUpperCase(),
          bank_account: bankAccount.trim(),
        })
        .eq('id', user.id);

      if (error) throw error;

      Alert.alert('Thành công', 'Đã cập nhật thông tin nhận tiền VietQR');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Không thể lưu thông tin ngân hàng';
      Alert.alert('Lỗi lưu thông tin', message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Đăng xuất thất bại';
      Alert.alert('Lỗi', message);
    }
  };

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
        ref={scrollRef}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom:
              28 +
              Math.max(insets.bottom, 24) +
              (Platform.OS === 'android' ? keyboardHeight : 0),
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Thẻ xem trước VietQR */}
        <View style={styles.previewCard}>
          <View style={styles.previewTop}>
            <View style={styles.bankPill}>
              <Text style={styles.bankPillText}>{bankCode}</Text>
            </View>
            <View style={styles.qrBadge}>
              <Ionicons name="qr-code" size={16} color="#93C5FD" />
              <Text style={styles.qrBadgeText}>VietQR Ready</Text>
            </View>
          </View>

          <Text style={styles.previewAccount}>
            {bankAccount.trim() || '•••• •••• ••••'}
          </Text>
          <Text style={styles.previewName}>
            {(fullName.trim() || 'CHỦ TÀI KHOẢN').toUpperCase()}
          </Text>
        </View>

        {/* Card thông tin Chủ trọ */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Thông tin Chủ trọ</Text>

          <Text style={styles.label}>Họ và tên</Text>
          <View style={styles.inputBox}>
            <Ionicons name="person-outline" size={18} color="#64748B" />
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nguyễn Văn A"
              placeholderTextColor="#94A3B8"
            />
          </View>

          <Text style={styles.label}>Số điện thoại liên hệ</Text>
          <View style={[styles.inputBox, { marginBottom: 0 }]}>
            <Ionicons name="call-outline" size={18} color="#64748B" />
            <TextInput
              style={styles.input}
              value={phone}
              onChangeText={setPhone}
              placeholder="09xxxxxxxx"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
            />
          </View>
        </View>

        {/* Card cấu hình ngân hàng */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tài khoản nhận tiền (VietQR)</Text>

          <Text style={styles.label}>Chọn ngân hàng</Text>
          <View style={styles.bankGrid}>
            {BANKS.map((code) => {
              const active = bankCode === code;
              return (
                <TouchableOpacity
                  key={code}
                  style={[styles.bankChip, active && styles.bankChipActive]}
                  onPress={() => setBankCode(code)}
                >
                  {active && (
                    <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
                  )}
                  <Text
                    style={[
                      styles.bankChipText,
                      active && styles.bankChipTextActive,
                    ]}
                  >
                    {code}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Số tài khoản ngân hàng</Text>
          <View style={[styles.inputBox, { marginBottom: 0 }]}>
            <Ionicons name="card-outline" size={18} color="#64748B" />
            <TextInput
              style={styles.input}
              value={bankAccount}
              onChangeText={setBankAccount}
              onFocus={scrollToBottom}
              placeholder="Nhập chính xác số tài khoản"
              placeholderTextColor="#94A3B8"
              keyboardType="number-pad"
            />
          </View>
        </View>

        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.disabledBtn]}
          onPress={handleSave}
          disabled={saving}
        >
          <Ionicons name="save-outline" size={19} color="#FFFFFF" />
          <Text style={styles.saveBtnText}>
            {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={19} color="#DC2626" />
          <Text style={styles.logoutBtnText}>Đăng xuất tài khoản</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F5F9' },
  content: { padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F1F5F9' },
  previewCard: {
    backgroundColor: '#1E3A8A',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 5,
  },
  previewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  bankPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  bankPillText: { fontWeight: '800', fontSize: 13, color: '#1E3A8A' },
  qrBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  qrBadgeText: { color: '#DBEAFE', fontSize: 12, fontWeight: '600' },
  previewAccount: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  previewName: { color: '#BFDBFE', fontSize: 13, fontWeight: '600', letterSpacing: 0.5 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 46,
    marginBottom: 14,
    gap: 10,
  },
  input: { flex: 1, fontSize: 15, color: '#0F172A' },
  bankGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  bankChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  bankChipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  bankChipText: { fontWeight: '700', fontSize: 13, color: '#334155' },
  bankChipTextActive: { color: '#FFFFFF' },
  saveBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E3A8A',
    height: 50,
    borderRadius: 12,
    marginTop: 4,
  },
  disabledBtn: { opacity: 0.6 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  logoutBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 15 },
});