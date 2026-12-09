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