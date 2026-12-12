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