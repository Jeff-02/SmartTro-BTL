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
  Pressable,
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
  const [bookingRoom, setBookingRoom] = useState<RoomRecord | null>(null);
  const [bookingDate, setBookingDate] = useState(
    () => getUpcomingDateOptions()[1]?.value || "",
  );
  const [bookingTime, setBookingTime] = useState("09:00");
  const [bookingPhone, setBookingPhone] = useState("");
  const [bookingNote, setBookingNote] = useState("");
  const [bookingError, setBookingError] = useState<string | null>(null);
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
        const profilePhone =
          profileData.phone ||
          (user?.user_metadata?.phone as string | undefined) ||
          "";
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
    setBookingModalVisible(false);
    setMyAppointmentsModalVisible(false);
    setBookingError(null);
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

  const closeRoomDetail = () => {
    setBookingModalVisible(false);
    setMyAppointmentsModalVisible(false);
    setBookingError(null);
    setSelectedRoom(null);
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
    setBookingRoom(selectedRoom);
    setBookingError(null);
    setBookingDate(dateOptions[1]?.value || dateOptions[0]?.value || "");
    setBookingTime("09:00");
    setBookingNote("");
    setBookingModalVisible(true);
  };

  const closeBookingModal = () => {
    Keyboard.dismiss();
    setBookingModalVisible(false);
    setBookingError(null);
  };

  const showBookingValidationError = (title: string, message: string) => {
    setBookingError(message);
    Alert.alert(title, message);
  };

  const handleSubmitBooking = async () => {
    Keyboard.dismiss();
    setBookingError(null);

    const targetRoom = bookingRoom || selectedRoom;
    if (!targetRoom) {
      showBookingValidationError(
        "Chưa xác định phòng",
        "Không tìm thấy thông tin phòng trọ. Vui lòng đóng hộp thoại và chọn lại phòng.",
      );
      return;
    }

    if (currentTenantRoomId) {
      showBookingValidationError(
        "Bạn đang thuê phòng khác",
        "Tài khoản của bạn hiện đang thuộc một phòng thuê khác. Vui lòng hoàn tất trả phòng cũ với chủ trọ trước khi đặt lịch thuê phòng mới.",
      );
      return;
    }

    if (!isValidFutureOrTodayDate(bookingDate)) {
      showBookingValidationError(
        "Ngày hẹn không hợp lệ",
        "Vui lòng chọn hoặc nhập ngày theo định dạng YYYY-MM-DD (từ hôm nay trở đi).",
      );
      return;
    }

    if (!isValidTimeText(bookingTime)) {
      showBookingValidationError(
        "Giờ hẹn không hợp lệ",
        "Vui lòng chọn khung giờ hoặc nhập đúng định dạng HH:MM (VD: 09:30).",
      );
      return;
    }

    const cleanPhone = bookingPhone.replace(/[\s.-]/g, "").trim();
    if (!/^(0|\+84)[0-9]{8,10}$/.test(cleanPhone)) {
      showBookingValidationError(
        "Số điện thoại chưa hợp lệ",
        "Vui lòng nhập số điện thoại liên hệ hợp lệ (VD: 0912345678) để chủ trọ xác nhận.",
      );
      return;
    }

    const landlordId =
      targetRoom.landlord_id ?? targetRoom.owner_id ?? targetRoom.user_id;
    if (!landlordId) {
      showBookingValidationError(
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
      if (!user) throw new Error("Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.");

      const [{ data: latestRoom, error: roomCheckErr }, { data: existingAppts }] =
        await Promise.all([
          supabase
            .from("rooms")
            .select("status, is_active")
            .eq("id", targetRoom.id)
            .maybeSingle(),
          supabase
            .from("viewing_appointments")
            .select("id")
            .eq("room_id", targetRoom.id)
            .eq("tenant_id", user.id)
            .in("status", ["pending", "confirmed"])
            .limit(1),
        ]);

      if (roomCheckErr) throw roomCheckErr;

      if (
        !latestRoom ||
        latestRoom.status !== "empty" ||
        latestRoom.is_active === false
      ) {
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
        room_id: targetRoom.id,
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
            targetRoom,
          )} lúc ${bookingTime.trim()} ngày ${formatDateVN(bookingDate.trim())}.`,
          is_read: false,
        });
      } catch {
        // Không chặn đặt lịch nếu thông báo lỗi tạm thời
      }

      setBookingModalVisible(false);
      setBookingError(null);
      await fetchEmptyRooms();
      Alert.alert(
        "Đã gửi lịch hẹn",
        `Yêu cầu xem ${getRoomTitle(
          targetRoom,
        )} lúc ${bookingTime.trim()} ngày ${formatDateVN(
          bookingDate.trim(),
        )} đã được gửi tới chủ trọ.`,
      );
    } catch (err: unknown) {
      const errObj = err as {
        message?: string;
        details?: string;
        hint?: string;
        code?: string;
      };
      const msg =
        errObj?.message ||
        (err instanceof Error ? err.message : null) ||
        "Không thể gửi yêu cầu hẹn xem phòng.";
      const extra = [errObj?.code, errObj?.details].filter(Boolean).join(" - ");
      const fullMsg = extra ? `${msg} (${extra})` : msg;
      setBookingError(fullMsg);
      Alert.alert("Lỗi đặt lịch", fullMsg);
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

  const renderBookingSheetContent = () => {
    const targetRoom = bookingRoom || selectedRoom;
    return (
      <KeyboardAvoidingView
        style={styles.sheetOverlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={closeBookingModal} />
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
                {targetRoom ? getRoomTitle(targetRoom) : "Phòng trọ"}
                {landlordInfo?.full_name
                  ? ` · Chủ trọ: ${landlordInfo.full_name}`
                  : ""}
              </Text>
            </View>
            <TouchableOpacity
              onPress={closeBookingModal}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={24} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingBottom: Platform.OS === "android" ? keyboardHeight : 8,
            }}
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
                    onPress={() => {
                      setBookingDate(opt.value);
                      setBookingError(null);
                    }}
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
              onChangeText={(text) => {
                setBookingDate(text);
                setBookingError(null);
              }}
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
                    onPress={() => {
                      setBookingTime(slot);
                      setBookingError(null);
                    }}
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
              onChangeText={(text) => {
                setBookingTime(text);
                setBookingError(null);
              }}
              placeholder="Hoặc nhập giờ HH:MM (VD: 15:30)"
              placeholderTextColor="#94A3B8"
            />

            <Text style={styles.bookingLabel}>Số điện thoại liên hệ *</Text>
            <TextInput
              style={styles.bookingInput}
              value={bookingPhone}
              onChangeText={(text) => {
                setBookingPhone(text);
                setBookingError(null);
              }}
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

            {bookingError && (
              <View style={styles.bookingErrorBox}>
                <Ionicons name="alert-circle" size={16} color="#DC2626" />
                <Text style={styles.bookingErrorText}>{bookingError}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.submitBookingBtn,
                submittingBooking && { opacity: 0.6 },
              ]}
              activeOpacity={0.85}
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
    );
  };

  const renderMyAppointmentsSheetContent = () => (
    <View style={styles.sheetOverlay}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setMyAppointmentsModalVisible(false)}
      />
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
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="close" size={24} color="#64748B" />
          </TouchableOpacity>
        </View>

        {myAppointments.length === 0 ? (
          <View style={styles.emptyAppointmentsBox}>
            <Ionicons name="calendar-outline" size={40} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có lịch hẹn nào</Text>
            <Text style={styles.emptyDesc}>
              Chọn một phòng đang trống và bấm "Hẹn lịch xem phòng" để đặt lịch
              với chủ trọ.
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
            })}
          </ScrollView>
        )}
      </View>
    </View>
  );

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

      {/* Modal chi tiết phòng (tích hợp sẵn lớp phủ đặt lịch & lịch hẹn để không xung đột Modal trên iOS) */}
      <Modal
        visible={Boolean(selectedRoom)}
        animationType="slide"
        onRequestClose={() => {
          if (bookingModalVisible) {
            closeBookingModal();
            return;
          }
          if (myAppointmentsModalVisible) {
            setMyAppointmentsModalVisible(false);
            return;
          }
          closeRoomDetail();
        }}
      >
        {selectedRoom && (
          <View style={styles.modalScreen}>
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
                  onPress={closeRoomDetail}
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

            {/* Lớp phủ đặt lịch ngay trên màn hình chi tiết phòng (tránh xung đột 2 Modal trên iOS) */}
            {bookingModalVisible && (
              <View style={styles.inlineOverlayWrap}>
                {renderBookingSheetContent()}
              </View>
            )}

            {/* Lớp phủ lịch hẹn của tôi khi mở từ bên trong màn hình chi tiết phòng */}
            {myAppointmentsModalVisible && (
              <View style={styles.inlineOverlayWrap}>
                {renderMyAppointmentsSheetContent()}
              </View>
            )}
          </View>
        )}
      </Modal>

      {/* Modal danh sách lịch hẹn khi mở trực tiếp từ trang Tìm trọ */}
      <Modal
        visible={!selectedRoom && myAppointmentsModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMyAppointmentsModalVisible(false)}
      >
        {renderMyAppointmentsSheetContent()}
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
  inlineOverlayWrap: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 50,
    elevation: 20,
  },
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
    marginHorizontal: 14,
    marginTop: 12,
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
    marginHorizontal: 14,
    marginTop: 12,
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
    maxHeight: "88%",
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
  bookingErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  bookingErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#DC2626",
    lineHeight: 17,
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