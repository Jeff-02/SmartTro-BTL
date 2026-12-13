import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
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

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'landlord' | 'tenant'>('tenant');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr) throw userErr;
      if (!user) return;

      setEmail(user.email || '');

      const { data, error } = await supabase
        .from('users')
        .select('full_name, phone, role')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setFullName(data.full_name || '');
        setPhone(data.phone || '');
        setRole((data.role as 'landlord' | 'tenant') || 'tenant');
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không tải được hồ sơ cá nhân';
      Alert.alert('Lỗi', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadProfile();
  };

  const handleSaveProfile = async () => {
    Keyboard.dismiss();
    const cleanName = fullName.trim();
    const cleanPhone = phone.replace(/[\s.-]/g, '').trim();

    if (!cleanName) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ và tên.');
      return;
    }

    if (cleanPhone && !/^(0|\+84)[0-9]{8,10}$/.test(cleanPhone)) {
      Alert.alert(
        'Số điện thoại chưa đúng',
        'Vui lòng nhập số điện thoại Việt Nam hợp lệ (VD: 0912345678).',
      );
      return;
    }

    setSavingProfile(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Phiên đăng nhập hết hạn');

      const { error } = await supabase
        .from('users')
        .update({
          full_name: cleanName,
          phone: cleanPhone || null,
        })
        .eq('id', user.id);
      if (error) throw error;

      await supabase.auth.updateUser({
        data: { full_name: cleanName, phone: cleanPhone || null },
      });

      setPhone(cleanPhone);
      Alert.alert('Đã lưu', 'Thông tin hồ sơ cá nhân đã được cập nhật.');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ';
      Alert.alert('Lỗi', msg);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async () => {
    Keyboard.dismiss();
    if (!newPassword.trim() || newPassword.length < 6) {
      Alert.alert(
        'Mật khẩu quá ngắn',
        'Mật khẩu mới phải có ít nhất 6 ký tự.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(
        'Mật khẩu không khớp',
        'Xác nhận mật khẩu mới chưa khớp với mật khẩu vừa nhập.',
      );
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) throw error;

      setNewPassword('');
      setConfirmPassword('');
      Alert.alert('Thành công', 'Mật khẩu của bạn đã được thay đổi.');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể đổi mật khẩu';
      Alert.alert('Lỗi', msg);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Đăng xuất',
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đăng xuất',
          style: 'destructive',
          onPress: async () => {
            setSigningOut(true);
            try {
              const { error } = await supabase.auth.signOut();
              if (error) throw error;
            } catch (err: unknown) {
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Không thể đăng xuất, vui lòng thử lại';
              Alert.alert('Lỗi đăng xuất', msg);
            } finally {
              setSigningOut(false);
            }
          },
        },
      ],
    );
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
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 32 + insets.bottom },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1E3A8A']}
          />
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerCard}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={30} color="#1E3A8A" />
          </View>
          <Text style={styles.headerName}>{fullName || 'Người dùng SmartTro'}</Text>
          <Text style={styles.headerEmail}>{email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>
              {role === 'landlord' ? 'Chủ nhà trọ' : 'Sinh viên / Người thuê'}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Thông tin liên hệ</Text>

          <Text style={styles.label}>Họ và tên</Text>
          <TextInput
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="Nhập họ và tên"
            placeholderTextColor="#94A3B8"
          />

          <Text style={styles.label}>Số điện thoại</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Nhập số điện thoại liên hệ"
            placeholderTextColor="#94A3B8"
          />

          <TouchableOpacity
            style={[styles.primaryBtn, savingProfile && styles.disabled]}
            onPress={handleSaveProfile}
            disabled={savingProfile}
          >
            {savingProfile ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Lưu thông tin</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Đổi mật khẩu</Text>

          <Text style={styles.label}>Mật khẩu mới</Text>
          <View style={styles.passRow}>
            <TextInput
              style={styles.passInput}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry={!showPassword}
              placeholder="Tối thiểu 6 ký tự"
              placeholderTextColor="#94A3B8"
            />
            <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Xác nhận mật khẩu mới</Text>
          <TextInput
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showPassword}
            placeholder="Nhập lại mật khẩu mới"
            placeholderTextColor="#94A3B8"
          />

          <TouchableOpacity
            style={[styles.secondaryBtn, savingPassword && styles.disabled]}
            onPress={handleChangePassword}
            disabled={savingPassword}
          >
            {savingPassword ? (
              <ActivityIndicator color="#1E3A8A" />
            ) : (
              <Text style={styles.secondaryBtnText}>Cập nhật mật khẩu</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.logoutBtn, signingOut && styles.disabled]}
          onPress={handleSignOut}
          disabled={signingOut}
        >
          {signingOut ? (
            <ActivityIndicator color="#DC2626" />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
              <Text style={styles.logoutBtnText}>Đăng xuất tài khoản</Text>
            </>
          )}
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
  content: { padding: 14 },
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerName: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  headerEmail: { fontSize: 13, color: '#64748B', marginTop: 2 },
  roleBadge: {
    marginTop: 8,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleText: { fontSize: 12, fontWeight: '700', color: '#1E3A8A' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 10,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
    marginTop: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: '#0F172A',
  },
  passRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  passInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  primaryBtn: {
    backgroundColor: '#1E3A8A',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 14,
  },
  secondaryBtnText: { color: '#1E3A8A', fontSize: 15, fontWeight: '700' },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    height: 48,
    borderRadius: 14,
    marginTop: 2,
  },
  logoutBtnText: { color: '#DC2626', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.6 },
});