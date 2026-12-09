import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { supabase } from "../../lib/supabase";

interface FindRoomsProps {
  navigation: {
    navigate: (screen: string) => void;
  };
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

export default function FindRoomsScreen({ navigation }: FindRoomsProps) {
  const insets = useSafeAreaInsets();
  const detailScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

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
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const scrollDetailToBottom = () => {
    setTimeout(() => {
      detailScrollRef.current?.scrollToEnd({ animated: true });
    }, 140);
  };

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

      const roomIds = roomList.map((r) => r.id).filter(Boolean);
      const [favRes, revRes] = await Promise.all([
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
      ]);

      if (favRes.data) {
        setFavoriteIds(new Set(favRes.data.map((f: any) => String(f.room_id))));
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
    setNewRating(5);
    setNewComment("");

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

  const handleSubmitReview = async () => {
    Keyboard.dismiss();
    if (!selectedRoom) return;
    if (!newComment.trim()) {
      Alert.alert("Thiếu nội dung", "Vui lòng viết nhận xét về phòng trọ.");
      return;
    }

    setSubmittingReview(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập hết hạn");

      const { error } = await supabase.from("reviews").insert({
        room_id: selectedRoom.id,
        tenant_id: user.id,
        rating: newRating,
        comment: newComment.trim(),
      });

      if (error) throw error;

      setNewComment("");
      setNewRating(5);
      await Promise.all([
        fetchReviewsForRoom(String(selectedRoom.id)),
        fetchEmptyRooms(),
      ]);
      Alert.alert("Cảm ơn bạn", "Đánh giá của bạn đã được gửi thành công.");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Không thể gửi đánh giá";
      Alert.alert("Lỗi", msg);
    } finally {
      setSubmittingReview(false);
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

  const handleGoToInviteCode = () => {
    setSelectedRoom(null);
    navigation.navigate("TenantHome");
  };

  const renderRoomCard = ({ item }: { item: RoomRecord }) => {
    const id = String(item.id);
    const hasValidImage = Boolean(item.image_url) && !brokenImages[id];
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
              source={{ uri: item.image_url }}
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
              <TouchableOpacity onPress={handleGoToInviteCode}>
                <Text style={styles.inviteShortcut}>Có mã mời? Vào phòng →</Text>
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
              ref={detailScrollRef}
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
              {selectedRoom.image_url &&
              !brokenImages[String(selectedRoom.id)] ? (
                <Image
                  source={{ uri: selectedRoom.image_url }}
                  style={styles.modalImage}
                  resizeMode="cover"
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
                    Chưa có đánh giá nào. Hãy là người đầu tiên nhận xét phòng
                    này!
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

                <View style={styles.writeReviewBox}>
                  <Text style={styles.writeReviewLabel}>
                    Đánh giá của bạn:
                  </Text>
                  <View style={styles.pickStarsRow}>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <TouchableOpacity
                        key={s}
                        onPress={() => setNewRating(s)}
                      >
                        <Ionicons
                          name={s <= newRating ? "star" : "star-outline"}
                          size={24}
                          color={s <= newRating ? "#F59E0B" : "#CBD5E1"}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TextInput
                    style={styles.reviewInput}
                    value={newComment}
                    onChangeText={setNewComment}
                    onFocus={scrollDetailToBottom}
                    placeholder="Chia sẻ trải nghiệm về phòng trọ..."
                    placeholderTextColor="#94A3B8"
                    multiline
                  />
                  <TouchableOpacity
                    style={[
                      styles.sendReviewBtn,
                      submittingReview && { opacity: 0.6 },
                    ]}
                    onPress={handleSubmitReview}
                    disabled={submittingReview}
                  >
                    <Text style={styles.sendReviewBtnText}>
                      {submittingReview ? "Đang gửi..." : "Gửi đánh giá"}
                    </Text>
                  </TouchableOpacity>
                </View>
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
                style={styles.inviteBtn}
                activeOpacity={0.85}
                onPress={handleGoToInviteCode}
              >
                <Ionicons name="key-outline" size={18} color="#1E3A8A" />
                <Text style={styles.inviteBtnText}>Nhập mã mời</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        )}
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
  inviteShortcut: { fontSize: 12, fontWeight: "700", color: "#1E3A8A" },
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
  inviteBtn: {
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
  inviteBtnText: { color: "#1E3A8A", fontSize: 15, fontWeight: "700" },
});