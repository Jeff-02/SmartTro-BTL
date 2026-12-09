import React, { useCallback, useEffect, useRef, useState } from "react";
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

export interface TenantRoom {
  id: string;
  landlord_id: string;
  room_name: string;
  price: number;
  elec_price: number;
  water_price: number;
  internet_price: number;
  status: "empty" | "occupied";
  invite_code: string;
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
  const joinScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [room, setRoom] = useState<TenantRoom | null>(null);
  const [invoices, setInvoices] = useState<TenantInvoice[]>([]);
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joining, setJoining] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [brokenImg, setBrokenImg] = useState(false);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", (e) => {
      setKeyboardHeight(e.endCoordinates.height);
      setTimeout(() => {
        joinScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    });
    const hideSub = Keyboard.addListener("keyboardDidHide", () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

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
      } else {
        setRoom(null);
        setInvoices([]);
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

  const handleJoinRoom = async () => {
    Keyboard.dismiss();
    const code = inviteCode.trim().toUpperCase();
    if (code.length < 4) {
      Alert.alert(
        "Thiếu thông tin",
        "Vui lòng nhập đúng Mã mời 6 ký tự từ chủ trọ.",
      );
      return;
    }

    setJoining(true);
    try {
      const { data, error } = await supabase.rpc("join_room_by_code", {
        p_invite_code: code,
      });

      if (error) {
        Alert.alert(
          "Không thể vào phòng",
          error.message || "Mã mời không hợp lệ hoặc phòng đã có người thuê.",
        );
        return;
      }

      const roomName =
        typeof data === "object" && data !== null && "room_name" in data
          ? (data as { room_name?: string }).room_name
          : null;

      Alert.alert(
        "Thành công",
        roomName
          ? `Bạn đã ghép vào ${roomName}!`
          : "Bạn đã ghép vào phòng thành công!",
      );
      setInviteCode("");
      await loadData();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Không thể tham gia phòng";
      Alert.alert("Lỗi", message);
    } finally {
      setJoining(false);
    }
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
      <KeyboardAvoidingView
        style={styles.joinScreen}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          ref={joinScrollRef}
          contentContainerStyle={[
            styles.joinContainer,
            {
              paddingBottom:
                Platform.OS === "android" && keyboardHeight > 0
                  ? keyboardHeight + 24
                  : 24,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.joinCard}>
            <View style={styles.iconCircle}>
              <Ionicons name="key-outline" size={30} color="#1E3A8A" />
            </View>
            <Text style={styles.joinTitle}>Tham gia phòng trọ</Text>
            <Text style={styles.joinSub}>
              Nhập Mã mời 6 ký tự do chủ trọ cung cấp để kết nối tự động vào
              phòng của bạn.
            </Text>

            <TextInput
              style={styles.codeInput}
              placeholder="VD: P305AB"
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
              maxLength={10}
              returnKeyType="done"
              value={inviteCode}
              onChangeText={setInviteCode}
              onSubmitEditing={handleJoinRoom}
            />

            <TouchableOpacity
              style={[styles.joinBtn, joining && styles.disabledBtn]}
              onPress={handleJoinRoom}
              disabled={joining}
            >
              {joining ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="enter-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.joinBtnText}>Xác nhận vào phòng</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  joinScreen: { flex: 1, backgroundColor: "#F1F5F9" },
  joinContainer: { flexGrow: 1, justifyContent: "center", padding: 20 },
  joinCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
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
  joinTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 6,
  },
  joinSub: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 18,
  },
  codeInput: {
    width: "100%",
    height: 50,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    textAlign: "center",
    fontSize: 19,
    fontWeight: "800",
    letterSpacing: 2,
    color: "#1E3A8A",
    marginBottom: 14,
  },
  joinBtn: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    backgroundColor: "#1E3A8A",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  joinBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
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