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
import { resolveRoomImageUrl, supabase } from "../../lib/supabase";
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

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatMonthYear(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const vnDate = new Date(d.getTime() + VN_OFFSET_MS);
  const month = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  return `${month}/${vnDate.getUTCFullYear()}`;
}

function formatConsumption(newVal: number, oldVal: number): number {
  return Number((Number(newVal || 0) - Number(oldVal || 0)).toFixed(2));
}

export default function TenantHomeScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();

  const [room, setRoom] = useState<TenantRoom | null>(null);
  const [roomImageUri, setRoomImageUri] = useState<string | null>(null);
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

        const typedRoom = (roomData as TenantRoom) || null;
        const resolvedImg = await resolveRoomImageUrl(typedRoom?.image_url);

        setRoom(typedRoom);
        setRoomImageUri(resolvedImg);
        setBrokenImg(false);
        setInvoices((invData as TenantInvoice[]) || []);
        setAppointments([]);
      } else {
        setRoom(null);
        setRoomImageUri(null);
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

  const hasRoomImage = Boolean(roomImageUri) && !brokenImg;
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
                  source={{ uri: roomImageUri! }}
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
          const elecUsed = formatConsumption(item.elec_new, item.elec_old);
          const waterUsed = formatConsumption(item.water_new, item.water_old);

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
                Điện: {item.elec_old} → {item.elec_new} ({elecUsed} kWh) • Nước:{" "}
                {item.water_old} → {item.water_new} ({waterUsed} m³)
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