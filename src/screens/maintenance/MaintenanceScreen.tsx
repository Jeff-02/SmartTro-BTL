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