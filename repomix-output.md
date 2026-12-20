This file is a merged representation of the entire codebase, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of the entire repository's contents.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
assets/
  android-icon-background.png
  android-icon-foreground.png
  android-icon-monochrome.png
  favicon.png
  icon.png
  splash-icon.png
src/
  lib/
    appointments.ts
    supabase.ts
  navigation/
    AppNavigator.tsx
  screens/
    auth/
      LoginScreen.tsx
      RegisterScreen.tsx
      WelcomeScreen.tsx
    landlord/
      BankSettingScreen.tsx
      LandlordAppointmentsScreen.tsx
      LandlordBillsScreen.tsx
      LandlordReviewsScreen.tsx
      RecordMeterScreen.tsx
      RoomsScreen.tsx
      StatsScreen.tsx
    maintenance/
      MaintenanceScreen.tsx
    notifications/
      NotificationsScreen.tsx
    profile/
      ProfileScreen.tsx
    tenant/
      FindRoomsScreen.tsx
      InvoiceDetailScreen.tsx
      TenantHomeScreen.tsx
.env.example
.gitignore
AGENTS.md
app.json
App.tsx
index.ts
LICENSE
package.json
supabase_appointments.sql
supabase_improvements.sql
tsconfig.json
````

# Files

## File: src/lib/appointments.ts
````typescript
export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export interface ViewingAppointment {
  id: string;
  room_id: string;
  landlord_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  scheduled_date: string;
  scheduled_time: string;
  note: string | null;
  status: AppointmentStatus;
  landlord_note: string | null;
  created_at: string;
}

export const APPOINTMENT_TIME_SLOTS = [
  '09:00',
  '10:30',
  '14:00',
  '16:00',
  '18:30',
  '20:00',
];

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateVN(dateStr: string): string {
  if (!dateStr) return '';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getUpcomingDateOptions(): {
  value: string;
  label: string;
  subLabel: string;
}[] {
  const today = new Date();
  const labels = ['Hôm nay', 'Ngày mai', 'Ngày kia'];
  return Array.from({ length: 4 }, (_, idx) => {
    const d = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + idx,
    );
    const value = formatLocalIsoDate(d);
    const subLabel = `${String(d.getDate()).padStart(2, '0')}/${String(
      d.getMonth() + 1,
    ).padStart(2, '0')}`;
    return {
      value,
      label: labels[idx] || subLabel,
      subLabel,
    };
  });
}

export function isValidFutureOrTodayDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return false;
  }
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return parsed.getTime() >= todayStart.getTime();
}

export function isValidTimeText(timeStr: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr.trim());
}

export function getAppointmentStatusMeta(status: AppointmentStatus): {
  label: string;
  bg: string;
  color: string;
} {
  switch (status) {
    case 'confirmed':
      return { label: 'Đã xác nhận', bg: '#DCFCE7', color: '#15803D' };
    case 'rejected':
      return { label: 'Chủ trọ từ chối', bg: '#FEE2E2', color: '#DC2626' };
    case 'cancelled':
      return { label: 'Đã hủy', bg: '#F1F5F9', color: '#64748B' };
    case 'completed':
      return { label: 'Đã thuê phòng', bg: '#DBEAFE', color: '#1D4ED8' };
    default:
      return { label: 'Chờ xác nhận', bg: '#FEF3C7', color: '#D97706' };
  }
}
````

## File: src/lib/supabase.ts
````typescript
import 'react-native-url-polyfill/auto';

import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// 1. Lấy thông tin từ file .env
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Thiếu EXPO_PUBLIC_SUPABASE_URL hoặc EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY trong file .env'
  );
}

// 2. Khởi tạo Supabase Client dùng chung toàn ứng dụng
export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

// 3. Tự động quản lý phiên đăng nhập khi ứng dụng chạy nền
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

// 4. Upload ảnh lên bucket Private 'images'
// Trả về đường dẫn file, KHÔNG trả về Public URL.
export async function uploadImage(
  uri: string,
  folder: string
): Promise<string | null> {
  try {
    const cleanFolder = folder
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '');

    if (
      !cleanFolder ||
      cleanFolder.split('/').some(
        (part) => !part || part === '.' || part === '..'
      )
    ) {
      throw new Error('Đường dẫn thư mục không hợp lệ');
    }

    // Xác định định dạng ảnh
    const cleanUri = uri.split(/[?#]/)[0];
    const ext = cleanUri.split('.').pop()?.toLowerCase();

    const mimeTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };

    if (!ext || !mimeTypes[ext]) {
      throw new Error('Chỉ hỗ trợ ảnh JPG, JPEG, PNG hoặc WEBP');
    }

    // Tạo tên file duy nhất
    const fileName =
      `${cleanFolder}/${Date.now()}-${Math.random()
        .toString(36).slice(2, 8)}.${ext}`;

    // Đọc ảnh từ thiết bị
    const response = await fetch(uri);

    if (!response.ok) {
      throw new Error('Không đọc được file ảnh từ thiết bị');
    }

    const arrayBuffer = await response.arrayBuffer();

    // Upload lên Supabase Storage
    const { error } = await supabase.storage
      .from('images')
      .upload(fileName, arrayBuffer, {
        contentType: mimeTypes[ext],
        upsert: false,
      });

    if (error) throw error;

    console.log('Upload ảnh thành công:', fileName);

    // Lưu đường dẫn file vào database
    return fileName;

  } catch (err) {
    console.error('Lỗi upload ảnh:', err);
    return null;
  }
}

// 5. Tạo Signed URL khi cần hiển thị ảnh Private
export async function getImageSignedUrl(
  filePath: string,
  expiresIn = 3600
): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage
      .from('images')
      .createSignedUrl(filePath, expiresIn);

    if (error) throw error;

    return data.signedUrl;

  } catch (err) {
    console.error('Lỗi tạo Signed URL:', err);
    return null;
  }
}
````

## File: src/screens/landlord/LandlordAppointmentsScreen.tsx
````typescript
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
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
import { supabase } from '../../lib/supabase';
import {
  ViewingAppointment,
  formatDateVN,
  getAppointmentStatusMeta,
} from '../../lib/appointments';

interface LandlordAppointmentItem extends ViewingAppointment {
  room_name: string;
  room_status: string;
}

type AppointmentFilter = 'pending' | 'confirmed' | 'all';

export default function LandlordAppointmentsScreen() {
  const insets = useSafeAreaInsets();

  const [appointments, setAppointments] = useState<LandlordAppointmentItem[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<AppointmentFilter>('pending');
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] =
    useState<LandlordAppointmentItem | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const fetchAppointments = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('viewing_appointments')
        .select('*, rooms(room_name, status)')
        .eq('landlord_id', user.id)
        .order('scheduled_date', { ascending: true })
        .order('scheduled_time', { ascending: true });

      if (error) throw error;

      setAppointments(
        ((data as any[]) || []).map((row) => ({
          ...row,
          room_name: row.rooms?.room_name || 'Phòng trọ',
          room_status: row.rooms?.status || 'empty',
        })),
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không tải được lịch hẹn xem phòng';
      Alert.alert('Lỗi', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchAppointments();
    }, [fetchAppointments]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchAppointments();
  };

  const pendingCount = useMemo(
    () => appointments.filter((a) => a.status === 'pending').length,
    [appointments],
  );
  const confirmedCount = useMemo(
    () => appointments.filter((a) => a.status === 'confirmed').length,
    [appointments],
  );

  const filteredAppointments = useMemo(() => {
    if (filter === 'all') return appointments;
    return appointments.filter((a) => a.status === filter);
  }, [appointments, filter]);

  const conflictSlotKeys = useMemo(() => {
    const counts: Record<string, number> = {};
    appointments.forEach((a) => {
      if (a.status !== 'pending' && a.status !== 'confirmed') return;
      const key = `${a.room_id}_${a.scheduled_date}_${a.scheduled_time}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    return new Set(
      Object.keys(counts).filter((key) => counts[key] > 1),
    );
  }, [appointments]);

  const handleCallStudent = (phone: string) => {
    const clean = phone.replace(/\s+/g, '');
    if (!clean) return;
    Linking.openURL(`tel:${clean}`).catch(() => {
      Alert.alert('Số điện thoại sinh viên', clean);
    });
  };

  const handleConfirm = async (item: LandlordAppointmentItem) => {
    if (item.status !== 'pending' || item.room_status !== 'empty') {
      Alert.alert(
        'Không thể xác nhận',
        'Phòng này đã được cho thuê hoặc lịch hẹn không còn ở trạng thái chờ duyệt.',
      );
      return;
    }

    setProcessingId(item.id);
    try {
      const { data: latestRoom, error: roomError } = await supabase
        .from('rooms')
        .select('status')
        .eq('id', item.room_id)
        .single();
      if (roomError) throw roomError;

      if (latestRoom?.status !== 'empty') {
        await fetchAppointments();
        Alert.alert(
          'Không thể xác nhận',
          'Phòng này vừa được cho thuê nên không thể xác nhận lịch hẹn.',
        );
        return;
      }

      const { error } = await supabase
        .from('viewing_appointments')
        .update({ status: 'confirmed' })
        .eq('id', item.id)
        .eq('status', 'pending');
      if (error) throw error;

      try {
        await supabase.from('notifications').insert({
          user_id: item.tenant_id,
          title: 'Lịch hẹn xem phòng đã được xác nhận',
          content: `Chủ trọ đã xác nhận lịch xem ${item.room_name} lúc ${item.scheduled_time} ngày ${formatDateVN(
            item.scheduled_date,
          )}.`,
          is_read: false,
        });
      } catch {
        // Không chặn xác nhận nếu gửi thông báo lỗi tạm thời
      }

      await fetchAppointments();
      Alert.alert('Đã xác nhận', 'Lịch hẹn đã được chuyển sang Đã xác nhận.');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể xác nhận lịch hẹn';
      Alert.alert('Lỗi', msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const item = rejectTarget;
    const cleanNote = rejectNote.trim();

    setProcessingId(item.id);
    try {
      const { error } = await supabase
        .from('viewing_appointments')
        .update({
          status: 'rejected',
          landlord_note: cleanNote || null,
        })
        .eq('id', item.id);
      if (error) throw error;

      try {
        await supabase.from('notifications').insert({
          user_id: item.tenant_id,
          title: 'Lịch hẹn xem phòng chưa được chấp nhận',
          content: `Yêu cầu xem ${item.room_name} lúc ${item.scheduled_time} ngày ${formatDateVN(
            item.scheduled_date,
          )} đã bị từ chối.${cleanNote ? ` Lý do: ${cleanNote}` : ''}`,
          is_read: false,
        });
      } catch {
        // Không chặn thao tác nếu thông báo lỗi tạm thời
      }

      setRejectTarget(null);
      setRejectNote('');
      await fetchAppointments();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể từ chối lịch hẹn';
      Alert.alert('Lỗi', msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleAssignRoom = (item: LandlordAppointmentItem) => {
    Alert.alert(
      'Chốt cho thuê phòng',
      `Xác nhận gán ${item.tenant_name} vào ${item.room_name}? Phòng sẽ chuyển sang trạng thái Đang thuê.`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Chốt cho thuê',
          onPress: async () => {
            setProcessingId(item.id);
            try {
              const { error } = await supabase.rpc('assign_tenant_to_room', {
                p_appointment_id: item.id,
              });
              if (error) throw error;

              await fetchAppointments();
              Alert.alert(
                'Thành công',
                `${item.tenant_name} đã được gán vào ${item.room_name}.`,
              );
            } catch (err: unknown) {
              const msg =
                err instanceof Error
                  ? err.message
                  : 'Không thể gán sinh viên vào phòng';
              Alert.alert('Không thể chốt phòng', msg);
            } finally {
              setProcessingId(null);
            }
          },
        },
      ],
    );
  };

  const filterTabs: { key: AppointmentFilter; label: string }[] = [
    { key: 'pending', label: `Chờ duyệt (${pendingCount})` },
    { key: 'confirmed', label: `Đã hẹn (${confirmedCount})` },
    { key: 'all', label: `Tất cả (${appointments.length})` },
  ];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.filterRow}>
        {filterTabs.map((tab) => {
          const active = filter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, active && styles.filterTabActive]}
              onPress={() => setFilter(tab.key)}
            >
              <Text
                style={[
                  styles.filterTabText,
                  active && styles.filterTabTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filteredAppointments}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 24 + insets.bottom },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1E3A8A']}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="calendar-outline" size={44} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có lịch hẹn nào</Text>
            <Text style={styles.emptyDesc}>
              Khi sinh viên đặt lịch xem phòng trống, yêu cầu sẽ xuất hiện tại
              đây để bạn xác nhận và chốt cho thuê.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const meta = getAppointmentStatusMeta(item.status);
          const busy = processingId === item.id;
          const canAssign =
            (item.status === 'confirmed' || item.status === 'pending') &&
            item.room_status === 'empty';
          const isConflict =
            (item.status === 'pending' || item.status === 'confirmed') &&
            conflictSlotKeys.has(
              `${item.room_id}_${item.scheduled_date}_${item.scheduled_time}`,
            );

          return (
            <View style={styles.card}>
              <View style={styles.cardTopRow}>
                <View style={styles.roomPill}>
                  <Ionicons name="home-outline" size={14} color="#1E3A8A" />
                  <Text style={styles.roomPillText}>{item.room_name}</Text>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                  <Text style={[styles.statusText, { color: meta.color }]}>
                    {meta.label}
                  </Text>
                </View>
              </View>

              <View style={styles.timeBanner}>
                <Ionicons name="time-outline" size={16} color="#1E3A8A" />
                <Text style={styles.timeBannerText}>
                  {item.scheduled_time} · {formatDateVN(item.scheduled_date)}
                </Text>
                {isConflict && (
                  <View style={styles.conflictPill}>
                    <Text style={styles.conflictPillText}>Trùng khung giờ</Text>
                  </View>
                )}
              </View>

              <View style={styles.studentRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.studentName}>{item.tenant_name}</Text>
                  <Text style={styles.studentPhone}>{item.tenant_phone}</Text>
                </View>
                <TouchableOpacity
                  style={styles.callIconBtn}
                  onPress={() => handleCallStudent(item.tenant_phone)}
                >
                  <Ionicons name="call" size={16} color="#059669" />
                  <Text style={styles.callIconText}>Gọi</Text>
                </TouchableOpacity>
              </View>

              {!!item.note && (
                <View style={styles.noteBox}>
                  <Text style={styles.noteLabel}>Ghi chú sinh viên:</Text>
                  <Text style={styles.noteText}>{item.note}</Text>
                </View>
              )}

              {!!item.landlord_note && (
                <View style={styles.replyBox}>
                  <Text style={styles.replyLabel}>Ghi chú của bạn:</Text>
                  <Text style={styles.replyText}>{item.landlord_note}</Text>
                </View>
              )}

              {item.status === 'pending' && (
                <View style={styles.actionRow}>
                  {item.room_status === 'empty' && (
                    <TouchableOpacity
                      style={[styles.confirmBtn, busy && { opacity: 0.6 }]}
                      disabled={busy}
                      onPress={() => handleConfirm(item)}
                    >
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={17}
                        color="#FFFFFF"
                      />
                      <Text style={styles.confirmBtnText}>Xác nhận lịch</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={[styles.rejectBtn, busy && { opacity: 0.6 }]}
                    disabled={busy}
                    onPress={() => {
                      setRejectTarget(item);
                      setRejectNote('');
                    }}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={17}
                      color="#DC2626"
                    />
                    <Text style={styles.rejectBtnText}>Từ chối</Text>
                  </TouchableOpacity>
                </View>
              )}

              {canAssign && (
                <TouchableOpacity
                  style={[styles.assignBtn, busy && { opacity: 0.6 }]}
                  disabled={busy}
                  onPress={() => handleAssignRoom(item)}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={17}
                    color="#FFFFFF"
                  />
                  <Text style={styles.assignBtnText}>
                    Chốt cho thuê & Gán vào phòng
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />

      <Modal
        visible={Boolean(rejectTarget)}
        animationType="slide"
        transparent
        onRequestClose={() => setRejectTarget(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 12) },
            ]}
          >
            <Text style={styles.modalTitle}>Từ chối lịch xem phòng</Text>
            <Text style={styles.modalSub}>
              {rejectTarget
                ? `${rejectTarget.tenant_name} · ${rejectTarget.room_name}`
                : ''}
            </Text>

            <TextInput
              style={styles.rejectInput}
              value={rejectNote}
              onChangeText={setRejectNote}
              placeholder="Lý do / gợi ý khung giờ khác (không bắt buộc)..."
              placeholderTextColor="#94A3B8"
              multiline
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setRejectTarget(null)}
              >
                <Text style={styles.cancelModalText}>Đóng</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmRejectBtn}
                onPress={handleConfirmReject}
                disabled={Boolean(processingId)}
              >
                <Text style={styles.confirmRejectText}>Xác nhận từ chối</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  filterTabActive: { backgroundColor: '#1E3A8A' },
  filterTabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTabTextActive: { color: '#FFFFFF' },
  listContent: { padding: 14 },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155' },
  emptyDesc: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  roomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roomPillText: { fontSize: 13, fontWeight: '700', color: '#1E3A8A' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '700' },
  timeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  timeBannerText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#0F172A' },
  conflictPill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  conflictPillText: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  studentName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  studentPhone: { fontSize: 13, color: '#64748B', marginTop: 2 },
  callIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  callIconText: { fontSize: 13, fontWeight: '700', color: '#059669' },
  noteBox: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
  },
  noteLabel: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  noteText: { fontSize: 13, color: '#334155', marginTop: 2 },
  replyBox: {
    marginTop: 8,
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 8,
  },
  replyLabel: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  replyText: { fontSize: 13, color: '#7F1D1D', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  confirmBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    height: 42,
    borderRadius: 10,
  },
  confirmBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    height: 42,
    borderRadius: 10,
  },
  rejectBtnText: { color: '#DC2626', fontSize: 13, fontWeight: '700' },
  assignBtn: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1E3A8A',
    height: 44,
    borderRadius: 10,
  },
  assignBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 12 },
  rejectInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    minHeight: 84,
    textAlignVertical: 'top',
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelModalBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelModalText: { fontWeight: '700', color: '#475569' },
  confirmRejectBtn: {
    flex: 2,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#DC2626',
    justifyContent: 'center',
    alignItems: 'center',
  },
  confirmRejectText: { fontWeight: '700', color: '#FFFFFF' },
});
````

## File: src/screens/landlord/LandlordReviewsScreen.tsx
````typescript
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { supabase } from '../../lib/supabase';

interface ReviewItem {
  id: string;
  room_id: string;
  tenant_id: string;
  rating: number;
  comment: string | null;
  landlord_reply: string | null;
  replied_at: string | null;
  created_at: string;
  room_name: string;
  room_image: string | null;
  tenant_name: string;
}

type ReviewFilter = 'all' | 'unreplied' | '5' | '4' | 'low';

function formatDateVN(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')}/${String(
    d.getMonth() + 1
  ).padStart(2, '0')}/${d.getFullYear()}`;
}

export default function LandlordReviewsScreen() {
  const insets = useSafeAreaInsets();

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ReviewFilter>('all');

  const [replyTarget, setReplyTarget] = useState<ReviewItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const fetchReviews = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: myRooms, error: roomErr } = await supabase
        .from('rooms')
        .select('id, room_name, image_url')
        .eq('landlord_id', user.id);

      if (roomErr) throw roomErr;
      if (!myRooms || myRooms.length === 0) {
        setReviews([]);
        return;
      }

      const roomMap: Record<string, { name: string; image: string | null }> = {};
      const roomIds: string[] = [];
      myRooms.forEach((r: any) => {
        roomIds.push(r.id);
        roomMap[r.id] = {
          name: r.room_name || 'Phòng trọ',
          image: r.image_url || null,
        };
      });

      const { data: reviewRows, error: revErr } = await supabase
        .from('reviews')
        .select('*')
        .in('room_id', roomIds)
        .order('created_at', { ascending: false });

      if (revErr) throw revErr;

      const tenantIds = Array.from(
        new Set((reviewRows || []).map((r: any) => r.tenant_id).filter(Boolean))
      );

      const tenantMap: Record<string, string> = {};
      if (tenantIds.length > 0) {
        const { data: usersData } = await supabase
          .from('users')
          .select('id, full_name')
          .in('id', tenantIds);

        (usersData || []).forEach((u: any) => {
          tenantMap[u.id] = u.full_name || 'Khách thuê';
        });
      }

      const merged: ReviewItem[] = (reviewRows || []).map((row: any) => ({
        id: row.id,
        room_id: row.room_id,
        tenant_id: row.tenant_id,
        rating: Number(row.rating || 5),
        comment: row.comment || null,
        landlord_reply: row.landlord_reply || null,
        replied_at: row.replied_at || null,
        created_at: row.created_at,
        room_name: roomMap[row.room_id]?.name || 'Phòng trọ',
        room_image: roomMap[row.room_id]?.image || null,
        tenant_name: tenantMap[row.tenant_id] || 'Sinh viên thuê trọ',
      }));

      setReviews(merged);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể tải danh sách đánh giá';
      Alert.alert('Lỗi tải dữ liệu', msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchReviews();
    }, [fetchReviews])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchReviews();
  };

  const stats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return { avg: '0.0', total: 0, unreplied: 0, counts: [0, 0, 0, 0, 0] };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const unreplied = reviews.filter((r) => !r.landlord_reply).length;
    const counts = [5, 4, 3, 2, 1].map(
      (star) => reviews.filter((r) => r.rating === star).length
    );
    return {
      avg: (sum / total).toFixed(1),
      total,
      unreplied,
      counts,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === 'unreplied') return !r.landlord_reply;
      if (filter === '5') return r.rating === 5;
      if (filter === '4') return r.rating === 4;
      if (filter === 'low') return r.rating <= 3;
      return true;
    });
  }, [reviews, filter]);

  const openReplyModal = (item: ReviewItem) => {
    setReplyTarget(item);
    setReplyText(item.landlord_reply || '');
  };

  const handleSaveReply = async () => {
    if (!replyTarget) return;
    if (!replyText.trim()) {
      Alert.alert('Thiếu nội dung', 'Vui lòng nhập nội dung phản hồi.');
      return;
    }

    setSubmittingReply(true);
    try {
      const { error } = await supabase
        .from('reviews')
        .update({
          landlord_reply: replyText.trim(),
          replied_at: new Date().toISOString(),
        })
        .eq('id', replyTarget.id);

      if (error) throw error;

      setReplyTarget(null);
      setReplyText('');
      await fetchReviews();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Không thể gửi phản hồi';
      Alert.alert('Lỗi', msg);
    } finally {
      setSubmittingReply(false);
    }
  };

  const renderStars = (rating: number, size = 14) => (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Ionicons
          key={s}
          name={s <= rating ? 'star' : 'star-outline'}
          size={size}
          color={s <= rating ? '#F59E0B' : '#CBD5E1'}
        />
      ))}
    </View>
  );

  const filterOptions: { key: ReviewFilter; label: string }[] = [
    { key: 'all', label: `Tất cả (${stats.total})` },
    { key: 'unreplied', label: `Chưa trả lời (${stats.unreplied})` },
    { key: '5', label: '5 ★' },
    { key: '4', label: '4 ★' },
    { key: 'low', label: '≤ 3 ★' },
  ];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredReviews}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: 14,
          paddingBottom: 28 + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1E3A8A']}
          />
        }
        ListHeaderComponent={
          <View>
            {/* Thẻ tổng quan điểm đánh giá giống ảnh mẫu */}
            <View style={styles.summaryCard}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreBig}>{stats.avg}</Text>
                {renderStars(Math.round(Number(stats.avg)), 16)}
                <Text style={styles.scoreSub}>{stats.total} đánh giá</Text>
              </View>

              <View style={styles.barsBox}>
                {[5, 4, 3, 2, 1].map((star, idx) => {
                  const count = stats.counts[idx];
                  const pct =
                    stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                  return (
                    <View key={star} style={styles.distRow}>
                      <Text style={styles.distLabel}>{star}★</Text>
                      <View style={styles.distTrack}>
                        <View
                          style={[styles.distFill, { width: `${pct}%` }]}
                        />
                      </View>
                      <Text style={styles.distCount}>{count}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Bộ lọc */}
            <View style={styles.filterRow}>
              {filterOptions.map((opt) => {
                const active = filter === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    onPress={() => setFilter(opt.key)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="star-outline" size={42} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có đánh giá nào</Text>
            <Text style={styles.emptyDesc}>
              Đánh giá từ sinh viên sau khi xem hoặc thuê phòng sẽ hiển thị tại
              đây.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.reviewCard}>
            <View style={styles.reviewHeader}>
              <View style={styles.tenantAvatar}>
                <Ionicons name="person" size={18} color="#1E3A8A" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.tenantName}>{item.tenant_name}</Text>
                <View style={styles.metaSubRow}>
                  {renderStars(item.rating, 13)}
                  <Text style={styles.dateText}>
                    • {formatDateVN(item.created_at)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Thông tin phòng được đánh giá */}
            <View style={styles.roomBadgeRow}>
              {item.room_image ? (
                <Image
                  source={{ uri: item.room_image }}
                  style={styles.roomMiniThumb}
                />
              ) : (
                <View style={styles.roomMiniPlaceholder}>
                  <Ionicons name="home-outline" size={14} color="#1E3A8A" />
                </View>
              )}
              <Text style={styles.roomBadgeName} numberOfLines={1}>
                {item.room_name}
              </Text>
            </View>

            {item.comment && (
              <Text style={styles.commentText}>{item.comment}</Text>
            )}

            {item.landlord_reply ? (
              <View style={styles.replyBox}>
                <View style={styles.replyBoxHeader}>
                  <Text style={styles.replyLabel}>Phản hồi của bạn</Text>
                  <TouchableOpacity onPress={() => openReplyModal(item)}>
                    <Text style={styles.editReplyLink}>Sửa</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.replyBody}>{item.landlord_reply}</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.replyBtn}
                onPress={() => openReplyModal(item)}
              >
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={15}
                  color="#1E3A8A"
                />
                <Text style={styles.replyBtnText}>Phản hồi đánh giá</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      />

      {/* Modal nhập phản hồi */}
      <Modal visible={Boolean(replyTarget)} animationType="slide" transparent>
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
              <Text style={styles.modalTitle}>Phản hồi khách thuê</Text>
              <TouchableOpacity onPress={() => setReplyTarget(null)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {replyTarget && (
              <Text style={styles.modalSub} numberOfLines={2}>
                Trả lời đánh giá của {replyTarget.tenant_name} về{' '}
                {replyTarget.room_name}
              </Text>
            )}

            <TextInput
              style={styles.replyInput}
              value={replyText}
              onChangeText={setReplyText}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholder="Nhập lời cảm ơn hoặc phản hồi của chủ trọ..."
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setReplyTarget(null)}
              >
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, submittingReply && { opacity: 0.6 }]}
                onPress={handleSaveReply}
                disabled={submittingReply}
              >
                <Text style={styles.saveBtnText}>
                  {submittingReply ? 'Đang gửi...' : 'Gửi phản hồi'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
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
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 16,
    alignItems: 'center',
  },
  scoreBox: {
    alignItems: 'center',
    paddingRight: 14,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  scoreBig: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  scoreSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 5,
    fontWeight: '600',
  },
  starRow: {
    flexDirection: 'row',
    gap: 2,
  },
  barsBox: {
    flex: 1,
    gap: 5,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distLabel: {
    width: 24,
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  distTrack: {
    flex: 1,
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 4,
  },
  distCount: {
    width: 20,
    textAlign: 'right',
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  tenantAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tenantName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  metaSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  dateText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  roomBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  roomMiniThumb: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  roomMiniPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  roomBadgeName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  commentText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 10,
  },
  replyBox: {
    backgroundColor: '#EFF6FF',
    borderLeftWidth: 3,
    borderLeftColor: '#1E3A8A',
    borderRadius: 8,
    padding: 10,
  },
  replyBoxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  editReplyLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  replyBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
  },
  replyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E3A8A',
  },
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
    paddingTop: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  replyInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    height: 100,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '700',
    color: '#475569',
  },
  saveBtn: {
    flex: 2,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 15,
  },
});
````

## File: src/screens/profile/ProfileScreen.tsx
````typescript
import React, { useCallback, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'landlord' | 'tenant'>('tenant');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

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
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const handleSaveProfile = async () => {
    Keyboard.dismiss();
    const cleanName = fullName.trim();
    const cleanPhone = phone.replace(/\s+/g, '').trim();

    if (!cleanName) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ và tên.');
      return;
    }

    if (cleanPhone && cleanPhone.length < 9) {
      Alert.alert(
        'Số điện thoại chưa đúng',
        'Vui lòng nhập số điện thoại hợp lệ (tối thiểu 9 chữ số).',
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
    if (!newPassword || newPassword.length < 6) {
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
          { paddingBottom: 28 + insets.bottom },
        ]}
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
  disabled: { opacity: 0.6 },
});
````

## File: .env.example
````
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
````

## File: .gitignore
````
# Learn more https://docs.github.com/en/get-started/getting-started-with-git/ignoring-files

# dependencies
node_modules/

# Expo
.expo/
dist/
web-build/
expo-env.d.ts

# Native
.kotlin/
*.orig.*
*.jks
*.p8
*.p12
*.key
*.mobileprovision

# Metro
.metro-health-check*

# debug
npm-debug.*
yarn-debug.*
yarn-error.*

# macOS
.DS_Store
*.pem

# local env files
.env*.local
.env
# typescript
*.tsbuildinfo

# generated native folders
/ios
/android
````

## File: AGENTS.md
````markdown
This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
````

## File: App.tsx
````typescript
import React from 'react';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return <AppNavigator />;
}
````

## File: index.ts
````typescript
import { registerRootComponent } from 'expo';

import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
````

## File: LICENSE
````
The MIT License (MIT)

Copyright (c) 2015-present 650 Industries, Inc. (aka Expo)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
````

## File: supabase_appointments.sql
````sql
-- =====================================================================
-- SmartTro: Bỏ mã mời & Thêm tính năng Hẹn lịch xem phòng
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor
-- =====================================================================

-- 1. Cho phép rooms.invite_code để trống (nếu cột đang tồn tại)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'rooms'
      AND column_name = 'invite_code'
  ) THEN
    ALTER TABLE public.rooms ALTER COLUMN invite_code DROP NOT NULL;
  END IF;
END $$;

-- 2. Tạo bảng lưu lịch hẹn xem phòng
CREATE TABLE IF NOT EXISTS public.viewing_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  landlord_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tenant_name text NOT NULL,
  tenant_phone text NOT NULL,
  scheduled_date date NOT NULL,
  scheduled_time text NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
  landlord_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_viewing_appointments_landlord
  ON public.viewing_appointments (landlord_id, status, scheduled_date);

CREATE INDEX IF NOT EXISTS idx_viewing_appointments_tenant
  ON public.viewing_appointments (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_viewing_appointments_room
  ON public.viewing_appointments (room_id, status);

-- 3. Bật RLS & chính sách truy cập
ALTER TABLE public.viewing_appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tenant view own appointments" ON public.viewing_appointments;
CREATE POLICY "Tenant view own appointments"
  ON public.viewing_appointments
  FOR SELECT
  USING (auth.uid() = tenant_id);

DROP POLICY IF EXISTS "Landlord view room appointments" ON public.viewing_appointments;
CREATE POLICY "Landlord view room appointments"
  ON public.viewing_appointments
  FOR SELECT
  USING (auth.uid() = landlord_id);

DROP POLICY IF EXISTS "Tenant create appointment for empty room" ON public.viewing_appointments;
CREATE POLICY "Tenant create appointment for empty room"
  ON public.viewing_appointments
  FOR INSERT
  WITH CHECK (
    auth.uid() = tenant_id
    AND status = 'pending'
    AND EXISTS (
      SELECT 1
      FROM public.rooms r
      WHERE r.id = room_id
        AND r.landlord_id = landlord_id
        AND r.status = 'empty'
        AND r.is_active = true
    )
  );

DROP POLICY IF EXISTS "Tenant cancel own appointment" ON public.viewing_appointments;
CREATE POLICY "Tenant cancel own appointment"
  ON public.viewing_appointments
  FOR UPDATE
  USING (auth.uid() = tenant_id AND status IN ('pending', 'confirmed'))
  WITH CHECK (auth.uid() = tenant_id AND status = 'cancelled');

DROP POLICY IF EXISTS "Landlord update appointment status" ON public.viewing_appointments;
CREATE POLICY "Landlord update appointment status"
  ON public.viewing_appointments
  FOR UPDATE
  USING (auth.uid() = landlord_id)
  WITH CHECK (auth.uid() = landlord_id);

-- 4. RPC để chủ trọ chốt cho thuê & gán sinh viên vào phòng từ lịch hẹn
CREATE OR REPLACE FUNCTION public.assign_tenant_to_room(p_appointment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_appt public.viewing_appointments%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_existing_room_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn chưa đăng nhập.';
  END IF;

  SELECT * INTO v_appt
  FROM public.viewing_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy lịch hẹn xem phòng.';
  END IF;

  IF v_appt.landlord_id <> v_uid THEN
    RAISE EXCEPTION 'Bạn không có quyền thao tác lịch hẹn này.';
  END IF;

  IF v_appt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Chỉ có thể chốt cho thuê với lịch hẹn đang chờ hoặc đã xác nhận.';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = v_appt.room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.is_active IS NOT TRUE THEN
    RAISE EXCEPTION 'Phòng trọ không tồn tại hoặc đã ngừng hoạt động.';
  END IF;

  IF v_room.status <> 'empty' THEN
    RAISE EXCEPTION 'Phòng này đã có người thuê.';
  END IF;

  SELECT room_id INTO v_existing_room_id
  FROM public.users
  WHERE id = v_appt.tenant_id
  FOR UPDATE;

  IF v_existing_room_id IS NOT NULL THEN
    RAISE EXCEPTION 'Sinh viên này hiện đang thuê một phòng khác.';
  END IF;

  UPDATE public.users
  SET room_id = v_appt.room_id
  WHERE id = v_appt.tenant_id;

  UPDATE public.rooms
  SET status = 'occupied'
  WHERE id = v_appt.room_id;

  UPDATE public.viewing_appointments
  SET status = 'completed'
  WHERE id = p_appointment_id;

  -- Tự động từ chối các lịch hẹn khác đang chờ cho cùng phòng đã cho thuê
  UPDATE public.viewing_appointments
  SET status = 'rejected',
      landlord_note = COALESCE(landlord_note, 'Phòng đã được cho thuê.')
  WHERE room_id = v_appt.room_id
    AND id <> p_appointment_id
    AND status IN ('pending', 'confirmed');

  INSERT INTO public.notifications (user_id, title, content, is_read)
  VALUES (
    v_appt.tenant_id,
    'Đã được nhận vào phòng',
    format('Chủ trọ đã xác nhận cho bạn thuê %s. Bạn có thể xem thông tin phòng và hóa đơn tại mục Phòng tôi.', v_room.room_name),
    false
  );

  RETURN jsonb_build_object(
    'room_id', v_room.id,
    'room_name', v_room.room_name,
    'tenant_id', v_appt.tenant_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.assign_tenant_to_room(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_tenant_to_room(uuid) TO authenticated;
````

## File: supabase_improvements.sql
````sql
-- =====================================================================
-- SmartTro: Bổ sung RPC Trả phòng (Checkout)
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor
-- =====================================================================

CREATE OR REPLACE FUNCTION public.checkout_room(p_room_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.rooms%ROWTYPE;
  v_tenant_ids uuid[];
  v_tid uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn chưa đăng nhập.';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy phòng trọ.';
  END IF;

  IF v_room.landlord_id <> v_uid THEN
    RAISE EXCEPTION 'Bạn không có quyền thao tác phòng này.';
  END IF;

  IF v_room.status <> 'occupied' THEN
    RAISE EXCEPTION 'Phòng hiện không ở trạng thái đang thuê.';
  END IF;

  SELECT array_agg(id) INTO v_tenant_ids
  FROM public.users
  WHERE room_id = p_room_id
    AND role = 'tenant';

  UPDATE public.users
  SET room_id = NULL
  WHERE room_id = p_room_id;

  UPDATE public.rooms
  SET status = 'empty',
      contract_end = NULL
  WHERE id = p_room_id;

  IF v_tenant_ids IS NOT NULL THEN
    FOREACH v_tid IN ARRAY v_tenant_ids LOOP
      INSERT INTO public.notifications (user_id, title, content, is_read)
      VALUES (
        v_tid,
        'Đã hoàn tất trả phòng',
        format('Chủ trọ đã xác nhận kết thúc hợp đồng thuê %s. Cảm ơn bạn đã đồng hành cùng SmartTro.', v_room.room_name),
        false
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'room_id', v_room.id,
    'room_name', v_room.room_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.checkout_room(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_room(uuid) TO authenticated;
````

## File: tsconfig.json
````json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true
  }
}
````

## File: src/screens/auth/WelcomeScreen.tsx
````typescript
import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

interface WelcomeProps {
  navigation: {
    navigate: (screen: string) => void;
  };
}

const FEATURES: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  title: string;
  desc: string;
}[] = [
  {
    icon: "home-outline",
    iconBg: "#DBEAFE",
    iconColor: "#1E3A8A",
    title: "Tìm phòng & Hẹn lịch xem",
    desc: "Khám phá phòng trống trực quan, gọi chủ trọ và đặt lịch xem phòng nhanh.",
  },
  {
    icon: "qr-code-outline",
    iconBg: "#DCFCE7",
    iconColor: "#059669",
    title: "Chốt số điện nước & VietQR",
    desc: "Đính kèm ảnh công tơ, tạo mã QR chuẩn số tiền và duyệt biên lai.",
  },
  {
    icon: "stats-chart-outline",
    iconBg: "#FEF3C7",
    iconColor: "#D97706",
    title: "Báo hỏng & Thống kê lợi nhuận",
    desc: "Xử lý sự cố có ảnh hiện trường và tự tổng hợp doanh thu thực tế.",
  },
];

export default function WelcomeScreen({ navigation }: WelcomeProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingBottom: Math.max(insets.bottom, 16) + 16,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View>
          {/* Thanh thương hiệu trên cùng */}
          <View style={styles.topBrandBar}>
            <View style={styles.brandLeft}>
              <View style={styles.logoBadge}>
                <Ionicons name="business" size={20} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.brandName}>SmartTro</Text>
                <Text style={styles.brandTag}>Quản lý nhà trọ thông minh</Text>
              </View>
            </View>

            <View style={styles.securePill}>
              <Ionicons name="shield-checkmark" size={13} color="#059669" />
              <Text style={styles.securePillText}>Bảo mật</Text>
            </View>
          </View>

          {/* Hero Showcase + Khung quy trình 3 bước */}
          <View style={styles.heroCard}>
            <View style={styles.glowTopRight} />
            <View style={styles.glowBottomLeft} />

            <Text style={styles.heroTitle}>
              Vận hành phòng trọ{"\n"}gọn gàng & minh bạch
            </Text>
            <Text style={styles.heroDesc}>
              Kết nối Chủ trọ và Người thuê trên cùng một nền tảng — chốt số,
              thanh toán VietQR và báo hỏng chỉ trong vài chạm.
            </Text>

            {/* Thanh quy trình khép kín (không chứa dữ liệu nhạy cảm) */}
            <View style={styles.flowCard}>
              <View style={styles.flowStep}>
                <View style={[styles.flowIconBox, { backgroundColor: "#EFF6FF" }]}>
                  <Ionicons name="calendar-outline" size={16} color="#1E3A8A" />
                </View>
                <Text style={styles.flowStepTitle}>Xem phòng</Text>
                <Text style={styles.flowStepSub}>Đặt lịch hẹn nhanh</Text>
              </View>

              <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />

              <View style={styles.flowStep}>
                <View style={[styles.flowIconBox, { backgroundColor: "#ECFDF5" }]}>
                  <Ionicons name="qr-code-outline" size={16} color="#059669" />
                </View>
                <Text style={styles.flowStepTitle}>Thanh toán</Text>
                <Text style={styles.flowStepSub}>Tự động VietQR</Text>
              </View>

              <Ionicons name="chevron-forward" size={16} color="#CBD5E1" />

              <View style={styles.flowStep}>
                <View style={[styles.flowIconBox, { backgroundColor: "#FFFBEB" }]}>
                  <Ionicons name="analytics-outline" size={16} color="#D97706" />
                </View>
                <Text style={styles.flowStepTitle}>Theo dõi</Text>
                <Text style={styles.flowStepSub}>Báo hỏng & Thu chi</Text>
              </View>
            </View>
          </View>

          {/* 3 điểm nổi bật */}
          <View style={styles.featureList}>
            {FEATURES.map((item) => (
              <View key={item.title} style={styles.featureItem}>
                <View
                  style={[styles.featureIcon, { backgroundColor: item.iconBg }]}
                >
                  <Ionicons name={item.icon} size={20} color={item.iconColor} />
                </View>
                <View style={styles.featureTextWrap}>
                  <Text style={styles.featureTitle}>{item.title}</Text>
                  <Text style={styles.featureDesc}>{item.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Cụm nút hành động */}
        <View style={styles.actionGroup}>
          <TouchableOpacity
            style={styles.primaryBtn}
            activeOpacity={0.88}
            onPress={() => navigation.navigate("Login")}
          >
            <Text style={styles.primaryBtnText}>Đăng nhập ngay</Text>
            <View style={styles.primaryArrowCircle}>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            activeOpacity={0.85}
            onPress={() => navigation.navigate("Register")}
          >
            <Ionicons name="person-add-outline" size={18} color="#1E3A8A" />
            <Text style={styles.secondaryBtnText}>
              Đăng ký tài khoản người thuê
            </Text>
          </TouchableOpacity>

          <Text style={styles.footerNote}>
            Chủ trọ và Người thuê sử dụng chung cổng đăng nhập
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  content: {
    flexGrow: 1,
    justifyContent: "space-between",
    paddingHorizontal: 18,
  },
  topBrandBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  brandLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#1E3A8A",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#1E3A8A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  brandName: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.4,
  },
  brandTag: {
    fontSize: 11,
    color: "#64748B",
    fontWeight: "500",
  },
  securePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  securePillText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#065F46",
  },
  heroCard: {
    backgroundColor: "#1E3A8A",
    borderRadius: 24,
    padding: 18,
    overflow: "hidden",
    shadowColor: "#1E3A8A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    elevation: 7,
  },
  glowTopRight: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: "rgba(96, 165, 250, 0.16)",
    top: -65,
    right: -55,
  },
  glowBottomLeft: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    bottom: -55,
    left: -35,
  },
  heroTitle: {
    fontSize: 23,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 30,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroDesc: {
    fontSize: 13,
    color: "#DBEAFE",
    lineHeight: 19,
    marginBottom: 16,
  },
  flowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 4,
  },
  flowStep: {
    flex: 1,
    alignItems: "center",
  },
  flowIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 6,
  },
  flowStepTitle: {
    fontSize: 12,
    fontWeight: "800",
    color: "#0F172A",
  },
  flowStepSub: {
    fontSize: 10,
    color: "#64748B",
    marginTop: 2,
    textAlign: "center",
  },
  featureList: {
    marginTop: 16,
    gap: 10,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  featureIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  featureTextWrap: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 12,
    color: "#64748B",
    lineHeight: 17,
  },
  actionGroup: {
    marginTop: 18,
  },
  primaryBtn: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#1E3A8A",
    height: 54,
    borderRadius: 16,
    paddingLeft: 22,
    paddingRight: 10,
    shadowColor: "#1E3A8A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  primaryArrowCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    height: 52,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    marginTop: 10,
  },
  secondaryBtnText: {
    color: "#1E3A8A",
    fontSize: 15,
    fontWeight: "700",
  },
  footerNote: {
    textAlign: "center",
    fontSize: 12,
    color: "#64748B",
    marginTop: 12,
  },
});
````

## File: src/screens/tenant/FindRoomsScreen.tsx
````typescript
import React, { useCallback, useEffect, useMemo, useState } from "react";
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
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { getImageSignedUrl, supabase } from "../../lib/supabase";
import {
  APPOINTMENT_TIME_SLOTS,
  ViewingAppointment,
  formatDateVN,
  getAppointmentStatusMeta,
  getUpcomingDateOptions,
  isValidFutureOrTodayDate,
  isValidTimeText,
} from "../../lib/appointments";

interface TenantAppointmentItem extends ViewingAppointment {
  room_name?: string;
  room_address?: string | null;
}

type RoomRecord = Record<string, any>;

interface RoomReview {
  id: string;
  rating: number;
  comment: string | null;
  landlord_reply: string | null;
  created_at: string;
  tenant_name: string;
}

const DISTRICTS = [
  "Tất cả",
  "Cầu Giấy",
  "Hà Đông",
  "Hoài Đức",
  "Đống Đa",
  "Nam Từ Liêm",
  "Thanh Xuân",
];

const PRICE_FILTERS: {
  id: "all" | "under2" | "2to35" | "above35";
  label: string;
}[] = [
  { id: "all", label: "Mọi mức giá" },
  { id: "under2", label: "Dưới 2 triệu" },
  { id: "2to35", label: "2 – 3,5 triệu" },
  { id: "above35", label: "Trên 3,5 triệu" },
];

const getRoomTitle = (room: RoomRecord) =>
  room.room_name ||
  room.name ||
  (room.room_number ? `Phòng ${room.room_number}` : "Phòng trọ");

const getRentPrice = (room: RoomRecord) =>
  Number(room.price ?? room.rent_price ?? 0);

const getElectricPrice = (room: RoomRecord) =>
  Number(room.elec_price ?? room.electric_price ?? 3500);

const getWaterPrice = (room: RoomRecord) =>
  Number(room.water_price ?? 25000);

const getInternetPrice = (room: RoomRecord) =>
  Number(room.internet_price ?? room.wifi_price ?? 100000);

const getDeposit = (room: RoomRecord) =>
  Number(room.deposit ?? room.deposit_amount ?? 0);

const formatVnd = (amount: number) =>
  `${Math.round(amount).toLocaleString("vi-VN")}đ`;

const formatShortMillion = (amount: number) => {
  if (!amount) return "Liên hệ";
  if (amount >= 1_000_000) {
    const mil = amount / 1_000_000;
    const formatted = Number.isInteger(mil)
      ? mil.toString()
      : mil.toFixed(1).replace(".", ",");
    return `${formatted} triệu/tháng`;
  }
  return `${formatVnd(amount)}/tháng`;
};

function resolveRoomImageStoragePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return trimmed;
  }
  const publicMarker = "/storage/v1/object/public/images/";
  const signMarker = "/storage/v1/object/sign/images/";
  const publicIdx = trimmed.indexOf(publicMarker);
  if (publicIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(publicIdx + publicMarker.length).split("?")[0],
    );
  }
  const signIdx = trimmed.indexOf(signMarker);
  if (signIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(signIdx + signMarker.length).split("?")[0],
    );
  }
  return null;
}

export default function FindRoomsScreen() {
  const insets = useSafeAreaInsets();
  const dateOptions = useMemo(() => getUpcomingDateOptions(), []);

  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [ratingSummary, setRatingSummary] = useState<
    Record<string, { avg: number; count: number }>
  >({});

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const [searchText, setSearchText] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("Tất cả");
  const [priceRange, setPriceRange] = useState<
    "all" | "under2" | "2to35" | "above35"
  >("all");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [selectedRoom, setSelectedRoom] = useState<RoomRecord | null>(null);
  const [landlordInfo, setLandlordInfo] = useState<{
    full_name?: string;
    phone?: string;
  } | null>(null);
  const [loadingLandlord, setLoadingLandlord] = useState(false);
  const [roomReviews, setRoomReviews] = useState<RoomReview[]>([]);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [signedImageUrls, setSignedImageUrls] = useState<Record<string, string>>(
    {},
  );
  const [currentTenantRoomId, setCurrentTenantRoomId] = useState<string | null>(
    null,
  );

  const [myAppointments, setMyAppointments] = useState<TenantAppointmentItem[]>([]);
  const [myAppointmentsModalVisible, setMyAppointmentsModalVisible] =
    useState(false);
  const [bookingModalVisible, setBookingModalVisible] = useState(false);
  const [bookingDate, setBookingDate] = useState(
    () => getUpcomingDateOptions()[1]?.value || "",
  );
  const [bookingTime, setBookingTime] = useState("09:00");
  const [bookingPhone, setBookingPhone] = useState("");
  const [bookingNote, setBookingNote] = useState("");
  const [tenantProfileName, setTenantProfileName] = useState("");
  const [submittingBooking, setSubmittingBooking] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const fetchEmptyRooms = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      let roomList: RoomRecord[] = [];
      const { data, error } = await supabase
        .from("rooms")
        .select("*")
        .eq("status", "empty")
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (!error && data) {
        roomList = data;
      } else {
        const fallback = await supabase
          .from("rooms")
          .select("*")
          .eq("status", "empty")
          .eq("is_active", true)
          .order("room_name", { ascending: true });
        if (!fallback.error && fallback.data) {
          roomList = fallback.data;
        }
      }

      setRooms(roomList);

      const signedPairs = await Promise.all(
        roomList.map(async (room) => {
          const storagePath = resolveRoomImageStoragePath(room.image_url);
          if (!storagePath) return null;
          const url = await getImageSignedUrl(storagePath);
          return url ? ([String(room.id), url] as const) : null;
        }),
      );
      const nextSignedMap: Record<string, string> = {};
      signedPairs.forEach((pair) => {
        if (pair) nextSignedMap[pair[0]] = pair[1];
      });
      setSignedImageUrls(nextSignedMap);

      const roomIds = roomList.map((r) => r.id).filter(Boolean);
      const [favRes, revRes, apptRes, profileRes] = await Promise.all([
        user
          ? supabase
              .from("favorite_rooms")
              .select("room_id")
              .eq("user_id", user.id)
          : Promise.resolve({ data: null }),
        roomIds.length > 0
          ? supabase
              .from("reviews")
              .select("room_id, rating")
              .in("room_id", roomIds)
          : Promise.resolve({ data: null }),
        user
          ? supabase
              .from("viewing_appointments")
              .select("*, rooms(room_name, address, district)")
              .eq("tenant_id", user.id)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: null }),
        user
          ? supabase
              .from("users")
              .select("full_name, phone, room_id")
              .eq("id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      if (favRes.data) {
        setFavoriteIds(new Set(favRes.data.map((f: any) => String(f.room_id))));
      }

      if (apptRes.data) {
        setMyAppointments(
          (apptRes.data as any[]).map((row) => ({
            ...row,
            room_name: row.rooms?.room_name || "Phòng trọ",
            room_address: row.rooms?.address || row.rooms?.district || null,
          })),
        );
      } else {
        setMyAppointments([]);
      }

      const profileData = profileRes.data;
      if (profileData) {
        setTenantProfileName(profileData.full_name || "");
        setCurrentTenantRoomId(profileData.room_id || null);
        const profilePhone = profileData.phone || "";
        if (profilePhone) {
          setBookingPhone((prev) => prev || profilePhone);
        }
      } else {
        setCurrentTenantRoomId(null);
      }

      if (revRes.data) {
        const grouped: Record<string, { sum: number; count: number }> = {};
        revRes.data.forEach((r: any) => {
          const id = String(r.room_id);
          if (!grouped[id]) grouped[id] = { sum: 0, count: 0 };
          grouped[id].sum += Number(r.rating || 5);
          grouped[id].count += 1;
        });

        const summary: Record<string, { avg: number; count: number }> = {};
        Object.keys(grouped).forEach((id) => {
          summary[id] = {
            avg: Number((grouped[id].sum / grouped[id].count).toFixed(1)),
            count: grouped[id].count,
          };
        });
        setRatingSummary(summary);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchEmptyRooms();
    }, [fetchEmptyRooms]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchEmptyRooms();
  };

  const toggleFavorite = async (roomId: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const alreadyFav = favoriteIds.has(roomId);
    const next = new Set(favoriteIds);
    if (alreadyFav) next.delete(roomId);
    else next.add(roomId);
    setFavoriteIds(next);

    if (alreadyFav) {
      await supabase
        .from("favorite_rooms")
        .delete()
        .eq("user_id", user.id)
        .eq("room_id", roomId);
    } else {
      await supabase
        .from("favorite_rooms")
        .insert({ user_id: user.id, room_id: roomId });
    }
  };

  const fetchReviewsForRoom = async (roomId: string) => {
    const { data: rows } = await supabase
      .from("reviews")
      .select("*")
      .eq("room_id", roomId)
      .order("created_at", { ascending: false });

    if (!rows || rows.length === 0) {
      setRoomReviews([]);
      return;
    }

    const tenantIds = Array.from(
      new Set(rows.map((r: any) => r.tenant_id).filter(Boolean)),
    );
    const nameMap: Record<string, string> = {};
    if (tenantIds.length > 0) {
      const { data: users } = await supabase
        .from("users")
        .select("id, full_name")
        .in("id", tenantIds);
      (users || []).forEach((u: any) => {
        nameMap[u.id] = u.full_name || "Sinh viên";
      });
    }

    setRoomReviews(
      rows.map((r: any) => ({
        id: r.id,
        rating: Number(r.rating || 5),
        comment: r.comment || null,
        landlord_reply: r.landlord_reply || null,
        created_at: r.created_at,
        tenant_name: nameMap[r.tenant_id] || "Sinh viên",
      })),
    );
  };

  const openRoomDetail = async (room: RoomRecord) => {
    setSelectedRoom(room);
    setLandlordInfo(null);
    setRoomReviews([]);

    const ownerId = room.landlord_id ?? room.owner_id ?? room.user_id;
    setLoadingLandlord(true);
    try {
      const tasks: Promise<any>[] = [fetchReviewsForRoom(String(room.id))];
      if (ownerId) {
        tasks.push(
          Promise.resolve(
            supabase
              .from("users")
              .select("full_name, phone")
              .eq("id", ownerId)
              .maybeSingle(),
          ).then(({ data }) => {
            if (data) setLandlordInfo(data);
          }),
        );
      }
      await Promise.all(tasks);
    } finally {
      setLoadingLandlord(false);
    }
  };

  const filteredRooms = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();

    return rooms.filter((room) => {
      const id = String(room.id);
      if (onlyFavorites && !favoriteIds.has(id)) {
        return false;
      }

      const title = getRoomTitle(room).toLowerCase();
      const address = String(room.address ?? "").toLowerCase();
      const district = String(room.district ?? "").toLowerCase();
      const desc = String(room.description ?? "").toLowerCase();
      const price = getRentPrice(room);

      if (
        keyword &&
        !title.includes(keyword) &&
        !address.includes(keyword) &&
        !district.includes(keyword) &&
        !desc.includes(keyword)
      ) {
        return false;
      }

      if (selectedDistrict !== "Tất cả") {
        const target = selectedDistrict.toLowerCase();
        if (!district.includes(target) && !address.includes(target)) {
          return false;
        }
      }

      if (priceRange === "under2" && !(price > 0 && price < 2_000_000)) {
        return false;
      }
      if (
        priceRange === "2to35" &&
        !(price >= 2_000_000 && price <= 3_500_000)
      ) {
        return false;
      }
      if (priceRange === "above35" && !(price > 3_500_000)) {
        return false;
      }

      return true;
    });
  }, [
    rooms,
    searchText,
    selectedDistrict,
    priceRange,
    onlyFavorites,
    favoriteIds,
  ]);

  const handleCallLandlord = () => {
    const rawPhone = landlordInfo?.phone ?? selectedRoom?.phone ?? "";
    const cleanPhone = String(rawPhone).replace(/\s+/g, "");

    if (!cleanPhone) {
      Alert.alert(
        "Chưa có số điện thoại",
        "Chủ trọ chưa cập nhật số điện thoại liên hệ cho phòng này.",
      );
      return;
    }

    Linking.openURL(`tel:${cleanPhone}`).catch(() => {
      Alert.alert("Không thể gọi", `Số điện thoại chủ trọ: ${cleanPhone}`);
    });
  };

  const activeAppointmentForSelectedRoom = useMemo(() => {
    if (!selectedRoom) return null;
    return (
      myAppointments.find(
        (a) =>
          String(a.room_id) === String(selectedRoom.id) &&
          (a.status === "pending" || a.status === "confirmed"),
      ) || null
    );
  }, [myAppointments, selectedRoom]);

  const activeAppointmentsCount = useMemo(
    () =>
      myAppointments.filter(
        (a) => a.status === "pending" || a.status === "confirmed",
      ).length,
    [myAppointments],
  );

  const openBookingModal = () => {
    if (!selectedRoom) return;
    if (activeAppointmentForSelectedRoom) {
      setMyAppointmentsModalVisible(true);
      return;
    }
    if (currentTenantRoomId) {
      Alert.alert(
        "Bạn đang thuê phòng khác",
        "Tài khoản của bạn hiện đang thuộc một phòng thuê khác. Vui lòng hoàn tất trả phòng cũ với chủ trọ trước khi đặt lịch thuê phòng mới.",
      );
      return;
    }
    setBookingDate(dateOptions[1]?.value || dateOptions[0]?.value || "");
    setBookingTime("09:00");
    setBookingNote("");
    setBookingModalVisible(true);
  };

  const handleSubmitBooking = async () => {
    Keyboard.dismiss();
    if (!selectedRoom) return;

    if (currentTenantRoomId) {
      Alert.alert(
        "Bạn đang thuê phòng khác",
        "Tài khoản của bạn hiện đang thuộc một phòng thuê khác. Vui lòng hoàn tất trả phòng cũ với chủ trọ trước khi đặt lịch thuê phòng mới.",
      );
      return;
    }

    if (!isValidFutureOrTodayDate(bookingDate)) {
      Alert.alert(
        "Ngày hẹn không hợp lệ",
        "Vui lòng chọn hoặc nhập ngày theo định dạng YYYY-MM-DD (từ hôm nay trở đi).",
      );
      return;
    }

    if (!isValidTimeText(bookingTime)) {
      Alert.alert(
        "Giờ hẹn không hợp lệ",
        "Vui lòng chọn khung giờ hoặc nhập đúng định dạng HH:MM (VD: 09:30).",
      );
      return;
    }

    const cleanPhone = bookingPhone.replace(/\s+/g, "").trim();
    if (cleanPhone.length < 9) {
      Alert.alert(
        "Thiếu số điện thoại",
        "Vui lòng nhập số điện thoại liên hệ để chủ trọ tiện xác nhận.",
      );
      return;
    }

    const landlordId =
      selectedRoom.landlord_id ?? selectedRoom.owner_id ?? selectedRoom.user_id;
    if (!landlordId) {
      Alert.alert(
        "Không thể đặt lịch",
        "Phòng này chưa có thông tin chủ trọ để gửi lịch hẹn.",
      );
      return;
    }

    setSubmittingBooking(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập hết hạn");

      const [{ data: latestRoom }, { data: existingAppts }] = await Promise.all([
        supabase
          .from("rooms")
          .select("status, is_active")
          .eq("id", selectedRoom.id)
          .maybeSingle(),
        supabase
          .from("viewing_appointments")
          .select("id")
          .eq("room_id", selectedRoom.id)
          .eq("tenant_id", user.id)
          .in("status", ["pending", "confirmed"])
          .limit(1),
      ]);

      if (!latestRoom || latestRoom.status !== "empty" || latestRoom.is_active === false) {
        setBookingModalVisible(false);
        setSelectedRoom(null);
        await fetchEmptyRooms();
        Alert.alert(
          "Phòng không còn trống",
          "Phòng này vừa được cho thuê hoặc ngừng hoạt động.",
        );
        return;
      }

      if (existingAppts && existingAppts.length > 0) {
        setBookingModalVisible(false);
        await fetchEmptyRooms();
        Alert.alert(
          "Đã có lịch hẹn",
          "Bạn đã có một lịch hẹn đang chờ xử lý cho phòng này.",
        );
        return;
      }

      const tenantName =
        tenantProfileName.trim() ||
        user.user_metadata?.full_name ||
        user.email ||
        "Sinh viên";

      const { error } = await supabase.from("viewing_appointments").insert({
        room_id: selectedRoom.id,
        landlord_id: landlordId,
        tenant_id: user.id,
        tenant_name: tenantName,
        tenant_phone: cleanPhone,
        scheduled_date: bookingDate.trim(),
        scheduled_time: bookingTime.trim(),
        note: bookingNote.trim() || null,
        status: "pending",
      });

      if (error) throw error;

      try {
        await supabase.from("notifications").insert({
          user_id: landlordId,
          title: "Yêu cầu hẹn xem phòng mới",
          content: `${tenantName} (${cleanPhone}) hẹn xem ${getRoomTitle(
            selectedRoom,
          )} lúc ${bookingTime.trim()} ngày ${formatDateVN(bookingDate.trim())}.`,
          is_read: false,
        });
      } catch {
        // Không chặn đặt lịch nếu thông báo lỗi tạm thời
      }

      setBookingModalVisible(false);
      await fetchEmptyRooms();
      Alert.alert(
        "Đã gửi lịch hẹn",
        `Yêu cầu xem ${getRoomTitle(
          selectedRoom,
        )} đã được gửi tới chủ trọ. Bạn có thể theo dõi trạng thái trong mục Lịch hẹn của tôi.`,
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Không thể gửi yêu cầu hẹn xem phòng.";
      Alert.alert("Lỗi đặt lịch", msg);
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleCancelAppointment = (appointment: TenantAppointmentItem) => {
    Alert.alert(
      "Hủy lịch xem phòng",
      `Bạn muốn hủy lịch xem ${appointment.room_name || "phòng trọ"} vào ${appointment.scheduled_time} ngày ${formatDateVN(
        appointment.scheduled_date,
      )}?`,
      [
        { text: "Không", style: "cancel" },
        {
          text: "Hủy lịch",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("viewing_appointments")
                .update({ status: "cancelled" })
                .eq("id", appointment.id)
                .in("status", ["pending", "confirmed"]);
              if (error) throw error;

              try {
                await supabase.from("notifications").insert({
                  user_id: appointment.landlord_id,
                  title: "Sinh viên đã hủy lịch xem phòng",
                  content: `${appointment.tenant_name} đã hủy lịch xem ${
                    appointment.room_name || "phòng trọ"
                  } lúc ${appointment.scheduled_time} ngày ${formatDateVN(
                    appointment.scheduled_date,
                  )}.`,
                  is_read: false,
                });
              } catch {
                // Bỏ qua nếu thông báo lỗi tạm thời
              }

              await fetchEmptyRooms();
            } catch (err: unknown) {
              const msg =
                err instanceof Error ? err.message : "Không thể hủy lịch hẹn";
              Alert.alert("Lỗi", msg);
            }
          },
        },
      ],
    );
  };

  const renderRoomCard = ({ item }: { item: RoomRecord }) => {
    const id = String(item.id);
    const resolvedImageUri =
      signedImageUrls[id] ??
      (typeof item.image_url === "string" && item.image_url.startsWith("http")
        ? item.image_url
        : null);
    const hasValidImage = Boolean(resolvedImageUri) && !brokenImages[id];
    const price = getRentPrice(item);
    const area = Number(item.area ?? 20);
    const district = item.district || "Hà Nội";
    const address = item.address || district;
    const isFav = favoriteIds.has(id);
    const ratingInfo = ratingSummary[id];

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.88}
        onPress={() => openRoomDetail(item)}
      >
        <View style={styles.imageWrap}>
          {hasValidImage ? (
            <Image
              source={{ uri: resolvedImageUri! }}
              style={styles.cardImage}
              resizeMode="cover"
              onError={() =>
                setBrokenImages((prev) => ({ ...prev, [id]: true }))
              }
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="home-outline" size={34} color="#94A3B8" />
              <Text style={styles.placeholderText}>Phòng trọ SmartTro</Text>
            </View>
          )}

          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusBadgeText}>Còn trống</Text>
          </View>

          <TouchableOpacity
            style={styles.heartBtn}
            onPress={() => toggleFavorite(id)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons
              name={isFav ? "heart" : "heart-outline"}
              size={20}
              color={isFav ? "#EF4444" : "#FFFFFF"}
            />
          </TouchableOpacity>

          {ratingInfo && (
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={11} color="#F59E0B" />
              <Text style={styles.ratingPillText}>
                {ratingInfo.avg} ({ratingInfo.count})
              </Text>
            </View>
          )}

          <View style={styles.areaPill}>
            <Ionicons name="expand-outline" size={12} color="#FFFFFF" />
            <Text style={styles.areaPillText}>{area}m²</Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardTopRow}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {getRoomTitle(item)}
            </Text>
            <Text style={styles.cardPrice}>{formatShortMillion(price)}</Text>
          </View>

          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={14} color="#64748B" />
            <Text style={styles.locationText} numberOfLines={1}>
              {address}
            </Text>
          </View>

          <View style={styles.chipRow}>
            <View style={styles.miniChip}>
              <Ionicons name="flash-outline" size={12} color="#D97706" />
              <Text style={styles.miniChipText}>
                Điện {formatVnd(getElectricPrice(item))}/kWh
              </Text>
            </View>
            <View style={styles.miniChip}>
              <Ionicons name="water-outline" size={12} color="#0284C7" />
              <Text style={styles.miniChipText}>
                Nước {formatVnd(getWaterPrice(item))}/m³
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const selectedRoomImageUri = selectedRoom
    ? signedImageUrls[String(selectedRoom.id)] ??
      (typeof selectedRoom.image_url === "string" &&
      selectedRoom.image_url.startsWith("http")
        ? selectedRoom.image_url
        : null)
    : null;

  return (
    <View style={styles.screen}>
      <View style={styles.filterHeader}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color="#64748B" />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm theo tên phòng, đường, quận..."
            placeholderTextColor="#94A3B8"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText("")}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {DISTRICTS.map((district) => {
            const active = selectedDistrict === district;
            return (
              <TouchableOpacity
                key={district}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedDistrict(district)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {district}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.filterScroll, { marginTop: 8 }]}
        >
          <TouchableOpacity
            style={[
              styles.favFilterChip,
              onlyFavorites && styles.favFilterChipActive,
            ]}
            onPress={() => setOnlyFavorites((prev) => !prev)}
          >
            <Ionicons
              name={onlyFavorites ? "heart" : "heart-outline"}
              size={13}
              color={onlyFavorites ? "#FFFFFF" : "#DC2626"}
            />
            <Text
              style={[
                styles.favFilterText,
                onlyFavorites && { color: "#FFFFFF" },
              ]}
            >
              Đã lưu ({favoriteIds.size})
            </Text>
          </TouchableOpacity>

          {PRICE_FILTERS.map((item) => {
            const active = priceRange === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.priceChip, active && styles.priceChipActive]}
                onPress={() => setPriceRange(item.id)}
              >
                <Text
                  style={[
                    styles.priceChipText,
                    active && styles.priceChipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#1E3A8A" />
        </View>
      ) : (
        <FlatList
          data={filteredRooms}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderRoomCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#1E3A8A"]}
            />
          }
          ListHeaderComponent={
            <View style={styles.resultBar}>
              <Text style={styles.resultText}>
                Tìm thấy{" "}
                <Text style={styles.resultCount}>{filteredRooms.length}</Text>{" "}
                phòng đang trống
              </Text>
              <TouchableOpacity
                style={styles.appointmentsPill}
                onPress={() => setMyAppointmentsModalVisible(true)}
              >
                <Ionicons name="calendar-outline" size={14} color="#1E3A8A" />
                <Text style={styles.appointmentsShortcut}>
                  Lịch hẹn của tôi
                  {activeAppointmentsCount > 0
                    ? ` (${activeAppointmentsCount})`
                    : ""}
                </Text>
              </TouchableOpacity>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="search-outline" size={42} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Chưa có phòng phù hợp</Text>
              <Text style={styles.emptyDesc}>
                Thử đổi khu vực, khoảng giá hoặc tắt bộ lọc "Đã lưu" để xem thêm
                phòng trống.
              </Text>
            </View>
          }
        />
      )}

      <Modal
        visible={Boolean(selectedRoom)}
        animationType="slide"
        onRequestClose={() => setSelectedRoom(null)}
      >
        {selectedRoom && (
          <KeyboardAvoidingView
            style={styles.modalScreen}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View
              style={[
                styles.modalTopBar,
                { paddingTop: Math.max(insets.top, 12) + 6 },
              ]}
            >
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setSelectedRoom(null)}
              >
                <Ionicons name="arrow-back" size={20} color="#0F172A" />
              </TouchableOpacity>
              <Text style={styles.modalHeaderTitle} numberOfLines={1}>
                {getRoomTitle(selectedRoom)}
              </Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => toggleFavorite(String(selectedRoom.id))}
              >
                <Ionicons
                  name={
                    favoriteIds.has(String(selectedRoom.id))
                      ? "heart"
                      : "heart-outline"
                  }
                  size={20}
                  color={
                    favoriteIds.has(String(selectedRoom.id))
                      ? "#EF4444"
                      : "#0F172A"
                  }
                />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalContent,
                {
                  paddingBottom:
                    24 + (Platform.OS === "android" ? keyboardHeight : 0),
                },
              ]}
            >
              {selectedRoomImageUri &&
              !brokenImages[String(selectedRoom.id)] ? (
                <Image
                  source={{ uri: selectedRoomImageUri }}
                  style={styles.modalImage}
                  resizeMode="cover"
                  onError={() =>
                    setBrokenImages((prev) => ({
                      ...prev,
                      [String(selectedRoom.id)]: true,
                    }))
                  }
                />
              ) : (
                <View style={styles.modalImagePlaceholder}>
                  <Ionicons name="home-outline" size={46} color="#94A3B8" />
                  <Text style={styles.placeholderText}>
                    Hình ảnh {getRoomTitle(selectedRoom)}
                  </Text>
                </View>
              )}

              <View style={styles.detailCard}>
                <View style={styles.detailTitleRow}>
                  <Text style={styles.detailTitle}>
                    {getRoomTitle(selectedRoom)}
                  </Text>
                  <View style={styles.detailStatusPill}>
                    <Text style={styles.detailStatusText}>Còn trống</Text>
                  </View>
                </View>

                <Text style={styles.detailPrice}>
                  {formatShortMillion(getRentPrice(selectedRoom))}
                </Text>

                <View style={styles.detailMetaRow}>
                  <View style={styles.detailMetaItem}>
                    <Ionicons
                      name="expand-outline"
                      size={16}
                      color="#1E3A8A"
                    />
                    <Text style={styles.detailMetaText}>
                      Diện tích: {Number(selectedRoom.area ?? 20)}m²
                    </Text>
                  </View>
                  <View style={styles.detailMetaItem}>
                    <Ionicons name="map-outline" size={16} color="#1E3A8A" />
                    <Text style={styles.detailMetaText}>
                      {selectedRoom.district || "Hà Nội"}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailAddressBox}>
                  <Ionicons name="location" size={16} color="#DC2626" />
                  <Text style={styles.detailAddressText}>
                    {selectedRoom.address ||
                      selectedRoom.district ||
                      "Liên hệ chủ trọ để nhận địa chỉ cụ thể"}
                  </Text>
                </View>
              </View>

              <View style={styles.detailCard}>
                <Text style={styles.sectionHeading}>Chi phí dịch vụ</Text>
                <View style={styles.serviceGrid}>
                  <View style={styles.serviceItem}>
                    <Text style={styles.serviceLabel}>Tiền điện</Text>
                    <Text style={styles.serviceValue}>
                      {formatVnd(getElectricPrice(selectedRoom))}/kWh
                    </Text>
                  </View>
                  <View style={styles.serviceItem}>
                    <Text style={styles.serviceLabel}>Tiền nước</Text>
                    <Text style={styles.serviceValue}>
                      {formatVnd(getWaterPrice(selectedRoom))}/m³
                    </Text>
                  </View>
                  <View style={styles.serviceItem}>
                    <Text style={styles.serviceLabel}>Internet / Wifi</Text>
                    <Text style={styles.serviceValue}>
                      {formatVnd(getInternetPrice(selectedRoom))}/tháng
                    </Text>
                  </View>
                  <View style={styles.serviceItem}>
                    <Text style={styles.serviceLabel}>Tiền cọc</Text>
                    <Text style={styles.serviceValue}>
                      {getDeposit(selectedRoom) > 0
                        ? formatVnd(getDeposit(selectedRoom))
                        : "Thỏa thuận"}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.detailCard}>
                <Text style={styles.sectionHeading}>Mô tả & Tiện ích</Text>
                <Text style={styles.descText}>
                  {selectedRoom.description ||
                    "Phòng thoáng mát, sạch sẽ, giờ giấc tự do, an ninh đảm bảo, đầy đủ điện nước riêng biệt và thanh toán minh bạch qua SmartTro."}
                </Text>
              </View>

              {currentTenantRoomId && (
                <View style={styles.rentingNoticeBanner}>
                  <Ionicons
                    name="information-circle"
                    size={18}
                    color="#B45309"
                  />
                  <Text style={styles.rentingNoticeText}>
                    Bạn đang thuê một phòng khác. Hãy kết thúc hợp đồng phòng
                    hiện tại trước khi đặt lịch chuyển sang phòng mới.
                  </Text>
                </View>
              )}

              {activeAppointmentForSelectedRoom && (
                <View style={styles.bookedBanner}>
                  <View style={styles.bookedBannerLeft}>
                    <Ionicons name="calendar" size={18} color="#1E3A8A" />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bookedBannerTitle}>
                        Bạn đã hẹn xem phòng này
                      </Text>
                      <Text style={styles.bookedBannerSub}>
                        {activeAppointmentForSelectedRoom.scheduled_time} ·{" "}
                        {formatDateVN(
                          activeAppointmentForSelectedRoom.scheduled_date,
                        )}{" "}
                        (
                        {
                          getAppointmentStatusMeta(
                            activeAppointmentForSelectedRoom.status,
                          ).label
                        }
                        )
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      handleCancelAppointment(activeAppointmentForSelectedRoom)
                    }
                  >
                    <Text style={styles.bookedCancelText}>Hủy</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.detailCard}>
                <Text style={styles.sectionHeading}>Liên hệ Chủ trọ</Text>
                {loadingLandlord ? (
                  <ActivityIndicator size="small" color="#1E3A8A" />
                ) : (
                  <View style={styles.landlordRow}>
                    <View style={styles.landlordAvatar}>
                      <Ionicons name="person" size={20} color="#1E3A8A" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.landlordName}>
                        {landlordInfo?.full_name || "Chủ nhà trọ SmartTro"}
                      </Text>
                      <Text style={styles.landlordPhone}>
                        {landlordInfo?.phone || "Bấm nút Gọi chủ trọ bên dưới"}
                      </Text>
                    </View>
                  </View>
                )}
              </View>

              <View style={styles.detailCard}>
                <Text style={styles.sectionHeading}>
                  Đánh giá phòng ({roomReviews.length})
                </Text>

                {roomReviews.length === 0 ? (
                  <Text style={styles.noReviewText}>
                    Chưa có đánh giá nào từ người từng thuê phòng này.
                  </Text>
                ) : (
                  roomReviews.map((rev) => (
                    <View key={rev.id} style={styles.reviewItem}>
                      <View style={styles.reviewTop}>
                        <Text style={styles.reviewAuthor}>
                          {rev.tenant_name}
                        </Text>
                        <View style={styles.starInline}>
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Ionicons
                              key={s}
                              name={s <= rev.rating ? "star" : "star-outline"}
                              size={12}
                              color={s <= rev.rating ? "#F59E0B" : "#CBD5E1"}
                            />
                          ))}
                        </View>
                      </View>
                      {rev.comment && (
                        <Text style={styles.reviewComment}>{rev.comment}</Text>
                      )}
                      {rev.landlord_reply && (
                        <View style={styles.landlordReplyBox}>
                          <Text style={styles.landlordReplyLabel}>
                            Chủ trọ phản hồi:
                          </Text>
                          <Text style={styles.landlordReplyText}>
                            {rev.landlord_reply}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))
                )}

                <Text style={styles.reviewHintText}>
                  * Chỉ người đang thuê phòng mới có thể gửi đánh giá tại mục
                  Phòng tôi.
                </Text>
              </View>
            </ScrollView>

            <View
              style={[
                styles.modalFooter,
                { paddingBottom: Math.max(insets.bottom, 12) + 6 },
              ]}
            >
              <TouchableOpacity
                style={styles.callBtn}
                activeOpacity={0.85}
                onPress={handleCallLandlord}
              >
                <Ionicons name="call" size={18} color="#FFFFFF" />
                <Text style={styles.callBtnText}>Gọi chủ trọ</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.scheduleBtn}
                activeOpacity={0.85}
                onPress={openBookingModal}
              >
                <Ionicons
                  name={
                    activeAppointmentForSelectedRoom
                      ? "calendar"
                      : "calendar-outline"
                  }
                  size={18}
                  color="#1E3A8A"
                />
                <Text style={styles.scheduleBtnText}>
                  {activeAppointmentForSelectedRoom
                    ? "Xem lịch đã hẹn"
                    : "Hẹn lịch xem phòng"}
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        )}
      </Modal>

      {/* Modal đặt lịch xem phòng */}
      <Modal
        visible={bookingModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setBookingModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.sheetOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.sheetCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 12) },
            ]}
          >
            <View style={styles.sheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Hẹn lịch xem phòng</Text>
                <Text style={styles.sheetSub} numberOfLines={1}>
                  {selectedRoom ? getRoomTitle(selectedRoom) : "Phòng trọ"}
                  {landlordInfo?.full_name
                    ? ` · Chủ trọ: ${landlordInfo.full_name}`
                    : ""}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setBookingModalVisible(false)}>
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.bookingLabel}>Chọn ngày xem phòng</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickDateRow}
              >
                {dateOptions.map((opt) => {
                  const active = bookingDate === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[
                        styles.quickDateChip,
                        active && styles.quickChipActive,
                      ]}
                      onPress={() => setBookingDate(opt.value)}
                    >
                      <Text
                        style={[
                          styles.quickDateLabel,
                          active && styles.quickChipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                      <Text
                        style={[
                          styles.quickDateSub,
                          active && styles.quickChipTextActive,
                        ]}
                      >
                        {opt.subLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <TextInput
                style={styles.bookingInput}
                value={bookingDate}
                onChangeText={setBookingDate}
                placeholder="YYYY-MM-DD (VD: 2026-12-15)"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.bookingLabel}>Chọn khung giờ</Text>
              <View style={styles.timeGrid}>
                {APPOINTMENT_TIME_SLOTS.map((slot) => {
                  const active = bookingTime === slot;
                  return (
                    <TouchableOpacity
                      key={slot}
                      style={[styles.timeChip, active && styles.quickChipActive]}
                      onPress={() => setBookingTime(slot)}
                    >
                      <Text
                        style={[
                          styles.timeChipText,
                          active && styles.quickChipTextActive,
                        ]}
                      >
                        {slot}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                style={styles.bookingInput}
                value={bookingTime}
                onChangeText={setBookingTime}
                placeholder="Hoặc nhập giờ HH:MM (VD: 15:30)"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.bookingLabel}>Số điện thoại liên hệ</Text>
              <TextInput
                style={styles.bookingInput}
                value={bookingPhone}
                onChangeText={setBookingPhone}
                keyboardType="phone-pad"
                placeholder="Nhập SĐT để chủ trọ liên hệ xác nhận"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.bookingLabel}>Ghi chú (không bắt buộc)</Text>
              <TextInput
                style={[styles.bookingInput, styles.bookingNoteInput]}
                value={bookingNote}
                onChangeText={setBookingNote}
                multiline
                placeholder="VD: Em đi cùng 1 bạn nữa, muốn xem thêm chỗ để xe..."
                placeholderTextColor="#94A3B8"
              />

              <TouchableOpacity
                style={[
                  styles.submitBookingBtn,
                  submittingBooking && { opacity: 0.6 },
                ]}
                onPress={handleSubmitBooking}
                disabled={submittingBooking}
              >
                {submittingBooking ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                    <Text style={styles.submitBookingText}>
                      Gửi yêu cầu hẹn xem
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Modal danh sách lịch hẹn của sinh viên */}
      <Modal
        visible={myAppointmentsModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMyAppointmentsModalVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <View
            style={[
              styles.sheetCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 12) },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Lịch hẹn xem phòng của tôi</Text>
              <TouchableOpacity
                onPress={() => setMyAppointmentsModalVisible(false)}
              >
                <Ionicons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            {myAppointments.length === 0 ? (
              <View style={styles.emptyAppointmentsBox}>
                <Ionicons name="calendar-outline" size={40} color="#94A3B8" />
                <Text style={styles.emptyTitle}>Chưa có lịch hẹn nào</Text>
                <Text style={styles.emptyDesc}>
                  Chọn một phòng đang trống và bấm "Hẹn lịch xem phòng" để đặt
                  lịch với chủ trọ.
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {myAppointments.map((appt) => {
                  const meta = getAppointmentStatusMeta(appt.status);
                  const canCancel =
                    appt.status === "pending" || appt.status === "confirmed";
                  return (
                    <View key={appt.id} style={styles.apptCard}>
                      <View style={styles.apptTopRow}>
                        <Text style={styles.apptRoomName} numberOfLines={1}>
                          {appt.room_name || "Phòng trọ"}
                        </Text>
                        <View
                          style={[
                            styles.apptBadge,
                            { backgroundColor: meta.bg },
                          ]}
                        >
                          <Text
                            style={[styles.apptBadgeText, { color: meta.color }]}
                          >
                            {meta.label}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.apptMeta}>
                        Thời gian: {appt.scheduled_time} ·{" "}
                        {formatDateVN(appt.scheduled_date)}
                      </Text>
                      {!!appt.room_address && (
                        <Text style={styles.apptMeta}>
                          Địa chỉ: {appt.room_address}
                        </Text>
                      )}
                      {!!appt.note && (
                        <Text style={styles.apptNote}>Ghi chú: {appt.note}</Text>
                      )}
                      {!!appt.landlord_note && (
                        <Text style={styles.apptLandlordNote}>
                          Phản hồi chủ trọ: {appt.landlord_note}
                        </Text>
                      )}
                      {canCancel && (
                        <TouchableOpacity
                          style={styles.cancelApptBtn}
                          onPress={() => handleCancelAppointment(appt)}
                        >
                          <Text style={styles.cancelApptBtnText}>
                            Hủy lịch hẹn
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F1F5F9" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  filterHeader: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: "#0F172A" },
  filterScroll: { gap: 8, paddingRight: 8 },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "#F1F5F9",
  },
  filterChipActive: { backgroundColor: "#1E3A8A" },
  filterChipText: { fontSize: 12, fontWeight: "600", color: "#475569" },
  filterChipTextActive: { color: "#FFFFFF" },
  favFilterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
  },
  favFilterChipActive: {
    backgroundColor: "#DC2626",
    borderColor: "#DC2626",
  },
  favFilterText: { fontSize: 11, fontWeight: "700", color: "#DC2626" },
  priceChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "#FFFFFF",
  },
  priceChipActive: { borderColor: "#1E3A8A", backgroundColor: "#EFF6FF" },
  priceChipText: { fontSize: 11, fontWeight: "600", color: "#64748B" },
  priceChipTextActive: { color: "#1E3A8A", fontWeight: "700" },
  listContent: { padding: 14, paddingBottom: 28 },
  resultBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  resultText: { fontSize: 13, color: "#475569" },
  resultCount: { fontWeight: "800", color: "#0F172A" },
  appointmentsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  appointmentsShortcut: { fontSize: 12, fontWeight: "700", color: "#1E3A8A" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginBottom: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  imageWrap: { height: 175, backgroundColor: "#E2E8F0", position: "relative" },
  cardImage: { width: "100%", height: "100%" },
  imagePlaceholder: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#E2E8F0",
    gap: 6,
  },
  placeholderText: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  statusBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#10B981",
  },
  statusBadgeText: { fontSize: 11, fontWeight: "700", color: "#065F46" },
  heartBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(15, 23, 42, 0.52)",
    justifyContent: "center",
    alignItems: "center",
  },
  ratingPill: {
    position: "absolute",
    bottom: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingPillText: { fontSize: 11, fontWeight: "700", color: "#0F172A" },
  areaPill: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  areaPillText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  cardBody: { padding: 14 },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: "800", color: "#0F172A" },
  cardPrice: { fontSize: 15, fontWeight: "800", color: "#EA580C" },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 10,
  },
  locationText: { flex: 1, fontSize: 13, color: "#64748B" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  miniChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  miniChipText: { fontSize: 11, fontWeight: "600", color: "#334155" },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 28,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 10,
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 19,
  },
  modalScreen: { flex: 1, backgroundColor: "#F1F5F9" },
  modalTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
  },
  modalCloseBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  modalHeaderTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
    marginHorizontal: 8,
  },
  modalContent: { paddingBottom: 24 },
  modalImage: { width: "100%", height: 230, backgroundColor: "#E2E8F0" },
  modalImagePlaceholder: {
    width: "100%",
    height: 210,
    backgroundColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  detailCard: {
    backgroundColor: "#FFFFFF",
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  detailTitleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  detailTitle: { flex: 1, fontSize: 20, fontWeight: "800", color: "#0F172A" },
  detailStatusPill: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  detailStatusText: { fontSize: 12, fontWeight: "700", color: "#15803D" },
  detailPrice: {
    fontSize: 21,
    fontWeight: "800",
    color: "#EA580C",
    marginTop: 6,
    marginBottom: 12,
  },
  detailMetaRow: { flexDirection: "row", gap: 16, marginBottom: 10 },
  detailMetaItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  detailMetaText: { fontSize: 13, fontWeight: "600", color: "#334155" },
  detailAddressBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    backgroundColor: "#F8FAFC",
    padding: 10,
    borderRadius: 10,
  },
  detailAddressText: {
    flex: 1,
    fontSize: 13,
    color: "#334155",
    lineHeight: 18,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 10,
  },
  serviceGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  serviceItem: {
    width: "48%",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 11,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  serviceLabel: { fontSize: 12, color: "#64748B", marginBottom: 3 },
  serviceValue: { fontSize: 14, fontWeight: "700", color: "#0F172A" },
  descText: { fontSize: 13, color: "#475569", lineHeight: 20 },
  landlordRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  landlordAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
  },
  landlordName: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  landlordPhone: { fontSize: 13, color: "#64748B", marginTop: 2 },
  noReviewText: {
    fontSize: 13,
    color: "#64748B",
    fontStyle: "italic",
    marginBottom: 10,
  },
  reviewItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  reviewTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  reviewAuthor: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  starInline: { flexDirection: "row", gap: 2 },
  reviewComment: { fontSize: 13, color: "#334155", lineHeight: 19 },
  landlordReplyBox: {
    marginTop: 6,
    backgroundColor: "#EFF6FF",
    borderLeftWidth: 3,
    borderLeftColor: "#1E3A8A",
    padding: 8,
    borderRadius: 6,
  },
  landlordReplyLabel: { fontSize: 11, fontWeight: "700", color: "#1E3A8A" },
  landlordReplyText: { fontSize: 12, color: "#334155", marginTop: 2 },
  writeReviewBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  writeReviewLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  pickStarsRow: { flexDirection: "row", gap: 6, marginBottom: 10 },
  reviewInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 10,
    minHeight: 68,
    textAlignVertical: "top",
    fontSize: 13,
    color: "#0F172A",
    marginBottom: 10,
  },
  sendReviewBtn: {
    backgroundColor: "#1E3A8A",
    height: 42,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  sendReviewBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  modalFooter: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },
  callBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#059669",
    height: 48,
    borderRadius: 12,
  },
  callBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  scheduleBtn: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderWidth: 1.5,
    borderColor: "#1E3A8A",
    height: 48,
    borderRadius: 12,
  },
  scheduleBtnText: { color: "#1E3A8A", fontSize: 14, fontWeight: "700" },
  reviewHintText: {
    fontSize: 12,
    color: "#64748B",
    fontStyle: "italic",
    marginTop: 10,
  },
  rentingNoticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  rentingNoticeText: {
    flex: 1,
    fontSize: 12,
    color: "#92400E",
    lineHeight: 17,
    fontWeight: "600",
  },
  bookedBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  bookedBannerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bookedBannerTitle: { fontSize: 13, fontWeight: "700", color: "#1E3A8A" },
  bookedBannerSub: { fontSize: 12, color: "#334155", marginTop: 2 },
  bookedCancelText: { fontSize: 13, fontWeight: "700", color: "#DC2626" },
  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.48)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 16,
    maxHeight: "86%",
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 10,
  },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: "#0F172A" },
  sheetSub: { fontSize: 12, color: "#64748B", marginTop: 2 },
  bookingLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 8,
    marginTop: 6,
  },
  quickDateRow: { gap: 8, paddingBottom: 10 },
  quickDateChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
    alignItems: "center",
  },
  quickDateLabel: { fontSize: 12, fontWeight: "700", color: "#0F172A" },
  quickDateSub: { fontSize: 11, color: "#64748B", marginTop: 2 },
  quickChipActive: {
    backgroundColor: "#1E3A8A",
    borderColor: "#1E3A8A",
  },
  quickChipTextActive: { color: "#FFFFFF" },
  timeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  timeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    backgroundColor: "#F8FAFC",
  },
  timeChipText: { fontSize: 13, fontWeight: "700", color: "#0F172A" },
  bookingInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
    marginBottom: 10,
  },
  bookingNoteInput: {
    minHeight: 74,
    textAlignVertical: "top",
  },
  submitBookingBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#1E3A8A",
    height: 48,
    borderRadius: 12,
    marginTop: 6,
    marginBottom: 8,
  },
  submitBookingText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  emptyAppointmentsBox: {
    alignItems: "center",
    paddingVertical: 30,
    paddingHorizontal: 16,
    gap: 8,
  },
  apptCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  apptTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  apptRoomName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  apptBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  apptBadgeText: { fontSize: 11, fontWeight: "700" },
  apptMeta: { fontSize: 13, color: "#475569", marginTop: 2 },
  apptNote: { fontSize: 12, color: "#334155", marginTop: 4 },
  apptLandlordNote: {
    fontSize: 12,
    color: "#1E3A8A",
    fontWeight: "600",
    marginTop: 4,
  },
  cancelApptBtn: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#FEE2E2",
  },
  cancelApptBtnText: { fontSize: 12, fontWeight: "700", color: "#DC2626" },
});
````

## File: src/screens/tenant/InvoiceDetailScreen.tsx
````typescript
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { getImageSignedUrl, supabase, uploadImage } from "../../lib/supabase";
import { TenantInvoice, TenantRoom } from "./TenantHomeScreen";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatMonthYear(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const vnDate = new Date(d.getTime() + VN_OFFSET_MS);
  const month = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  return `${month}/${vnDate.getUTCFullYear()}`;
}

function toAsciiUpper(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function extractStoragePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return trimmed.replace(/^\/+/, "");
  }
  const publicMarker = "/storage/v1/object/public/images/";
  const signMarker = "/storage/v1/object/sign/images/";
  const publicIdx = trimmed.indexOf(publicMarker);
  if (publicIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(publicIdx + publicMarker.length).split("?")[0],
    );
  }
  const signIdx = trimmed.indexOf(signMarker);
  if (signIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(signIdx + signMarker.length).split("?")[0],
    );
  }
  return null;
}

export default function InvoiceDetailScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { invoice, room }: { invoice: TenantInvoice; room: TenantRoom } =
    route.params;

  const [bank, setBank] = useState<{
    code: string;
    account: string;
    owner: string;
  }>({
    code: "MB",
    account: "",
    owner: "",
  });
  const [meterUrl, setMeterUrl] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [loadingExtra, setLoadingExtra] = useState(true);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadExtra = async () => {
      try {
        const [{ data: landlord }, signedMeter, signedProof] =
          await Promise.all([
            supabase
              .from("users")
              .select("*")
              .eq("id", room.landlord_id)
              .maybeSingle(),
            invoice.meter_img
              ? getImageSignedUrl(invoice.meter_img)
              : Promise.resolve(null),
            invoice.proof_img
              ? getImageSignedUrl(invoice.proof_img)
              : Promise.resolve(null),
          ]);

        if (!isMounted) return;
        if (landlord) {
          const row = landlord as Record<string, any>;
          const resolvedCode = String(
            row.bank_code ?? row.bank_name ?? row.bank_id ?? ""
          ).trim();
          const resolvedAccount = String(
            row.bank_account ??
              row.account_number ??
              row.bank_account_number ??
              ""
          ).trim();
          setBank({
            code: resolvedCode || "MB",
            account: resolvedAccount,
            owner: String(row.full_name ?? ""),
          });
        }
        setMeterUrl(signedMeter);
        setProofUrl(signedProof);
      } finally {
        if (isMounted) setLoadingExtra(false);
      }
    };

    loadExtra();
    return () => {
      isMounted = false;
    };
  }, [invoice.meter_img, invoice.proof_img, room.landlord_id]);

  const elecUsed = Math.max(0, invoice.elec_new - invoice.elec_old);
  const waterUsed = Math.max(0, invoice.water_new - invoice.water_old);
  const elecCost = elecUsed * Number(room.elec_price || 0);
  const waterCost = waterUsed * Number(room.water_price || 0);
  const monthLabel = formatMonthYear(invoice.created_at);

  const cleanRoom = toAsciiUpper(room.room_name);
  const transferInfo = `${cleanRoom} THANH TOAN T${monthLabel.replace("/", "")}`;
  const roundedAmount = Math.max(0, Math.round(Number(invoice.total_amount || 0)));
  const vietQrUrl = bank.account
    ? `https://img.vietqr.io/image/${encodeURIComponent(bank.code)}-${encodeURIComponent(bank.account)}-compact2.png?amount=${roundedAmount}&addInfo=${encodeURIComponent(
        transferInfo,
      )}`
    : null;

  const handleUploadProof = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Thiếu quyền",
          "Vui lòng cấp quyền truy cập thư viện ảnh để gửi biên lai.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.6,
      });

      if (result.canceled || !result.assets || result.assets.length === 0)
        return;

      setUploading(true);

      const { data: currentInvoice } = await supabase
        .from("invoices")
        .select("status, proof_img")
        .eq("id", invoice.id)
        .maybeSingle();

      if (currentInvoice?.status === "paid") {
        Alert.alert(
          "Đã thanh toán",
          "Hóa đơn này đã được chủ trọ xác nhận thanh toán trước đó.",
        );
        navigation.goBack();
        return;
      }

      const previousProofPath = extractStoragePath(
        currentInvoice?.proof_img ?? invoice.proof_img,
      );

      const filePath = await uploadImage(result.assets[0].uri, "proofs");
      if (!filePath) {
        Alert.alert(
          "Lỗi tải ảnh",
          "Không thể tải ảnh biên lai lên hệ thống. Vui lòng thử lại.",
        );
        return;
      }

      const newProofPath = extractStoragePath(filePath);

      const { data: updatedInvoice, error: updateErr } = await supabase
        .from("invoices")
        .update({ proof_img: filePath, status: "pending" })
        .eq("id", invoice.id)
        .neq("status", "paid")
        .select("id")
        .maybeSingle();

      if (updateErr || !updatedInvoice) {
        if (newProofPath) {
          try {
            await supabase.storage.from("images").remove([newProofPath]);
          } catch {
            // Bỏ qua nếu dọn file mới thất bại
          }
        }
        if (updateErr) throw updateErr;

        Alert.alert(
          "Đã thanh toán",
          "Hóa đơn này đã được chủ trọ xác nhận thanh toán trước đó.",
        );
        navigation.goBack();
        return;
      }

      if (previousProofPath && previousProofPath !== newProofPath) {
        try {
          await supabase.storage.from("images").remove([previousProofPath]);
        } catch {
          // Không chặn luồng chính nếu xóa file cũ trên Storage lỗi tạm thời
        }
      }

      if (room.landlord_id) {
        try {
          await supabase.from("notifications").insert({
            user_id: room.landlord_id,
            title: "Biên lai thanh toán mới",
            content: `${room.room_name} đã gửi biên lai thanh toán hóa đơn tháng ${monthLabel} (${Number(
              invoice.total_amount,
            ).toLocaleString("vi-VN")}đ). Vui lòng kiểm tra và xác nhận.`,
            is_read: false,
          });
        } catch {
          // Không chặn luồng gửi biên lai nếu thông báo lỗi tạm thời
        }
      }

      Alert.alert(
        "Đã gửi biên lai",
        "Hóa đơn đã chuyển sang trạng thái Chờ duyệt. Chủ trọ sẽ xác nhận sớm nhất!",
      );
      navigation.goBack();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Có lỗi xảy ra khi gửi biên lai";
      Alert.alert("Lỗi", message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingBottom: 24 + Math.max(insets.bottom, 16),
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Chi tiết hóa đơn tháng {monthLabel} — {room.room_name}
        </Text>

        <View style={styles.detailBox}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Tiền phòng:</Text>
            <Text style={styles.detailValue}>
              {Number(room.price).toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              Điện ({invoice.elec_old} → {invoice.elec_new} = {elecUsed} kWh):
            </Text>
            <Text style={styles.detailValue}>
              {elecCost.toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              Nước ({invoice.water_old} → {invoice.water_new} = {waterUsed} m³):
            </Text>
            <Text style={styles.detailValue}>
              {waterCost.toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Mạng Internet:</Text>
            <Text style={styles.detailValue}>
              {Number(room.internet_price).toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={[styles.detailRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>TỔNG CỘNG:</Text>
            <Text style={styles.totalValue}>
              {Number(invoice.total_amount).toLocaleString("vi-VN")}đ
            </Text>
          </View>
        </View>

        {loadingExtra ? (
          <ActivityIndicator
            size="small"
            color="#1E3A8A"
            style={{ marginTop: 8 }}
          />
        ) : meterUrl ? (
          <TouchableOpacity
            style={styles.meterPreviewWrap}
            onPress={() => setZoomImg(meterUrl)}
          >
            <View style={styles.meterHeader}>
              <Ionicons name="speedometer-outline" size={16} color="#1E3A8A" />
              <Text style={styles.meterTitle}>
                Ảnh công tơ đối chiếu (chạm để phóng to)
              </Text>
            </View>
            <Image source={{ uri: meterUrl }} style={styles.previewImg} />
          </TouchableOpacity>
        ) : (
          <Text style={styles.noImgText}>
            Chủ trọ không đính kèm ảnh công tơ cho hóa đơn này.
          </Text>
        )}
      </View>

      {invoice.status !== "paid" ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Thanh toán nhanh qua VietQR</Text>

          {loadingExtra ? (
            <ActivityIndicator
              size="small"
              color="#1E3A8A"
              style={{ marginVertical: 24 }}
            />
          ) : vietQrUrl ? (
            <>
              <Text style={styles.qrHint}>
                Mở app ngân hàng quét mã bên dưới — tự động điền đúng STK, số
                tiền và nội dung.
              </Text>
              <Image
                source={{ uri: vietQrUrl }}
                style={styles.qrImage}
                resizeMode="contain"
              />
              <View style={styles.bankInfoBox}>
                <Text style={styles.bankInfoText}>
                  Ngân hàng: <Text style={styles.bold}>{bank.code}</Text> • STK:{" "}
                  <Text style={styles.bold}>{bank.account}</Text>
                </Text>
                {bank.owner ? (
                  <Text style={styles.bankInfoText}>
                    Chủ TK: <Text style={styles.bold}>{bank.owner}</Text>
                  </Text>
                ) : null}
                <Text style={styles.bankInfoText}>
                  Nội dung: <Text style={styles.bold}>{transferInfo}</Text>
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.warnBox}>
              <Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
              <Text style={styles.warnText}>
                Chủ trọ chưa cấu hình tài khoản ngân hàng nhận VietQR.
              </Text>
            </View>
          )}

          {proofUrl && (
            <TouchableOpacity
              style={styles.proofBox}
              onPress={() => setZoomImg(proofUrl)}
            >
              <Text style={styles.proofLabel}>
                Ảnh biên lai bạn đã gửi (chạm để phóng to):
              </Text>
              <Image source={{ uri: proofUrl }} style={styles.previewImg} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.uploadBtn, uploading && styles.disabledBtn]}
            onPress={handleUploadProof}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="cloud-upload-outline"
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.uploadBtnText}>
                  {invoice.status === "pending"
                    ? "Tải lại ảnh biên lai chuyển khoản"
                    : "Tải ảnh biên lai chuyển khoản"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.card, styles.paidCard]}>
          <Ionicons name="checkmark-circle" size={26} color="#16A34A" />
          <Text style={styles.paidText}>
            Hóa đơn này đã được chủ trọ xác nhận thanh toán.
          </Text>
          {proofUrl && (
            <TouchableOpacity
              style={styles.viewProofBtn}
              onPress={() => setZoomImg(proofUrl)}
            >
              <Text style={styles.viewProofText}>Xem lại ảnh biên lai</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <Modal visible={!!zoomImg} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalBg}
          activeOpacity={1}
          onPress={() => setZoomImg(null)}
        >
          {zoomImg && (
            <Image
              source={{ uri: zoomImg }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
          )}
          <Text style={styles.closeHint}>Chạm bất kỳ đâu để đóng</Text>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F1F5F9", padding: 14 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 12,
  },
  detailBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  detailLabel: { fontSize: 13, color: "#475569", flex: 1, paddingRight: 8 },
  detailValue: { fontSize: 13, fontWeight: "600", color: "#0F172A" },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: "#CBD5E1",
    paddingTop: 10,
    marginTop: 4,
    marginBottom: 0,
  },
  totalLabel: { fontSize: 14, fontWeight: "800", color: "#1E3A8A" },
  totalValue: { fontSize: 18, fontWeight: "800", color: "#1E3A8A" },
  meterPreviewWrap: { marginTop: 4 },
  meterHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  meterTitle: { fontSize: 13, fontWeight: "700", color: "#1E3A8A" },
  previewImg: {
    width: "100%",
    height: 180,
    borderRadius: 10,
    resizeMode: "cover",
  },
  noImgText: { fontSize: 12, color: "#64748B", fontStyle: "italic" },
  qrHint: { fontSize: 12, color: "#64748B", marginBottom: 10, lineHeight: 18 },
  qrImage: { width: "100%", height: 290, marginBottom: 10 },
  bankInfoBox: {
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    marginBottom: 12,
    gap: 3,
  },
  bankInfoText: { fontSize: 12, color: "#1E3A8A" },
  bold: { fontWeight: "800" },
  warnBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  warnText: { color: "#DC2626", fontSize: 13, flex: 1, fontWeight: "600" },
  proofBox: { marginBottom: 12 },
  proofLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#D97706",
    marginBottom: 6,
  },
  uploadBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#059669",
    height: 48,
    borderRadius: 12,
  },
  uploadBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  disabledBtn: { opacity: 0.6 },
  paidCard: {
    backgroundColor: "#DCFCE7",
    borderColor: "#86EFAC",
    alignItems: "center",
    gap: 8,
  },
  paidText: {
    color: "#15803D",
    fontWeight: "700",
    fontSize: 14,
    textAlign: "center",
  },
  viewProofBtn: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
  },
  viewProofText: { color: "#15803D", fontWeight: "700", fontSize: 13 },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  zoomImage: { width: "100%", height: "78%" },
  closeHint: {
    color: "#E2E8F0",
    marginTop: 14,
    fontWeight: "600",
    fontSize: 13,
  },
});
````

## File: app.json
````json
{
  "expo": {
    "name": "SmartTro",
    "slug": "SmartTro",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "light",
    "plugins": [
      [
        "expo-image-picker",
        {
          "photosPermission": "Cho phép SmartTro truy cập ảnh để gửi báo cáo sự cố.",
          "cameraPermission": "Cho phép SmartTro dùng camera để chụp ảnh sự cố.",
          "microphonePermission": false
        }
      ]
    ],
    "ios": {
      "supportsTablet": true
    },
    "android": {
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/android-icon-foreground.png",
        "backgroundImage": "./assets/android-icon-background.png",
        "monochromeImage": "./assets/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
    "web": {
      "favicon": "./assets/favicon.png"
    }
  }
}
````

## File: src/screens/landlord/LandlordBillsScreen.tsx
````typescript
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
````

## File: src/screens/landlord/StatsScreen.tsx
````typescript
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabase";

interface RoomSummary {
  id: string;
  status: "empty" | "occupied";
  is_active: boolean | null;
}

interface InvoiceSummary {
  total_amount: number | string | null;
  status: string;
}

interface MaintenanceSummary {
  repair_cost: number | string | null;
}

interface Stats {
  emptyRooms: number;
  occupiedRooms: number;
  revenue: number;
  repairCosts: number;
  paidInvoices: number;
  totalInvoices: number;
}

const INITIAL_STATS: Stats = {
  emptyRooms: 0,
  occupiedRooms: 0,
  revenue: 0,
  repairCosts: 0,
  paidInvoices: 0,
  totalInvoices: 0,
};

function toAmount(value: number | string | null) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

function formatCurrency(value: number) {
  return `${Math.round(value).toLocaleString("vi-VN")} đ`;
}

function MetricCard({
  icon,
  iconBg,
  iconColor,
  label,
  value,
  valueColor,
  detail,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
  label: string;
  value: string;
  valueColor: string;
  detail: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View style={[styles.iconBadge, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={18} color={iconColor} />
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.metricDetail}>{detail}</Text>
    </View>
  );
}

export default function StatsScreen() {
  const [stats, setStats] = useState<Stats>(INITIAL_STATS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.");

      const { data: roomRows, error: roomError } = await supabase
        .from("rooms")
        .select("id, status, is_active")
        .eq("landlord_id", user.id);
      if (roomError) throw roomError;

      const allRooms = (roomRows ?? []) as RoomSummary[];
      const activeRooms = allRooms.filter((room) => room.is_active !== false);
      const occupiedRooms = activeRooms.filter(
        (room) => room.status === "occupied",
      ).length;
      const emptyRooms = activeRooms.filter(
        (room) => room.status === "empty",
      ).length;

      let revenue = 0;
      let repairCosts = 0;
      let paidInvoices = 0;
      let totalInvoices = 0;

      if (allRooms.length > 0) {
        const allRoomIds = allRooms.map((room) => room.id);
        const [invoiceResult, maintenanceResult] = await Promise.all([
          supabase
            .from("invoices")
            .select("total_amount, status")
            .in("room_id", allRoomIds),
          supabase
            .from("maintenance")
            .select("repair_cost")
            .in("room_id", allRoomIds),
        ]);
        if (invoiceResult.error) throw invoiceResult.error;
        if (maintenanceResult.error) throw maintenanceResult.error;

        const invoices = (invoiceResult.data ?? []) as InvoiceSummary[];
        totalInvoices = invoices.length;
        const paidList = invoices.filter((inv) => inv.status === "paid");
        paidInvoices = paidList.length;
        revenue = paidList.reduce(
          (sum, invoice) => sum + toAmount(invoice.total_amount),
          0,
        );
        repairCosts = ((maintenanceResult.data ?? []) as MaintenanceSummary[]).reduce(
          (sum, item) => sum + toAmount(item.repair_cost),
          0,
        );
      }

      setStats({
        emptyRooms,
        occupiedRooms,
        revenue,
        repairCosts,
        paidInvoices,
        totalInvoices,
      });
      setLoadError(null);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Không thể tải số liệu thống kê.";
      setLoadError(message);
      Alert.alert("Không tải được thống kê", message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats]),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loadStats();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  const totalRooms = stats.emptyRooms + stats.occupiedRooms;
  const occupancy =
    totalRooms === 0 ? 0 : Math.round((stats.occupiedRooms / totalRooms) * 100);
  const collectionRate =
    stats.totalInvoices === 0
      ? 0
      : Math.round((stats.paidInvoices / stats.totalInvoices) * 100);
  const net = stats.revenue - stats.repairCosts;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      showsVerticalScrollIndicator={false}
    >
      {loadError ? (
        <TouchableOpacity
          style={styles.errorBox}
          onPress={loadStats}
          accessibilityRole="button"
        >
          <Text style={styles.errorTitle}>Chưa tải đủ số liệu</Text>
          <Text style={styles.errorMessage}>{loadError}</Text>
          <Text style={styles.retryText}>Chạm để thử lại</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroLabelRow}>
            <View style={styles.heroIconWrap}>
              <Ionicons name="wallet-outline" size={16} color="#FFFFFF" />
            </View>
            <Text style={styles.heroLabel}>Lợi nhuận ròng</Text>
          </View>
          <View style={styles.heroPill}>
            <Text style={styles.heroPillText}>Tổng hợp</Text>
          </View>
        </View>
        <Text style={[styles.heroValue, net < 0 && { color: "#FCA5A5" }]}>
          {formatCurrency(net)}
        </Text>
        <Text style={styles.heroSub}>Doanh thu đã thu − chi phí sửa chữa</Text>
      </View>

      <View style={styles.cardsGrid}>
        <MetricCard
          icon="cash-outline"
          iconBg="#DCFCE7"
          iconColor="#059669"
          label="Doanh thu đã thu"
          value={formatCurrency(stats.revenue)}
          valueColor="#059669"
          detail="Từ hóa đơn đã thanh toán"
        />
        <MetricCard
          icon="construct-outline"
          iconBg="#FEF3C7"
          iconColor="#D97706"
          label="Chi phí sửa chữa"
          value={formatCurrency(stats.repairCosts)}
          valueColor="#C2410C"
          detail="Tổng chi phí bảo trì"
        />
        <MetricCard
          icon="home-outline"
          iconBg="#DBEAFE"
          iconColor="#1E3A8A"
          label="Phòng hoạt động"
          value={`${totalRooms} phòng`}
          valueColor="#1E3A8A"
          detail={`${stats.occupiedRooms} đang thuê · ${stats.emptyRooms} còn trống`}
        />
        <MetricCard
          icon="checkmark-done-circle-outline"
          iconBg="#CCFBF1"
          iconColor="#0F766E"
          label="Tình trạng thu"
          value={`${collectionRate}%`}
          valueColor="#0F766E"
          detail={`${stats.paidInvoices}/${stats.totalInvoices} hóa đơn đã đóng`}
        />
      </View>

      <View style={styles.occupancyCard}>
        <View style={styles.occupancyHeading}>
          <View>
            <Text style={styles.occupancyTitle}>Tỷ lệ lấp đầy</Text>
            <Text style={styles.occupancySub}>
              {stats.occupiedRooms}/{totalRooms} phòng đang có người thuê
            </Text>
          </View>
          <Text style={styles.occupancyPercent}>{occupancy}%</Text>
        </View>
        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: occupancy }}
        >
          <View style={[styles.progressFill, { width: `${occupancy}%` }]} />
        </View>
        {totalRooms === 0 ? (
          <Text style={styles.emptyHint}>
            Thêm phòng để bắt đầu theo dõi tỷ lệ lấp đầy.
          </Text>
        ) : null}
      </View>

      <Text style={styles.footnote}>
        Doanh thu và chi phí sửa chữa giữ nguyên lịch sử của cả các phòng đã ngừng hoạt động.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F1F5F9" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
  },
  content: { padding: 14, paddingBottom: 28 },
  heroCard: {
    backgroundColor: "#1E3A8A",
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    shadowColor: "#1E3A8A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  heroLabelRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  heroIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
  },
  heroLabel: { color: "#DBEAFE", fontSize: 14, fontWeight: "700" },
  heroPill: {
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  heroPillText: { color: "#E0E7FF", fontSize: 11, fontWeight: "700" },
  heroValue: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  heroSub: { color: "#BFDBFE", fontSize: 12, marginTop: 6 },
  cardsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  metricCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  iconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  metricLabel: { color: "#64748B", fontSize: 12, fontWeight: "600" },
  metricValue: { fontSize: 18, fontWeight: "800", marginTop: 4 },
  metricDetail: { color: "#64748B", fontSize: 11, lineHeight: 15, marginTop: 4 },
  occupancyCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  occupancyHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  occupancyTitle: { color: "#0F172A", fontSize: 15, fontWeight: "800" },
  occupancySub: { color: "#64748B", fontSize: 12, marginTop: 2 },
  occupancyPercent: { color: "#1E3A8A", fontSize: 22, fontWeight: "800" },
  progressTrack: {
    height: 10,
    backgroundColor: "#DBEAFE",
    borderRadius: 99,
    overflow: "hidden",
    marginTop: 14,
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#1E3A8A",
    borderRadius: 99,
  },
  emptyHint: { color: "#64748B", fontSize: 12, marginTop: 8 },
  footnote: {
    color: "#64748B",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 12,
    textAlign: "center",
  },
  errorBox: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  errorTitle: { color: "#B91C1C", fontWeight: "800", fontSize: 14 },
  errorMessage: { color: "#7F1D1D", fontSize: 12, marginTop: 4 },
  retryText: { color: "#1E3A8A", fontSize: 12, fontWeight: "800", marginTop: 8 },
});
````

## File: src/screens/maintenance/MaintenanceScreen.tsx
````typescript
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { Session } from "@supabase/supabase-js";
import { getImageSignedUrl, supabase, uploadImage } from "../../lib/supabase";

type Role = "landlord" | "tenant";
type MaintenanceStatus = "pending" | "done";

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

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function imageBucketPath(value: string | null): string | null {
  if (!value) return null;
  if (!value.startsWith("http")) return value;
  const marker = "/storage/v1/object/public/images/";
  const signedMarker = "/storage/v1/object/sign/images/";
  const markerAt = value.indexOf(marker);
  if (markerAt >= 0)
    return decodeURIComponent(
      value.slice(markerAt + marker.length).split("?")[0],
    );
  const signedAt = value.indexOf(signedMarker);
  if (signedAt >= 0)
    return decodeURIComponent(
      value.slice(signedAt + signedMarker.length).split("?")[0],
    );
  return null;
}

function MaintenanceCard({
  item,
  roomName,
  canResolve,
  onResolve,
}: {
  item: MaintenanceItem;
  roomName?: string;
  canResolve: boolean;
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
      return () => {
        active = false;
      };
    }
    setImageLoading(true);
    getImageSignedUrl(path)
      .then((url) => {
        if (active) {
          setImage(url);
          setImageError(!url);
        }
      })
      .finally(() => {
        if (active) setImageLoading(false);
      });
    return () => {
      active = false;
    };
  }, [item.image_url]);

  return (
    <View style={styles.card}>
      <View style={styles.cardHeading}>
        <View style={styles.cardHeadingText}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.cardMeta}>
            {roomName ? `${roomName} · ` : ""}
            {new Date(item.created_at).toLocaleDateString("vi-VN")}
          </Text>
        </View>
        <View
          style={[
            styles.statusChip,
            item.status === "done" ? styles.doneChip : styles.pendingChip,
          ]}
        >
          <Text
            style={[
              styles.statusText,
              item.status === "done" ? styles.doneText : styles.pendingText,
            ]}
          >
            {item.status === "done" ? "Đã hoàn thành" : "Đang chờ"}
          </Text>
        </View>
      </View>

      {!!item.description && (
        <Text style={styles.description}>{item.description}</Text>
      )}

      {!!item.image_url &&
        (imageLoading ? (
          <ActivityIndicator style={styles.photoLoading} color="#1E3A8A" />
        ) : image && !imageError ? (
          <Image
            source={{ uri: image }}
            style={styles.photo}
            resizeMode="cover"
          />
        ) : (
          <Text style={styles.imageError}>Không tải được ảnh đính kèm.</Text>
        ))}

      {item.status === "done" ? (
        <View style={styles.costPill}>
          <Ionicons name="cash-outline" size={14} color="#15803D" />
          <Text style={styles.costLabel}>
            Chi phí sửa chữa:{" "}
            {Number(item.repair_cost || 0).toLocaleString("vi-VN")} đ
          </Text>
        </View>
      ) : canResolve ? (
        <TouchableOpacity
          style={styles.resolveButton}
          onPress={() => onResolve(item)}
          accessibilityRole="button"
        >
          <Ionicons name="checkmark-circle-outline" size={16} color="#1E3A8A" />
          <Text style={styles.resolveButtonText}>Cập nhật xử lý</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export default function MaintenanceScreen({
  role,
  session: providedSession,
}: MaintenanceScreenProps) {
  const [session, setSession] = useState<Session | null>(
    providedSession ?? null,
  );
  const [tenantRoomId, setTenantRoomId] = useState<string | null>(null);
  const [tenantLandlordId, setTenantLandlordId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [roomNames, setRoomNames] = useState<Record<string, string>>({});
  const [items, setItems] = useState<MaintenanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string | null>(null);

  const [resolveItem, setResolveItem] = useState<MaintenanceItem | null>(null);
  const [repairCost, setRepairCost] = useState("0");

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
      if (!user)
        throw new Error("Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.");

      if (role === "tenant") {
        const { data: profile, error: profileError } = await supabase
          .from("users")
          .select("room_id")
          .eq("id", user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        const roomId = profile?.room_id ?? null;
        setTenantRoomId(roomId);
        if (!roomId) {
          setTenantLandlordId(null);
          setRooms([]);
          setItems([]);
          setRoomNames({});
          return;
        }
        const [{ data, error }, { data: room, error: roomError }] =
          await Promise.all([
            supabase
              .from("maintenance")
              .select("*")
              .eq("room_id", roomId)
              .order("created_at", { ascending: false }),
            supabase
              .from("rooms")
              .select("id, room_name, landlord_id")
              .eq("id", roomId)
              .maybeSingle(),
          ]);
        if (error) throw error;
        if (roomError) throw roomError;
        setItems((data ?? []) as MaintenanceItem[]);
        setTenantLandlordId(room?.landlord_id ?? null);
        setRoomNames(room ? { [room.id]: room.room_name } : {});
        return;
      }

      const { data: landlordRooms, error: roomsError } = await supabase
        .from("rooms")
        .select("id, room_name, landlord_id")
        .eq("landlord_id", user.id)
        .order("room_name", { ascending: true });
      if (roomsError) throw roomsError;
      const ownedRooms = (landlordRooms ?? []) as RoomOption[];
      setRooms(ownedRooms);
      setRoomNames(
        Object.fromEntries(ownedRooms.map((room) => [room.id, room.room_name])),
      );
      if (!ownedRooms.length) {
        setItems([]);
        return;
      }
      const { data, error } = await supabase
        .from("maintenance")
        .select("*")
        .in(
          "room_id",
          ownedRooms.map((room) => room.id),
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      setItems((data ?? []) as MaintenanceItem[]);
    } catch (error: unknown) {
      Alert.alert(
        "Không tải được báo cáo sự cố",
        errorMessage(error, "Vui lòng thử lại."),
      );
    } finally {
      setLoading(false);
    }
  }, [role, session]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  const pickPhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Cần quyền truy cập ảnh",
          "Hãy cho phép truy cập thư viện ảnh để đính kèm hình chỗ hỏng.",
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.6,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setPhotoUri(asset.uri);
      setPhotoName(asset.fileName || "Ảnh hiện trường");
    } catch (error: unknown) {
      Alert.alert(
        "Không chọn được ảnh",
        errorMessage(error, "Vui lòng thử lại."),
      );
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Cần quyền dùng camera",
          "Hãy cho phép dùng camera để chụp ảnh chỗ hỏng.",
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.6,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      setPhotoUri(asset.uri);
      setPhotoName(asset.fileName || "Ảnh hiện trường");
    } catch (error: unknown) {
      Alert.alert(
        "Không chụp được ảnh",
        errorMessage(error, "Vui lòng thử lại."),
      );
    }
  };

  const submitReport = async () => {
    if (!session?.user) {
      Alert.alert(
        "Phiên đăng nhập hết hạn",
        "Hãy đăng nhập lại rồi gửi báo cáo.",
      );
      return;
    }
    if (!tenantRoomId) {
      Alert.alert(
        "Chưa tham gia phòng",
        "Hãy liên kết tài khoản với phòng trọ trước khi gửi báo cáo.",
      );
      return;
    }
    if (!title.trim()) {
      Alert.alert("Thiếu tiêu đề", "Hãy nhập nội dung ngắn gọn về chỗ hỏng.");
      return;
    }
    setSaving(true);
    try {
      let imagePath: string | null = null;
      if (photoUri) {
        imagePath = await uploadImage(
          photoUri,
          `maintenance/${session.user.id}`,
        );
        if (!imagePath)
          throw new Error(
            "Tải ảnh lên không thành công. Hãy thử chọn ảnh khác hoặc gửi lại.",
          );
      }
      const cleanTitle = title.trim();
      const { error } = await supabase.from("maintenance").insert({
        room_id: tenantRoomId,
        title: cleanTitle,
        description: description.trim() || null,
        image_url: imagePath,
        status: "pending",
        repair_cost: 0,
      });
      if (error) throw error;

      // Gửi thông báo tức thời cho Chủ trọ
      if (tenantLandlordId) {
        try {
          await supabase.from("notifications").insert({
            user_id: tenantLandlordId,
            title: "Báo cáo sự cố mới",
            content: `${roomNames[tenantRoomId] || "Phòng trọ"} báo hỏng: ${cleanTitle}`,
            is_read: false,
          });
        } catch {
          // Không chặn báo cáo nếu thông báo lỗi tạm thời
        }
      }

      setTitle("");
      setDescription("");
      setPhotoUri(null);
      setPhotoName(null);
      Alert.alert("Đã gửi báo cáo", "Chủ trọ đã nhận được yêu cầu sửa chữa.");
      await loadData();
    } catch (error: unknown) {
      Alert.alert(
        "Gửi báo cáo chưa thành công",
        errorMessage(error, "Vui lòng thử lại."),
      );
    } finally {
      setSaving(false);
    }
  };

  const completeReport = async () => {
    if (!resolveItem || !session?.user) return;
    const cost = Number(repairCost.trim());
    if (!Number.isFinite(cost) || cost < 0) {
      Alert.alert("Chi phí chưa hợp lệ", "Nhập số tiền bằng 0 hoặc lớn hơn.");
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase
        .from("maintenance")
        .update({ status: "done", repair_cost: cost })
        .eq("id", resolveItem.id)
        .eq("status", "pending");
      if (updateError) throw updateError;

      setResolveItem(null);
      try {
        const { data: tenantProfiles, error: tenantError } = await supabase
          .from("users")
          .select("id")
          .eq("room_id", resolveItem.room_id)
          .eq("role", "tenant");
        if (tenantError) throw tenantError;
        if (!tenantProfiles || tenantProfiles.length === 0)
          throw new Error("Không tìm thấy tài khoản người thuê trong phòng.");
        const notificationsPayload = tenantProfiles.map((tenant) => ({
          user_id: tenant.id,
          title: "Yêu cầu sửa chữa đã hoàn thành",
          content: `${roomNames[resolveItem.room_id] || "Phòng của bạn"}: ${resolveItem.title}. Chi phí sửa chữa ${cost.toLocaleString("vi-VN")} đ.`,
          is_read: false,
        }));
        const { error: notificationError } = await supabase
          .from("notifications")
          .insert(notificationsPayload);
        if (notificationError) throw notificationError;
        Alert.alert(
          "Đã hoàn thành",
          "Đã cập nhật chi phí sửa chữa và gửi thông báo cho người thuê.",
        );
      } catch (notificationFailure: unknown) {
        Alert.alert(
          "Đã cập nhật sự cố",
          `Trạng thái và chi phí đã lưu, nhưng chưa gửi được thông báo: ${errorMessage(notificationFailure, "Lỗi không xác định")}`,
        );
      }
      await loadData();
    } catch (error: unknown) {
      Alert.alert(
        "Chưa cập nhật được sự cố",
        errorMessage(error, "Vui lòng thử lại."),
      );
    } finally {
      setSaving(false);
    }
  };

  const renderTenantForm = () => (
    <View style={styles.formCard}>
      <Text style={styles.sectionTitle}>Gửi yêu cầu sửa chữa</Text>
      <Text style={styles.helpText}>
        Mô tả sự cố và đính kèm ảnh để chủ trọ kiểm tra.
      </Text>
      <Text style={styles.label}>Tiêu đề sự cố *</Text>
      <TextInput
        style={styles.input}
        placeholder="Ví dụ: Vòi nước bị rò"
        placeholderTextColor="#94A3B8"
        value={title}
        onChangeText={setTitle}
        maxLength={100}
      />
      <Text style={styles.label}>Mô tả</Text>
      <TextInput
        style={[styles.input, styles.multilineInput]}
        placeholder="Mô tả vị trí và tình trạng hỏng"
        placeholderTextColor="#94A3B8"
        value={description}
        onChangeText={setDescription}
        multiline
        textAlignVertical="top"
        maxLength={1000}
      />
      <View style={styles.photoActions}>
        <TouchableOpacity
          style={[styles.photoButton, styles.photoAction]}
          onPress={pickPhoto}
          accessibilityRole="button"
        >
          <Ionicons name="image-outline" size={18} color="#1E3A8A" />
          <Text style={styles.photoButtonText}>
            {photoName ? "Chọn ảnh khác" : "Thư viện ảnh"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.photoButton, styles.photoAction]}
          onPress={takePhoto}
          accessibilityRole="button"
        >
          <Ionicons name="camera-outline" size={18} color="#1E3A8A" />
          <Text style={styles.photoButtonText}>Chụp ảnh</Text>
        </TouchableOpacity>
      </View>
      {photoUri && (
        <View style={styles.previewWrap}>
          <Image
            source={{ uri: photoUri }}
            style={styles.photo}
            resizeMode="cover"
          />
          <TouchableOpacity
            style={styles.removePhotoBtn}
            onPress={() => {
              setPhotoUri(null);
              setPhotoName(null);
            }}
          >
            <Ionicons name="close-circle" size={24} color="#DC2626" />
          </TouchableOpacity>
        </View>
      )}
      <TouchableOpacity
        style={[styles.primaryButton, saving && styles.disabledButton]}
        onPress={submitReport}
        disabled={saving}
        accessibilityRole="button"
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="send-outline" size={17} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>Gửi báo cáo</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  const pending = items.filter((item) => item.status === "pending");
  const done = items.filter((item) => item.status === "done");

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {role === "tenant" ? (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListHeaderComponent={
            <>
              {!tenantRoomId ? (
                <View style={styles.notice}>
                  <Ionicons
                    name="alert-circle-outline"
                    size={18}
                    color="#92400E"
                  />
                  <Text style={styles.noticeText}>
                    Tài khoản chưa được liên kết với phòng trọ.
                  </Text>
                </View>
              ) : (
                renderTenantForm()
              )}
              <Text style={styles.listSectionTitle}>
                Yêu cầu của bạn ({items.length})
              </Text>
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="build-outline" size={38} color="#94A3B8" />
              <Text style={styles.emptyText}>
                {tenantRoomId
                  ? "Bạn chưa gửi yêu cầu sửa chữa nào."
                  : "Tham gia phòng để sử dụng chức năng này."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <MaintenanceCard
              item={item}
              roomName={roomNames[item.room_id]}
              canResolve={false}
              onResolve={() => undefined}
            />
          )}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          ListHeaderComponent={
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryValue, { color: "#C2410C" }]}>
                  {pending.length}
                </Text>
                <Text style={styles.summaryLabel}>Đang chờ xử lý</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryValue, { color: "#15803D" }]}>
                  {done.length}
                </Text>
                <Text style={styles.summaryLabel}>Đã hoàn thành</Text>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="checkmark-done-circle-outline"
                size={40}
                color="#94A3B8"
              />
              <Text style={styles.emptyText}>
                {rooms.length
                  ? "Chưa có báo cáo sự cố nào."
                  : "Bạn chưa có phòng trọ nào."}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <MaintenanceCard
              item={item}
              roomName={roomNames[item.room_id]}
              canResolve={true}
              onResolve={(selected) => {
                setRepairCost(String(selected.repair_cost || 0));
                setResolveItem(selected);
              }}
            />
          )}
        />
      )}

      <Modal
        visible={!!resolveItem}
        transparent
        animationType="fade"
        onRequestClose={() => setResolveItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Hoàn thành sửa chữa</Text>
            <Text style={styles.helpText}>
              {resolveItem?.title}
              {resolveItem ? ` · ${roomNames[resolveItem.room_id] || ""}` : ""}
            </Text>
            <Text style={styles.label}>Chi phí sửa chữa (đ)</Text>
            <TextInput
              style={styles.input}
              value={repairCost}
              onChangeText={(value) =>
                setRepairCost(value.replace(/[^0-9]/g, ""))
              }
              keyboardType="number-pad"
              placeholder="0"
              placeholderTextColor="#94A3B8"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => setResolveItem(null)}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Để sau</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  styles.modalPrimary,
                  saving && styles.disabledButton,
                ]}
                onPress={completeReport}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>Đã hoàn thành</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F1F5F9" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
  },
  listContent: { padding: 14, paddingBottom: 30, flexGrow: 1 },
  summaryRow: { flexDirection: "row", gap: 10, marginBottom: 4 },
  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  summaryValue: { fontSize: 20, fontWeight: "800" },
  summaryLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 4,
  },
  listSectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },
  helpText: {
    color: "#64748B",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 12,
  },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  label: {
    color: "#334155",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
    marginBottom: 12,
  },
  multilineInput: { minHeight: 84 },
  photoActions: { flexDirection: "row", gap: 10, marginBottom: 12 },
  photoAction: { flex: 1 },
  photoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 44,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
  },
  photoButtonText: { color: "#1E3A8A", fontWeight: "700", fontSize: 13 },
  previewWrap: { position: "relative", marginBottom: 12 },
  removePhotoBtn: { position: "absolute", top: 8, right: 8 },
  photo: {
    width: "100%",
    height: 180,
    borderRadius: 10,
    backgroundColor: "#E2E8F0",
    marginTop: 10,
  },
  photoLoading: { height: 100 },
  imageError: { color: "#64748B", fontSize: 13, marginVertical: 8 },
  primaryButton: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#1E3A8A",
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  disabledButton: { opacity: 0.6 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 14,
    marginTop: 10,
  },
  cardHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  cardHeadingText: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
  cardMeta: { fontSize: 12, color: "#64748B", marginTop: 3 },
  statusChip: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  pendingChip: { backgroundColor: "#FFEDD5" },
  doneChip: { backgroundColor: "#DCFCE7" },
  statusText: { fontSize: 11, fontWeight: "700" },
  pendingText: { color: "#C2410C" },
  doneText: { color: "#15803D" },
  description: {
    fontSize: 13,
    color: "#334155",
    lineHeight: 19,
    marginTop: 8,
  },
  resolveButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 12,
    backgroundColor: "#EFF6FF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  resolveButtonText: { color: "#1E3A8A", fontWeight: "700", fontSize: 13 },
  costPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    marginTop: 10,
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  costLabel: { color: "#15803D", fontWeight: "700", fontSize: 12 },
  emptyBox: { alignItems: "center", marginTop: 40, paddingHorizontal: 24 },
  emptyText: {
    textAlign: "center",
    color: "#64748B",
    fontSize: 13,
    marginTop: 8,
  },
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    padding: 12,
    backgroundColor: "#FEF3C7",
    marginBottom: 14,
  },
  noticeText: { color: "#92400E", fontWeight: "600", flex: 1, fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 18 },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 4,
  },
  cancelButton: {
    height: 48,
    paddingHorizontal: 16,
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
  },
  cancelButtonText: { color: "#475569", fontWeight: "700" },
  modalPrimary: { flexGrow: 1 },
});
````

## File: src/screens/landlord/BankSettingScreen.tsx
````typescript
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
````

## File: src/screens/landlord/RecordMeterScreen.tsx
````typescript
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
````

## File: src/screens/landlord/RoomsScreen.tsx
````typescript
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
import { getImageSignedUrl, supabase, uploadImage } from '../../lib/supabase';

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

function resolveRoomImageStoragePath(value: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return trimmed;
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
    const storagePath = resolveRoomImageStoragePath(trimmed);
    if (!storagePath) {
      setPreviewImageUrl(trimmed);
      return () => {
        active = false;
      };
    }
    getImageSignedUrl(storagePath).then((url) => {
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
          const storagePath = resolveRoomImageStoragePath(room.image_url);
          if (!storagePath) return null;
          const url = await getImageSignedUrl(storagePath);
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
    setPrice(String(room.price));
    setElecPrice(String(room.elec_price));
    setWaterPrice(String(room.water_price));
    setInternetPrice(String(room.internet_price));
    setDeposit(String(room.deposit || 0));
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

      const payload = {
        room_name: roomName.trim(),
        price: Number(price) || 0,
        elec_price: Number(elecPrice) || 3500,
        water_price: Number(waterPrice) || 25000,
        internet_price: Number(internetPrice) || 100000,
        deposit: Number(deposit) || 0,
        contract_end: trimmedDate || null,
        image_url: imageUrl.trim() || null,
        district: district.trim() || null,
        address: address.trim() || null,
        area: Number(area) || 20,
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
                    onChangeText={setArea}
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
````

## File: src/screens/tenant/TenantHomeScreen.tsx
````typescript
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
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
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "../../lib/supabase";
import {
  ViewingAppointment,
  formatDateVN,
  getAppointmentStatusMeta,
} from "../../lib/appointments";

interface TenantAppointmentItem extends ViewingAppointment {
  room_name?: string;
  room_address?: string | null;
}

export interface TenantRoom {
  id: string;
  landlord_id: string;
  room_name: string;
  price: number;
  elec_price: number;
  water_price: number;
  internet_price: number;
  status: "empty" | "occupied";
  contract_end: string | null;
  deposit: number;
  image_url?: string | null;
  address?: string | null;
  district?: string | null;
  area?: number | null;
}

export interface TenantInvoice {
  id: string;
  room_id: string;
  elec_old: number;
  elec_new: number;
  water_old: number;
  water_new: number;
  total_amount: number;
  meter_img: string | null;
  proof_img: string | null;
  status: "unpaid" | "pending" | "paid";
  created_at: string;
}

function formatMonthYear(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${month}/${d.getFullYear()}`;
}

export default function TenantHomeScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [room, setRoom] = useState<TenantRoom | null>(null);
  const [invoices, setInvoices] = useState<TenantInvoice[]>([]);
  const [appointments, setAppointments] = useState<TenantAppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [brokenImg, setBrokenImg] = useState(false);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) return;

      const { data: profile, error: profileErr } = await supabase
        .from("users")
        .select("room_id")
        .eq("id", user.id)
        .maybeSingle();

      if (profileErr) throw profileErr;

      if (profile?.room_id) {
        const [
          { data: roomData, error: roomErr },
          { data: invData, error: invErr },
        ] = await Promise.all([
          supabase
            .from("rooms")
            .select("*")
            .eq("id", profile.room_id)
            .maybeSingle(),
          supabase
            .from("invoices")
            .select("*")
            .eq("room_id", profile.room_id)
            .order("created_at", { ascending: false }),
        ]);

        if (roomErr) throw roomErr;
        if (invErr) throw invErr;

        setRoom((roomData as TenantRoom) || null);
        setBrokenImg(false);
        setInvoices((invData as TenantInvoice[]) || []);
        setAppointments([]);
      } else {
        setRoom(null);
        setInvoices([]);
        const { data: apptData } = await supabase
          .from("viewing_appointments")
          .select("*, rooms(room_name, address, district)")
          .eq("tenant_id", user.id)
          .order("created_at", { ascending: false });

        setAppointments(
          ((apptData as any[]) || []).map((row) => ({
            ...row,
            room_name: row.rooms?.room_name || "Phòng trọ",
            room_address: row.rooms?.address || row.rooms?.district || null,
          })),
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Không thể tải dữ liệu phòng trọ";
      Alert.alert("Lỗi tải dữ liệu", message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadData();
    } finally {
      setRefreshing(false);
    }
  };

  const handleCancelAppointment = (appointment: TenantAppointmentItem) => {
    Alert.alert(
      "Hủy lịch xem phòng",
      `Bạn muốn hủy lịch xem ${appointment.room_name || "phòng trọ"} vào ${appointment.scheduled_time} ngày ${formatDateVN(
        appointment.scheduled_date,
      )}?`,
      [
        { text: "Không", style: "cancel" },
        {
          text: "Hủy lịch",
          style: "destructive",
          onPress: async () => {
            try {
              const { error } = await supabase
                .from("viewing_appointments")
                .update({ status: "cancelled" })
                .eq("id", appointment.id);
              if (error) throw error;

              try {
                await supabase.from("notifications").insert({
                  user_id: appointment.landlord_id,
                  title: "Sinh viên đã hủy lịch xem phòng",
                  content: `${appointment.tenant_name} đã hủy lịch xem ${
                    appointment.room_name || "phòng trọ"
                  } lúc ${appointment.scheduled_time} ngày ${formatDateVN(
                    appointment.scheduled_date,
                  )}.`,
                  is_read: false,
                });
              } catch {
                // Bỏ qua nếu thông báo lỗi tạm thời
              }

              await loadData();
            } catch (err: unknown) {
              const message =
                err instanceof Error ? err.message : "Không thể hủy lịch hẹn";
              Alert.alert("Lỗi", message);
            }
          },
        },
      ],
    );
  };

  const handleSubmitReview = async () => {
    Keyboard.dismiss();
    if (!room) return;
    if (!comment.trim()) {
      Alert.alert("Thiếu nội dung", "Vui lòng nhập nhận xét của bạn.");
      return;
    }

    setSubmittingReview(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập hết hạn");

      const { error } = await supabase.from("reviews").insert({
        room_id: room.id,
        tenant_id: user.id,
        rating,
        comment: comment.trim(),
      });
      if (error) throw error;

      setReviewModalVisible(false);
      setComment("");
      setRating(5);
      Alert.alert("Cảm ơn bạn", "Đánh giá phòng của bạn đã được gửi tới chủ trọ!");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Không thể gửi đánh giá";
      Alert.alert("Lỗi", message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const getStatusBadge = (status: TenantInvoice["status"]) => {
    switch (status) {
      case "paid":
        return { text: "Đã đóng", bg: "#DCFCE7", color: "#16A34A" };
      case "pending":
        return { text: "Chờ duyệt", bg: "#FEF3C7", color: "#D97706" };
      default:
        return { text: "Chưa đóng", bg: "#FEE2E2", color: "#DC2626" };
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  if (!room) {
    return (
      <ScrollView
        style={styles.noRoomScreen}
        contentContainerStyle={[
          styles.noRoomContainer,
          { paddingBottom: 24 + insets.bottom },
        ]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.noRoomCard}>
          <View style={styles.iconCircle}>
            <Ionicons name="home-outline" size={30} color="#1E3A8A" />
          </View>
          <Text style={styles.noRoomTitle}>Bạn chưa thuê phòng nào</Text>
          <Text style={styles.noRoomSub}>
            Hãy tìm phòng phù hợp, đặt lịch hẹn xem trực tiếp với chủ trọ và
            chờ chủ trọ xác nhận bàn giao phòng cho bạn.
          </Text>

          <TouchableOpacity
            style={styles.findRoomBtn}
            onPress={() => navigation.navigate("FindRooms")}
          >
            <Ionicons name="search-outline" size={18} color="#FFFFFF" />
            <Text style={styles.findRoomBtnText}>Tìm phòng & Đặt lịch xem</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.apptSection}>
          <Text style={styles.apptSectionTitle}>
            Lịch hẹn xem phòng của tôi ({appointments.length})
          </Text>

          {appointments.length === 0 ? (
            <View style={styles.apptEmptyCard}>
              <Ionicons name="calendar-outline" size={32} color="#94A3B8" />
              <Text style={styles.apptEmptyText}>
                Bạn chưa đặt lịch xem phòng nào.
              </Text>
            </View>
          ) : (
            appointments.map((appt) => {
              const meta = getAppointmentStatusMeta(appt.status);
              const canCancel =
                appt.status === "pending" || appt.status === "confirmed";
              return (
                <View key={appt.id} style={styles.apptCard}>
                  <View style={styles.apptTopRow}>
                    <Text style={styles.apptRoomName} numberOfLines={1}>
                      {appt.room_name || "Phòng trọ"}
                    </Text>
                    <View
                      style={[styles.apptBadge, { backgroundColor: meta.bg }]}
                    >
                      <Text
                        style={[styles.apptBadgeText, { color: meta.color }]}
                      >
                        {meta.label}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.apptMeta}>
                    Thời gian: {appt.scheduled_time} ·{" "}
                    {formatDateVN(appt.scheduled_date)}
                  </Text>
                  {!!appt.room_address && (
                    <Text style={styles.apptMeta}>
                      Địa chỉ: {appt.room_address}
                    </Text>
                  )}
                  {!!appt.note && (
                    <Text style={styles.apptNote}>Ghi chú: {appt.note}</Text>
                  )}
                  {!!appt.landlord_note && (
                    <Text style={styles.apptLandlordNote}>
                      Phản hồi chủ trọ: {appt.landlord_note}
                    </Text>
                  )}
                  {canCancel && (
                    <TouchableOpacity
                      style={styles.cancelApptBtn}
                      onPress={() => handleCancelAppointment(appt)}
                    >
                      <Text style={styles.cancelApptBtnText}>Hủy lịch hẹn</Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    );
  }

  const hasRoomImage = Boolean(room.image_url) && !brokenImg;
  const locationText = room.address || room.district || null;

  return (
    <View style={styles.container}>
      <FlatList
        data={invoices}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        ListHeaderComponent={
          <View>
            {/* Thẻ thông tin phòng & hợp đồng */}
            <View style={styles.roomCard}>
              {hasRoomImage && (
                <Image
                  source={{ uri: room.image_url! }}
                  style={styles.roomBannerImg}
                  resizeMode="cover"
                  onError={() => setBrokenImg(true)}
                />
              )}

              <View style={styles.roomCardBody}>
                <View style={styles.rowBetween}>
                  <View style={styles.roomNameRow}>
                    <View style={styles.roomIconBadge}>
                      <Ionicons name="home" size={16} color="#FFFFFF" />
                    </View>
                    <Text style={styles.roomTitle} numberOfLines={1}>
                      {room.room_name}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.reviewPill}
                    onPress={() => setReviewModalVisible(true)}
                  >
                    <Ionicons name="star" size={13} color="#FDE047" />
                    <Text style={styles.reviewPillText}>Đánh giá</Text>
                  </TouchableOpacity>
                </View>

                {locationText && (
                  <View style={styles.locationLine}>
                    <Ionicons name="location-outline" size={13} color="#BFDBFE" />
                    <Text style={styles.locationText} numberOfLines={1}>
                      {room.area ? `${room.area}m² • ` : ""}
                      {locationText}
                    </Text>
                  </View>
                )}

                <Text style={styles.roomPrice}>
                  {Number(room.price).toLocaleString("vi-VN")}đ
                  <Text style={styles.roomPriceUnit}> / tháng</Text>
                </Text>

                <View style={styles.metaGrid}>
                  <View style={styles.metaRow}>
                    <View style={styles.metaCell}>
                      <Text style={styles.metaLabel}>Điện</Text>
                      <Text style={styles.metaValue}>
                        {Number(room.elec_price).toLocaleString("vi-VN")}đ/kWh
                      </Text>
                    </View>
                    <View style={styles.metaCell}>
                      <Text style={styles.metaLabel}>Nước</Text>
                      <Text style={styles.metaValue}>
                        {Number(room.water_price).toLocaleString("vi-VN")}đ/m³
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaRow}>
                    <View style={styles.metaCell}>
                      <Text style={styles.metaLabel}>Internet</Text>
                      <Text style={styles.metaValue}>
                        {Number(room.internet_price).toLocaleString("vi-VN")}đ
                      </Text>
                    </View>
                    <View style={styles.metaCell}>
                      <Text style={styles.metaLabel}>Tiền cọc</Text>
                      <Text style={styles.metaValue}>
                        {Number(room.deposit || 0).toLocaleString("vi-VN")}đ
                      </Text>
                    </View>
                  </View>

                  <View style={styles.contractLine}>
                    <Ionicons name="calendar-outline" size={13} color="#BFDBFE" />
                    <Text style={styles.contractLabel}>Hạn hợp đồng:</Text>
                    <Text style={styles.contractValue}>
                      {room.contract_end || "Chưa cập nhật"}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Tiêu đề lịch sử hóa đơn */}
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>
                Lịch sử hóa đơn ({invoices.length})
              </Text>
              <Text style={styles.sectionHint}>Kéo xuống để làm mới</Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có hóa đơn nào</Text>
            <Text style={styles.emptyText}>
              Khi chủ trọ chốt điện nước, hóa đơn mới sẽ hiển thị tại đây.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const badge = getStatusBadge(item.status);
          const monthLabel = formatMonthYear(item.created_at);
          const dateLabel = new Date(item.created_at).toLocaleDateString(
            "vi-VN",
          );

          return (
            <TouchableOpacity
              style={styles.invCard}
              onPress={() =>
                navigation.navigate("InvoiceDetail", { invoice: item, room })
              }
            >
              <View style={styles.rowBetween}>
                <Text style={styles.invMonth}>Hóa đơn tháng {monthLabel}</Text>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeText, { color: badge.color }]}>
                    {badge.text}
                  </Text>
                </View>
              </View>

              <View style={styles.amountRow}>
                <Text style={styles.invAmount}>
                  {Number(item.total_amount).toLocaleString("vi-VN")}đ
                </Text>
                <Text style={styles.invDate}>Ngày tạo: {dateLabel}</Text>
              </View>

              <Text style={styles.invSub}>
                Điện: {item.elec_old} → {item.elec_new} (
                {item.elec_new - item.elec_old} kWh) • Nước: {item.water_old} →{" "}
                {item.water_new} ({item.water_new - item.water_old} m³)
              </Text>

              <View style={styles.invFooter}>
                <Text style={styles.invAction}>
                  {item.status === "paid"
                    ? "Xem lại chi tiết hóa đơn →"
                    : "Xem chi tiết & Thanh toán VietQR →"}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Modal đánh giá phòng đang ở */}
      <Modal
        visible={reviewModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setReviewModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Đánh giá {room.room_name}</Text>
              <TouchableOpacity onPress={() => setReviewModalVisible(false)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSub}>
              Chọn số sao và chia sẻ trải nghiệm sinh hoạt tại phòng trọ:
            </Text>

            <View style={styles.starPickRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setRating(s)}>
                  <Ionicons
                    name={s <= rating ? "star" : "star-outline"}
                    size={30}
                    color={s <= rating ? "#F59E0B" : "#CBD5E1"}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.reviewInput}
              value={comment}
              onChangeText={setComment}
              placeholder="VD: Phòng thoáng mát, điện nước ổn định, chủ trọ nhiệt tình..."
              placeholderTextColor="#94A3B8"
              multiline
              textAlignVertical="top"
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setReviewModalVisible(false)}
              >
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, submittingReview && styles.disabledBtn]}
                onPress={handleSubmitReview}
                disabled={submittingReview}
              >
                <Text style={styles.saveBtnText}>
                  {submittingReview ? "Đang gửi..." : "Gửi đánh giá"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
  },
  container: {
    flex: 1,
    backgroundColor: "#F1F5F9",
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  noRoomScreen: { flex: 1, backgroundColor: "#F1F5F9" },
  noRoomContainer: { flexGrow: 1, padding: 16 },
  noRoomCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    marginBottom: 18,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  noRoomTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
    textAlign: "center",
  },
  noRoomSub: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 18,
  },
  findRoomBtn: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    backgroundColor: "#1E3A8A",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  findRoomBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  apptSection: { gap: 10 },
  apptSectionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 2,
  },
  apptEmptyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    gap: 8,
  },
  apptEmptyText: { fontSize: 13, color: "#64748B", textAlign: "center" },
  apptCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 10,
  },
  apptTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  apptRoomName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  apptBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  apptBadgeText: { fontSize: 11, fontWeight: "700" },
  apptMeta: { fontSize: 13, color: "#475569", marginTop: 2 },
  apptNote: { fontSize: 12, color: "#334155", marginTop: 4 },
  apptLandlordNote: {
    fontSize: 12,
    color: "#1E3A8A",
    fontWeight: "600",
    marginTop: 4,
  },
  cancelApptBtn: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#FEE2E2",
  },
  cancelApptBtnText: { fontSize: 12, fontWeight: "700", color: "#DC2626" },
  disabledBtn: { opacity: 0.6 },
  roomCard: {
    backgroundColor: "#1E3A8A",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 14,
    shadowColor: "#1E3A8A",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 4,
  },
  roomBannerImg: {
    width: "100%",
    height: 135,
    backgroundColor: "#334155",
  },
  roomCardBody: {
    padding: 16,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  roomNameRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  roomIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
  },
  roomTitle: { flex: 1, fontSize: 18, fontWeight: "800", color: "#FFFFFF" },
  reviewPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  reviewPillText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  locationLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 8,
  },
  locationText: { flex: 1, color: "#DBEAFE", fontSize: 12 },
  roomPrice: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    marginTop: 8,
  },
  roomPriceUnit: { fontSize: 13, fontWeight: "500", color: "#BFDBFE" },
  metaGrid: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
    gap: 8,
  },
  metaRow: { flexDirection: "row", gap: 12 },
  metaCell: { flex: 1 },
  metaLabel: { color: "#93C5FD", fontSize: 11, fontWeight: "600" },
  metaValue: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", marginTop: 1 },
  contractLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.12)",
  },
  contractLabel: { color: "#BFDBFE", fontSize: 12 },
  contractValue: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  sectionHint: { fontSize: 11, color: "#64748B" },
  emptyBox: { alignItems: "center", marginTop: 32, paddingHorizontal: 24 },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#334155",
    marginTop: 10,
  },
  emptyText: {
    textAlign: "center",
    color: "#64748B",
    fontSize: 13,
    marginTop: 4,
  },
  invCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  invMonth: { fontSize: 15, fontWeight: "700", color: "#0F172A" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 12, fontWeight: "700" },
  amountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 8,
    marginBottom: 4,
  },
  invAmount: { fontSize: 20, fontWeight: "800", color: "#1E3A8A" },
  invDate: { fontSize: 12, color: "#64748B" },
  invSub: { fontSize: 12, color: "#64748B", marginBottom: 10 },
  invFooter: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 8,
    alignItems: "flex-end",
  },
  invAction: { fontSize: 12, fontWeight: "700", color: "#1E3A8A" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: "800", color: "#0F172A" },
  modalSub: { fontSize: 13, color: "#64748B", marginTop: 6, marginBottom: 12 },
  starPickRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 10,
    marginBottom: 14,
  },
  reviewInput: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    padding: 12,
    height: 96,
    fontSize: 14,
    color: "#0F172A",
    marginBottom: 14,
  },
  modalBtns: { flexDirection: "row", gap: 10 },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },
  cancelBtnText: { fontWeight: "700", color: "#475569" },
  saveBtn: {
    flex: 2,
    height: 46,
    borderRadius: 10,
    backgroundColor: "#1E3A8A",
    justifyContent: "center",
    alignItems: "center",
  },
  saveBtnText: { fontWeight: "700", color: "#FFFFFF", fontSize: 15 },
});
````

## File: package.json
````json
{
  "name": "smarttro",
  "version": "1.0.0",
  "main": "index.ts",
  "dependencies": {
    "@expo/vector-icons": "^15.0.2",
    "@react-native-async-storage/async-storage": "2.2.0",
    "@react-navigation/bottom-tabs": "^7.22.0",
    "@react-navigation/native": "^7.5.2",
    "@react-navigation/native-stack": "^7.21.1",
    "@supabase/supabase-js": "^2.120.0",
    "expo": "~58.1.1",
    "expo-image-picker": "~58.0.10",
    "expo-status-bar": "~58.0.5",
    "react": "19.3.0",
    "react-native": "0.88.1",
    "react-native-safe-area-context": "~5.11.1",
    "react-native-screens": "~4.30.1",
    "react-native-url-polyfill": "^4.0.0"
  },
  "devDependencies": {
    "@types/react": "~19.3.0",
    "typescript": "~6.0.3"
  },
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios",
    "web": "expo start --web"
  },
  "private": true
}
````

## File: src/screens/auth/LoginScreen.tsx
````typescript
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

interface AuthProps {
  navigation: {
    navigate: (screen: string) => void;
    goBack: () => void;
    canGoBack: () => boolean;
  };
}

export default function LoginScreen({ navigation }: AuthProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const passwordInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [forgotModalVisible, setForgotModalVisible] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      scrollToBottom();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleLogin = async () => {
    Keyboard.dismiss();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ email và mật khẩu');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        Alert.alert('Đăng nhập thất bại', error.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenForgotModal = () => {
    setResetEmail(email.trim().toLowerCase());
    setForgotModalVisible(true);
  };

  const handleSendResetEmail = async () => {
    Keyboard.dismiss();
    const clean = resetEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      Alert.alert('Email chưa hợp lệ', 'Vui lòng nhập đúng địa chỉ email đã đăng ký.');
      return;
    }

    setSendingReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(clean);
      if (error) {
        Alert.alert('Không gửi được email', error.message);
        return;
      }
      setForgotModalVisible(false);
      Alert.alert(
        'Đã gửi email khôi phục',
        `Hướng dẫn đặt lại mật khẩu đã được gửi tới ${clean}. Vui lòng kiểm tra hộp thư đến (hoặc mục Spam).`
      );
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Nút quay lại màn Welcome */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 12) + 6 },
        ]}
      >
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.75}
          onPress={() => {
            Keyboard.dismiss();
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Welcome');
            }
          }}
        >
          <Ionicons name="arrow-back" size={18} color="#1E3A8A" />
          <Text style={styles.backBtnText}>Trang chủ</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom:
              Platform.OS === 'android' && keyboardHeight > 0
                ? keyboardHeight + 28
                : Math.max(insets.bottom, 16) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandSection}>
          <View style={styles.logoBadge}>
            <Ionicons name="business" size={34} color="#FFFFFF" />
          </View>
          <Text style={styles.brandName}>SmartTro</Text>
          <Text style={styles.brandTagline}>
            Quản lý phòng trọ & thanh toán thông minh
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Đăng nhập</Text>

          <Text style={styles.label}>Email</Text>
          <View style={styles.inputBox}>
            <Ionicons name="mail-outline" size={19} color="#64748B" />
            <TextInput
              style={styles.input}
              placeholder="Nhập địa chỉ email"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
              value={email}
              onChangeText={setEmail}
              onFocus={scrollToBottom}
              onSubmitEditing={() => passwordInputRef.current?.focus()}
            />
          </View>

          <Text style={styles.label}>Mật khẩu</Text>
          <View style={styles.inputBox}>
            <Ionicons name="lock-closed-outline" size={19} color="#64748B" />
            <TextInput
              ref={passwordInputRef}
              style={styles.input}
              placeholder="Nhập mật khẩu"
              placeholderTextColor="#94A3B8"
              secureTextEntry={!showPassword}
              returnKeyType="done"
              value={password}
              onChangeText={setPassword}
              onFocus={scrollToBottom}
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.forgotLinkBtn}
            onPress={handleOpenForgotModal}
          >
            <Text style={styles.forgotLinkText}>Quên mật khẩu?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Đăng nhập</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Chưa có tài khoản thuê trọ? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={styles.footerLink}>Đăng ký ngay</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={forgotModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setForgotModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 12) },
            ]}
          >
            <Text style={styles.modalTitle}>Khôi phục mật khẩu</Text>
            <Text style={styles.modalSub}>
              Nhập email tài khoản SmartTro của bạn để nhận liên kết đặt lại mật khẩu.
            </Text>

            <View style={styles.inputBox}>
              <Ionicons name="mail-outline" size={19} color="#64748B" />
              <TextInput
                style={styles.input}
                placeholder="Nhập email đã đăng ký"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                keyboardType="email-address"
                value={resetEmail}
                onChangeText={setResetEmail}
              />
            </View>

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setForgotModalVisible(false)}
              >
                <Text style={styles.cancelModalText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sendResetBtn, sendingReset && styles.disabledBtn]}
                onPress={handleSendResetEmail}
                disabled={sendingReset}
              >
                {sendingReset ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.sendResetText}>Gửi email</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  brandName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.5,
  },
  brandTagline: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 14,
    height: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  primaryBtn: {
    backgroundColor: '#1E3A8A',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  disabledBtn: { opacity: 0.65 },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
  footerText: { color: '#64748B', fontSize: 14 },
  footerLink: { color: '#1E3A8A', fontWeight: '700', fontSize: 14 },
  forgotLinkBtn: { alignSelf: 'flex-end', marginBottom: 10 },
  forgotLinkText: { color: '#1E3A8A', fontWeight: '700', fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: '#0F172A' },
  modalSub: { fontSize: 13, color: '#64748B', marginTop: 6, marginBottom: 14 },
  modalBtns: { flexDirection: 'row', gap: 10 },
  cancelModalBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelModalText: { fontWeight: '700', color: '#475569' },
  sendResetBtn: {
    flex: 2,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendResetText: { fontWeight: '700', color: '#FFFFFF', fontSize: 15 },
});
````

## File: src/screens/auth/RegisterScreen.tsx
````typescript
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

interface AuthProps {
  navigation: {
    navigate: (screen: string) => void;
    goBack: () => void;
    canGoBack: () => boolean;
  };
}

export default function RegisterScreen({ navigation }: AuthProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const emailInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      scrollToBottom();
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleRegister = async () => {
    Keyboard.dismiss();
    const cleanEmail = email.trim().toLowerCase();
    if (!fullName.trim() || !cleanEmail || !password) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Mật khẩu yếu', 'Mật khẩu cần tối thiểu 6 ký tự');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: fullName.trim() },
        },
      });

      if (error) {
        Alert.alert('Đăng ký thất bại', error.message);
        return;
      }

      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        Alert.alert(
          'Email đã được đăng ký',
          'Địa chỉ email này đã tồn tại trên hệ thống. Vui lòng đăng nhập hoặc dùng email khác.'
        );
        return;
      }

      if (data.session) {
        Alert.alert('Đăng ký thành công', 'Tài khoản người thuê đã sẵn sàng sử dụng');
      } else {
        Alert.alert(
          'Kiểm tra email xác nhận',
          `Chúng tôi đã gửi liên kết kích hoạt tới ${cleanEmail}. Vui lòng xác nhận email trước khi đăng nhập.`,
          [
            {
              text: 'Về trang Đăng nhập',
              onPress: () => navigation.navigate('Login'),
            },
          ]
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi đăng ký tài khoản';
      Alert.alert('Đăng ký thất bại', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Nút quay lại màn Welcome */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, 12) + 6 },
        ]}
      >
        <TouchableOpacity
          style={styles.backBtn}
          activeOpacity={0.75}
          onPress={() => {
            Keyboard.dismiss();
            if (navigation.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('Welcome');
            }
          }}
        >
          <Ionicons name="arrow-back" size={18} color="#1E3A8A" />
          <Text style={styles.backBtnText}>Trang chủ</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom:
              Platform.OS === 'android' && keyboardHeight > 0
                ? keyboardHeight + 28
                : Math.max(insets.bottom, 16) + 24,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandSection}>
          <View style={styles.logoBadge}>
            <Ionicons name="person-add" size={30} color="#FFFFFF" />
          </View>
          <Text style={styles.brandName}>Tạo tài khoản</Text>
          <Text style={styles.brandTagline}>
            Dành cho sinh viên / người thuê tìm phòng & đặt lịch xem
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>Họ và tên</Text>
          <View style={styles.inputBox}>
            <Ionicons name="person-outline" size={19} color="#64748B" />
            <TextInput
              style={styles.input}
              placeholder="Nhập họ và tên"
              placeholderTextColor="#94A3B8"
              returnKeyType="next"
              value={fullName}
              onChangeText={setFullName}
              onFocus={scrollToBottom}
              onSubmitEditing={() => emailInputRef.current?.focus()}
            />
          </View>

          <Text style={styles.label}>Email</Text>
          <View style={styles.inputBox}>
            <Ionicons name="mail-outline" size={19} color="#64748B" />
            <TextInput
              ref={emailInputRef}
              style={styles.input}
              placeholder="Nhập địa chỉ email"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              keyboardType="email-address"
              returnKeyType="next"
              value={email}
              onChangeText={setEmail}
              onFocus={scrollToBottom}
              onSubmitEditing={() => passwordInputRef.current?.focus()}
            />
          </View>

          <Text style={styles.label}>Mật khẩu</Text>
          <View style={styles.inputBox}>
            <Ionicons name="lock-closed-outline" size={19} color="#64748B" />
            <TextInput
              ref={passwordInputRef}
              style={styles.input}
              placeholder="Tối thiểu 6 ký tự"
              placeholderTextColor="#94A3B8"
              secureTextEntry={!showPassword}
              returnKeyType="done"
              value={password}
              onChangeText={setPassword}
              onFocus={scrollToBottom}
              onSubmitEditing={handleRegister}
            />
            <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color="#64748B"
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.primaryBtn, loading && styles.disabledBtn]}
            onPress={handleRegister}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>Đăng ký tài khoản</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Đã có tài khoản? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Login')}>
            <Text style={styles.footerLink}>Quay lại Đăng nhập</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    paddingHorizontal: 18,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 22,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#1E3A8A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  brandName: {
    fontSize: 25,
    fontWeight: '800',
    color: '#0F172A',
  },
  brandTagline: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 14,
    height: 48,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: '#0F172A',
  },
  primaryBtn: {
    backgroundColor: '#1E3A8A',
    height: 50,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
  },
  disabledBtn: { opacity: 0.65 },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 22,
  },
  footerText: { color: '#64748B', fontSize: 14 },
  footerLink: { color: '#1E3A8A', fontWeight: '700', fontSize: 14 },
});
````

## File: src/screens/notifications/NotificationsScreen.tsx
````typescript
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../../lib/supabase";

type Role = "landlord" | "tenant";

interface AppNotification {
  id: string;
  user_id: string | null;
  landlord_id?: string | null;
  title: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationsScreenProps {
  role: Role;
  session?: Session | null;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;

  if (typeof error === "object" && error !== null && "message" in error) {
    const message = error.message;
    if (typeof message === "string" && message.trim()) return message;
  }

  return "Vui lòng thử lại.";
}

export default function NotificationsScreen({
  role,
  session: initialSession,
}: NotificationsScreenProps) {
  const [session, setSession] = useState<Session | null>(
    initialSession ?? null,
  );
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const loadNotifications = useCallback(async () => {
    try {
      let currentSession = session;
      if (!currentSession) {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        currentSession = data.session;
        setSession(currentSession);
      }
      const userId = currentSession?.user.id;
      if (!userId)
        throw new Error("Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.");

      let tenantLandlordId: string | null = null;
      if (role === "tenant") {
        const { data: profile } = await supabase
          .from("users")
          .select("room_id")
          .eq("id", userId)
          .maybeSingle();

        if (profile?.room_id) {
          const { data: room } = await supabase
            .from("rooms")
            .select("landlord_id")
            .eq("id", profile.room_id)
            .maybeSingle();
          tenantLandlordId = room?.landlord_id ?? null;
        }
      }

      const { data, error } = await supabase
        .from("notifications")
        .select("id, user_id, landlord_id, title, content, is_read, created_at")
        .or(`user_id.eq.${userId},user_id.is.null`)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const filtered = ((data ?? []) as AppNotification[]).filter((item) => {
        if (item.user_id === userId) return true;
        if (item.user_id === null) {
          if (role === "landlord") return item.landlord_id === userId;
          return Boolean(
            tenantLandlordId && item.landlord_id === tenantLandlordId,
          );
        }
        return false;
      });
      setNotifications(filtered);
    } catch (error: unknown) {
      Alert.alert("Không tải được thông báo", getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [role, session]);

  useFocusEffect(
    useCallback(() => {
      loadNotifications();
    }, [loadNotifications]),
  );

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loadNotifications();
    } finally {
      setRefreshing(false);
    }
  };

  const markAsRead = async (notification: AppNotification) => {
    if (notification.is_read) return;
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, is_read: true } : item,
      ),
    );
    // Thông báo chung (user_id === null) chỉ đánh dấu đọc cục bộ, không ghi đè dòng dùng chung
    if (notification.user_id === null) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("user_id", notification.user_id);

    if (error) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, is_read: false } : item,
        ),
      );
      Alert.alert("Chưa đánh dấu đã đọc", getErrorMessage(error));
    }
  };

  const publishAnnouncement = async () => {
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle || !cleanContent) {
      Alert.alert(
        "Thiếu nội dung",
        "Hãy nhập cả tiêu đề và nội dung thông báo.",
      );
      return;
    }
    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user)
        throw new Error("Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.");

      const { data: myRooms, error: roomsError } = await supabase
        .from("rooms")
        .select("id")
        .eq("landlord_id", user.id)
        .eq("status", "occupied")
        .eq("is_active", true);
      if (roomsError) throw roomsError;

      const roomIds = (myRooms ?? []).map((r: any) => r.id);
      let tenantIds: string[] = [];
      if (roomIds.length > 0) {
        const { data: tenants, error: tenantsError } = await supabase
          .from("users")
          .select("id")
          .in("room_id", roomIds)
          .eq("role", "tenant");
        if (tenantsError) throw tenantsError;
        tenantIds = (tenants ?? []).map((t: any) => t.id);
      }

      if (tenantIds.length === 0) {
        Alert.alert(
          "Chưa có người thuê",
          "Hiện chưa có sinh viên nào đang thuê phòng của bạn để nhận thông báo.",
        );
        return;
      }

      const rows = tenantIds.map((tid) => ({
        landlord_id: user.id,
        user_id: tid,
        title: cleanTitle,
        content: cleanContent,
        is_read: false,
      }));

      const { error } = await supabase.from("notifications").insert(rows);
      if (error) throw error;
      setTitle("");
      setContent("");
      Alert.alert(
        "Đã gửi thông báo",
        `Thông báo đã được gửi riêng tới ${tenantIds.length} người đang thuê phòng của bạn.`,
      );
      await loadNotifications();
    } catch (error: unknown) {
      Alert.alert("Chưa đăng được thông báo", getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const unreadCount = notifications.filter((item) => !item.is_read).length;

  const renderAnnouncementForm = () => (
    <View style={styles.formCard}>
      <View style={styles.formTitleRow}>
        <Ionicons name="megaphone-outline" size={18} color="#1E3A8A" />
        <Text style={styles.sectionTitle}>Đăng thông báo chung</Text>
      </View>
      <Text style={styles.helpText}>
        Thông báo sẽ được gửi tới tất cả sinh viên đang thuê phòng của bạn.
      </Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Tiêu đề, ví dụ: Lịch cắt nước"
        placeholderTextColor="#94A3B8"
        maxLength={120}
      />
      <TextInput
        style={[styles.input, styles.multilineInput]}
        value={content}
        onChangeText={setContent}
        placeholder="Nhập nội dung và thời gian dự kiến"
        placeholderTextColor="#94A3B8"
        multiline
        textAlignVertical="top"
        maxLength={2000}
      />
      <TouchableOpacity
        style={[styles.publishButton, saving && styles.disabled]}
        onPress={publishAnnouncement}
        disabled={saving}
        accessibilityRole="button"
      >
        {saving ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="send-outline" size={16} color="#FFFFFF" />
            <Text style={styles.publishText}>Đăng thông báo</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );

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
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} />
        }
        ListHeaderComponent={
          <View>
            {role === "landlord" ? renderAnnouncementForm() : null}
            <View style={styles.statusRow}>
              <Text style={styles.statusLabel}>
                {unreadCount
                  ? `${unreadCount} thông báo chưa đọc`
                  : "Bạn đã xem hết thông báo"}
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="notifications-off-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyText}>Chưa có thông báo nào.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.noticeCard, !item.is_read && styles.noticeUnread]}
            onPress={() => markAsRead(item)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.is_read ? "đã đọc" : "chưa đọc"}`}
          >
            <View style={styles.noticeHeader}>
              <Text style={styles.noticeTitle}>{item.title}</Text>
              {!item.is_read && <View style={styles.unreadDot} />}
            </View>
            <Text style={styles.noticeContent}>{item.content}</Text>
            <View style={styles.noticeFooter}>
              <Text style={styles.noticeDate}>
                {new Date(item.created_at).toLocaleString("vi-VN")}
              </Text>
              <View style={styles.kindPill}>
                <Text style={styles.noticeKind}>
                  {item.user_id ? "Cá nhân" : "Thông báo chung"}
                </Text>
              </View>
            </View>
            {!item.is_read && (
              <Text style={styles.tapHint}>Chạm để đánh dấu đã đọc</Text>
            )}
          </TouchableOpacity>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F1F5F9" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F5F9",
  },
  listContent: { padding: 14, paddingBottom: 28, flexGrow: 1 },
  formCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
  },
  formTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  helpText: {
    fontSize: 12,
    lineHeight: 18,
    color: "#64748B",
    marginBottom: 10,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    padding: 11,
    color: "#0F172A",
    fontSize: 14,
    marginTop: 8,
  },
  multilineInput: { minHeight: 84 },
  publishButton: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#1E3A8A",
    height: 46,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 12,
    marginTop: 12,
  },
  publishText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  disabled: { opacity: 0.6 },
  statusRow: { marginBottom: 10 },
  statusLabel: { fontSize: 13, fontWeight: "600", color: "#64748B" },
  noticeCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  noticeUnread: { backgroundColor: "#EFF6FF", borderColor: "#BFDBFE" },
  noticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  noticeTitle: { flex: 1, color: "#0F172A", fontSize: 15, fontWeight: "800" },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#2563EB",
  },
  noticeContent: {
    color: "#334155",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  noticeFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  noticeDate: { color: "#64748B", fontSize: 11 },
  kindPill: {
    backgroundColor: "#EFF6FF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  noticeKind: { color: "#1E3A8A", fontSize: 11, fontWeight: "700" },
  tapHint: { marginTop: 8, color: "#2563EB", fontSize: 12, fontWeight: "700" },
  emptyBox: { alignItems: "center", marginTop: 48, paddingHorizontal: 24 },
  emptyText: {
    textAlign: "center",
    color: "#64748B",
    fontSize: 13,
    marginTop: 8,
  },
});
````

## File: src/navigation/AppNavigator.tsx
````typescript
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { NavigationContainer, useFocusEffect } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

import WelcomeScreen from "../screens/auth/WelcomeScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import RoomsScreen from "../screens/landlord/RoomsScreen";
import BankSettingScreen from "../screens/landlord/BankSettingScreen";
import RecordMeterScreen from "../screens/landlord/RecordMeterScreen";
import LandlordBillsScreen from "../screens/landlord/LandlordBillsScreen";
import StatsScreen from "../screens/landlord/StatsScreen";
import LandlordReviewsScreen from "../screens/landlord/LandlordReviewsScreen";
import LandlordAppointmentsScreen from "../screens/landlord/LandlordAppointmentsScreen";
import FindRoomsScreen from "../screens/tenant/FindRoomsScreen";
import TenantHomeScreen from "../screens/tenant/TenantHomeScreen";
import InvoiceDetailScreen from "../screens/tenant/InvoiceDetailScreen";
import MaintenanceScreen from "../screens/maintenance/MaintenanceScreen";
import NotificationsScreen from "../screens/notifications/NotificationsScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const LandlordMaintenanceScreen = () => <MaintenanceScreen role="landlord" />;
const LandlordNotificationsScreen = () => (
  <NotificationsScreen role="landlord" />
);
const TenantMaintenanceScreen = () => <MaintenanceScreen role="tenant" />;
const TenantNotificationsScreen = () => <NotificationsScreen role="tenant" />;

function confirmLogout() {
  Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất khỏi tài khoản?", [
    { text: "Hủy", style: "cancel" },
    {
      text: "Đăng xuất",
      style: "destructive",
      onPress: () => {
        supabase.auth.signOut();
      },
    },
  ]);
}

function TenantTabs({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(
    insets.bottom,
    Platform.OS === "android" ? 12 : 0,
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitleAlign: "center",
        headerStyle: {
          backgroundColor: "#FFFFFF",
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: "#E2E8F0",
        },
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 17,
          color: "#0F172A",
        },
        headerRight: () => (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => navigation.navigate("Profile")}
              accessibilityLabel="Hồ sơ cá nhân"
            >
              <Ionicons name="person-outline" size={20} color="#1E3A8A" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerLogoutBtn}
              onPress={confirmLogout}
              accessibilityLabel="Đăng xuất"
            >
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ),
        tabBarActiveTintColor: "#1E3A8A",
        tabBarInactiveTintColor: "#64748B",
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E2E8F0",
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "search-outline";
          if (route.name === "FindRooms") {
            iconName = focused ? "search" : "search-outline";
          } else if (route.name === "TenantHome") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "TenantMaintenance") {
            iconName = focused ? "build" : "build-outline";
          } else if (route.name === "TenantNotifications") {
            iconName = focused ? "notifications" : "notifications-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="FindRooms"
        component={FindRoomsScreen}
        options={{ title: "Tìm trọ" }}
      />
      <Tab.Screen
        name="TenantHome"
        component={TenantHomeScreen}
        options={{ title: "Phòng tôi" }}
      />
      <Tab.Screen
        name="TenantMaintenance"
        component={TenantMaintenanceScreen}
        options={{ title: "Báo hỏng" }}
      />
      <Tab.Screen
        name="TenantNotifications"
        component={TenantNotificationsScreen}
        options={{ title: "Thông báo" }}
      />
    </Tab.Navigator>
  );
}

function LandlordTabs({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(
    insets.bottom,
    Platform.OS === "android" ? 12 : 0,
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingAppointmentsCount, setPendingAppointmentsCount] = useState(0);

  const fetchHeaderBadges = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const [notifRes, apptRes] = await Promise.all([
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("is_read", false)
          .or(
            `user_id.eq.${user.id},and(user_id.is.null,landlord_id.eq.${user.id})`,
          ),
        supabase
          .from("viewing_appointments")
          .select("id", { count: "exact", head: true })
          .eq("landlord_id", user.id)
          .eq("status", "pending"),
      ]);
      setUnreadCount(notifRes.count ?? 0);
      setPendingAppointmentsCount(apptRes.count ?? 0);
    } catch {
      // Bỏ qua nếu mất mạng tạm thời
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchHeaderBadges();
    }, [fetchHeaderBadges]),
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitleAlign: "center",
        headerStyle: {
          backgroundColor: "#FFFFFF",
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: "#E2E8F0",
        },
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 17,
          color: "#0F172A",
        },
        headerRight: () => (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.calendarBtn}
              onPress={() => navigation.navigate("LandlordAppointments")}
              accessibilityLabel="Lịch hẹn xem phòng"
            >
              <Ionicons name="calendar-outline" size={20} color="#1E3A8A" />
              {pendingAppointmentsCount > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.starBtn}
              onPress={() => navigation.navigate("LandlordReviews")}
              accessibilityLabel="Xem đánh giá phòng"
            >
              <Ionicons name="star-outline" size={20} color="#D97706" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => navigation.navigate("LandlordNotifications")}
              accessibilityLabel="Mở thông báo"
            >
              <Ionicons name="notifications-outline" size={20} color="#0F172A" />
              {unreadCount > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => navigation.navigate("Profile")}
              accessibilityLabel="Hồ sơ cá nhân"
            >
              <Ionicons name="person-outline" size={19} color="#1E3A8A" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.headerLogoutBtn}
              onPress={confirmLogout}
              accessibilityLabel="Đăng xuất"
            >
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ),
        tabBarActiveTintColor: "#1E3A8A",
        tabBarInactiveTintColor: "#64748B",
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E2E8F0",
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "home-outline";
          if (route.name === "Rooms") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "RecordMeter") {
            iconName = focused ? "flash" : "flash-outline";
          } else if (route.name === "LandlordBills") {
            iconName = focused ? "receipt" : "receipt-outline";
          } else if (route.name === "Maintenance") {
            iconName = focused ? "build" : "build-outline";
          } else if (route.name === "Stats") {
            iconName = focused ? "stats-chart" : "stats-chart-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Rooms"
        component={RoomsScreen}
        options={{ title: "Phòng trọ" }}
      />
      <Tab.Screen
        name="RecordMeter"
        component={RecordMeterScreen}
        options={{ title: "Chốt số" }}
      />
      <Tab.Screen
        name="LandlordBills"
        component={LandlordBillsScreen}
        options={{ title: "Hóa đơn" }}
      />
      <Tab.Screen
        name="Maintenance"
        component={LandlordMaintenanceScreen}
        options={{ title: "Sự cố" }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{ title: "Thống kê" }}
      />
    </Tab.Navigator>
  );
}

type AuthState =
  | { status: "checking" }
  | { status: "unauthenticated" }
  | { status: "ready"; role: "landlord" | "tenant" }
  | { status: "error"; message: string };

function RootNavigator() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [authState, setAuthState] = useState<AuthState>({ status: "checking" });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionReady) return;

    if (!session) {
      setAuthState({ status: "unauthenticated" });
      return;
    }

    let isMounted = true;
    setAuthState({ status: "checking" });

    supabase
      .from("users")
      .select("role")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error || !data) {
          setAuthState({
            status: "error",
            message: "Không tìm thấy hồ sơ. Vui lòng đăng xuất và thử lại.",
          });
        } else {
          setAuthState({
            status: "ready",
            role: data.role as "landlord" | "tenant",
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [session, sessionReady]);

  if (!sessionReady || authState.status === "checking") {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  if (authState.status === "error") {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{authState.message}</Text>
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => supabase.auth.signOut()}
        >
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authState.status === "unauthenticated" ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : authState.role === "landlord" ? (
          <>
            <Stack.Screen name="LandlordMain" component={LandlordTabs} />
            <Stack.Screen
              name="BankSetting"
              component={BankSettingScreen}
              options={{
                headerShown: true,
                title: "Cài đặt VietQR & Tài khoản",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="LandlordReviews"
              component={LandlordReviewsScreen}
              options={{
                headerShown: true,
                title: "Đánh giá phòng trọ",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="LandlordAppointments"
              component={LandlordAppointmentsScreen}
              options={{
                headerShown: true,
                title: "Lịch hẹn xem phòng",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="LandlordNotifications"
              component={LandlordNotificationsScreen}
              options={{
                headerShown: true,
                title: "Thông báo",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
              options={{
                headerShown: true,
                title: "Hồ sơ cá nhân",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="TenantMain" component={TenantTabs} />
            <Stack.Screen
              name="InvoiceDetail"
              component={InvoiceDetailScreen}
              options={{
                headerShown: true,
                title: "Chi tiết hóa đơn & Thanh toán",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
              options={{
                headerShown: true,
                title: "Hồ sơ cá nhân",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function AppNavigator() {
  return (
    <SafeAreaProvider>
      <RootNavigator />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    padding: 24,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 10,
  },
  calendarBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
    position: "relative",
  },
  starBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#FEF3C7",
  },
  bellBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    position: "relative",
  },
  profileBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
  },
  headerLogoutBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#FEF2F2",
  },
  bellDot: {
    position: "absolute",
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#DC2626",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
  },
  logoutText: { color: "#DC2626", fontWeight: "700", fontSize: 14 },
  errorText: { color: "#DC2626", marginBottom: 16, textAlign: "center" },
});
````
