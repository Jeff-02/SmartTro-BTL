import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { supabase } from '../../lib/supabase';

const BANKS = ['MB', 'VCB', 'TCB', 'BIDV', 'ACB', 'VPB', 'TPB'] as const;

export default function BankSettingScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bankCode, setBankCode] = useState<string>('MB');
  const [bankAccount, setBankAccount] = useState('');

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
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.sectionTitle}>Thông tin Chủ trọ</Text>
      <Text style={styles.label}>Họ và tên</Text>
      <TextInput
        style={styles.input}
        value={fullName}
        onChangeText={setFullName}
        placeholder="Nguyễn Văn A"
      />

      <Text style={styles.label}>Số điện thoại liên hệ</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={setPhone}
        placeholder="09xxxxxxxx"
        keyboardType="phone-pad"
      />

      <Text style={[styles.sectionTitle, styles.sectionSpacing]}>
        Tài khoản nhận tiền (VietQR)
      </Text>
      <Text style={styles.label}>Chọn ngân hàng</Text>
      <View style={styles.bankGrid}>
        {BANKS.map((code) => (
          <TouchableOpacity
            key={code}
            style={[styles.bankChip, bankCode === code && styles.bankChipActive]}
            onPress={() => setBankCode(code)}
          >
            <Text
              style={[
                styles.bankChipText,
                bankCode === code && styles.bankChipTextActive,
              ]}
            >
              {code}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Số tài khoản ngân hàng</Text>
      <TextInput
        style={styles.input}
        value={bankAccount}
        onChangeText={setBankAccount}
        placeholder="Nhập chính xác số tài khoản"
        keyboardType="number-pad"
      />

      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.disabledBtn]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={styles.saveBtnText}>
          {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutBtnText}>Đăng xuất tài khoản</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E3A8A', marginBottom: 10 },
  sectionSpacing: { marginTop: 16 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6 },
  input: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
    fontSize: 15,
  },
  bankGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  bankChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFF',
  },
  bankChipActive: { backgroundColor: '#1E3A8A', borderColor: '#1E3A8A' },
  bankChipText: { fontWeight: '600', color: '#334155' },
  bankChipTextActive: { color: '#FFF' },
  saveBtn: {
    backgroundColor: '#1E3A8A',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  disabledBtn: { opacity: 0.6 },
  saveBtnText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  logoutBtn: {
    marginTop: 20,
    padding: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#DC2626',
    alignItems: 'center',
  },
  logoutBtnText: { color: '#DC2626', fontWeight: '700', fontSize: 15 },
});