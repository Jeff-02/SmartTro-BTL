import React, { useCallback, useState } from 'react';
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
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';

type Role = 'landlord' | 'tenant';

interface AppNotification {
  id: string;
  user_id: string | null;
  title: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

interface NotificationsScreenProps {
  role: Role;
  session?: Session | null;
}

const COLORS = {
  navy: '#1E3A8A',
  ink: '#0F172A',
  muted: '#64748B',
  bg: '#F8FAFC',
  line: '#E2E8F0',
  unread: '#EFF6FF',
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;

  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = error.message;
    if (typeof message === 'string' && message.trim()) return message;
  }

  return 'Vui lòng thử lại.';
}

export default function NotificationsScreen({ role, session: initialSession }: NotificationsScreenProps) {
  const [session, setSession] = useState<Session | null>(initialSession ?? null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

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
      if (!userId) throw new Error('Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.');

      const { data, error } = await supabase.from('notifications')
        .select('id, user_id, title, content, is_read, created_at')
        .or(`user_id.eq.${userId},user_id.is.null`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setNotifications((data ?? []) as AppNotification[]);
    } catch (error: unknown) {
      Alert.alert('Không tải được thông báo', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => { loadNotifications(); }, [loadNotifications]));

  const refresh = async () => {
    setRefreshing(true);
    try { await loadNotifications(); } finally { setRefreshing(false); }
  };

  const markAsRead = async (notification: AppNotification) => {
    if (notification.is_read) return;
    setNotifications((current) => current.map((item) =>
      item.id === notification.id ? { ...item, is_read: true } : item
    ));
    let updateQuery = supabase.from('notifications')
      .update({ is_read: true })
      .eq('id', notification.id);
    updateQuery = notification.user_id === null
      ? updateQuery.is('user_id', null)
      : updateQuery.eq('user_id', notification.user_id);
    const { error } = await updateQuery;
    if (error) {
      setNotifications((current) => current.map((item) =>
        item.id === notification.id ? { ...item, is_read: false } : item
      ));
      Alert.alert('Chưa đánh dấu đã đọc', getErrorMessage(error));
    }
  };

  const publishAnnouncement = async () => {
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle || !cleanContent) {
      Alert.alert('Thiếu nội dung', 'Hãy nhập cả tiêu đề và nội dung thông báo.');
      return;
    }
    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.');

      const { error } = await supabase.from('notifications').insert({
        landlord_id: user.id,
        user_id: null,
        title: cleanTitle,
        content: cleanContent,
        is_read: false,
      });
      if (error) throw error;
      setTitle('');
      setContent('');
      Alert.alert('Đã đăng thông báo', 'Thông báo chung đã được gửi tới người thuê.');
      await loadNotifications();
    } catch (error: unknown) {
      Alert.alert('Chưa đăng được thông báo', getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const unreadCount = notifications.filter((item) => !item.is_read).length;

  const renderAnnouncementForm = () => (
    <View style={styles.formCard}>
      <Text style={styles.sectionTitle}>Đăng thông báo chung</Text>
      <Text style={styles.helpText}>Thông báo sẽ hiển thị cho tất cả người thuê.</Text>
      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Tiêu đề, ví dụ: Lịch cắt nước"
        maxLength={120}
      />
      <TextInput
        style={[styles.input, styles.multilineInput]}
        value={content}
        onChangeText={setContent}
        placeholder="Nhập nội dung và thời gian dự kiến"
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
        {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.publishText}>Đăng thông báo</Text>}
      </TouchableOpacity>
    </View>
  );

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.navy} /></View>;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        data={notifications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListHeaderComponent={(
          <View>
            <Text style={styles.pageTitle}>Thông báo</Text>
            <Text style={styles.helpText}>{unreadCount ? `${unreadCount} thông báo chưa đọc` : 'Bạn đã xem hết thông báo.'}</Text>
            {role === 'landlord' ? renderAnnouncementForm() : null}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.emptyText}>Chưa có thông báo nào.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.noticeCard, !item.is_read && styles.noticeUnread]}
            onPress={() => markAsRead(item)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.is_read ? 'đã đọc' : 'chưa đọc'}`}
          >
            <View style={styles.noticeHeader}>
              <Text style={styles.noticeTitle}>{item.title}</Text>
              {!item.is_read && <View style={styles.unreadDot} />}
            </View>
            <Text style={styles.noticeContent}>{item.content}</Text>
            <View style={styles.noticeFooter}>
              <Text style={styles.noticeDate}>{new Date(item.created_at).toLocaleString('vi-VN')}</Text>
              <Text style={styles.noticeKind}>{item.user_id ? 'Thông báo cá nhân' : 'Thông báo chung'}</Text>
            </View>
            {!item.is_read && <Text style={styles.tapHint}>Chạm để đánh dấu đã đọc</Text>}
          </TouchableOpacity>
        )}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.bg },
  listContent: { padding: 16, paddingBottom: 28, flexGrow: 1 },
  pageTitle: { fontSize: 22, fontWeight: '800', color: COLORS.ink, marginBottom: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: COLORS.ink, marginBottom: 4 },
  helpText: { fontSize: 13, lineHeight: 19, color: COLORS.muted, marginBottom: 14 },
  formCard: { backgroundColor: '#FFF', borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, padding: 14, marginBottom: 16 },
  input: { backgroundColor: '#FFF', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 9, padding: 11, color: COLORS.ink, fontSize: 14, marginTop: 8 },
  multilineInput: { minHeight: 86 },
  publishButton: { backgroundColor: COLORS.navy, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 9, marginTop: 10 },
  publishText: { color: '#FFF', fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  noticeCard: { backgroundColor: '#FFF', borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, padding: 14, marginBottom: 10 },
  noticeUnread: { backgroundColor: COLORS.unread, borderColor: '#BFDBFE' },
  noticeHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  noticeTitle: { flex: 1, color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  unreadDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#2563EB' },
  noticeContent: { color: '#334155', fontSize: 14, lineHeight: 20, marginTop: 8 },
  noticeFooter: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  noticeDate: { color: COLORS.muted, fontSize: 11 },
  noticeKind: { color: COLORS.navy, fontSize: 11, fontWeight: '700' },
  tapHint: { marginTop: 8, color: '#2563EB', fontSize: 12, fontWeight: '700' },
  emptyText: { textAlign: 'center', color: COLORS.muted, paddingVertical: 28 },
});
