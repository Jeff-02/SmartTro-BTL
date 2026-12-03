import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';

interface RoomSummary {
  id: string;
  status: 'empty' | 'occupied';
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
}

const INITIAL_STATS: Stats = {
  emptyRooms: 0,
  occupiedRooms: 0,
  revenue: 0,
  repairCosts: 0,
};

const COLORS = {
  navy: '#1E3A8A',
  ink: '#0F172A',
  muted: '#64748B',
  bg: '#F8FAFC',
  line: '#E2E8F0',
  blue: '#2563EB',
  green: '#15803D',
  orange: '#C2410C',
  red: '#B91C1C',
};

function toAmount(value: number | string | null) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
}

function formatCurrency(value: number) {
  return `${Math.round(value).toLocaleString('vi-VN')} đ`;
}

function StatCard({
  label,
  value,
  detail,
  color,
}: {
  label: string;
  value: string;
  detail?: string;
  color: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricAccent, { backgroundColor: color }]} />
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color }]}>{value}</Text>
      {detail ? <Text style={styles.metricDetail}>{detail}</Text> : null}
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
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error('Không tìm thấy phiên đăng nhập. Hãy đăng nhập lại.');

      const { data: roomRows, error: roomError } = await supabase
        .from('rooms')
        .select('id, status')
        .eq('landlord_id', user.id)
        .eq('is_active', true);
      if (roomError) throw roomError;

      const rooms = (roomRows ?? []) as RoomSummary[];
      const occupiedRooms = rooms.filter((room) => room.status === 'occupied').length;
      const emptyRooms = rooms.filter((room) => room.status === 'empty').length;
      let revenue = 0;
      let repairCosts = 0;

      if (rooms.length > 0) {
        const roomIds = rooms.map((room) => room.id);
        const [invoiceResult, maintenanceResult] = await Promise.all([
          supabase.from('invoices').select('total_amount, status').in('room_id', roomIds).eq('status', 'paid'),
          supabase.from('maintenance').select('repair_cost').in('room_id', roomIds),
        ]);
        if (invoiceResult.error) throw invoiceResult.error;
        if (maintenanceResult.error) throw maintenanceResult.error;

        revenue = ((invoiceResult.data ?? []) as InvoiceSummary[])
          .reduce((sum, invoice) => sum + toAmount(invoice.total_amount), 0);
        repairCosts = ((maintenanceResult.data ?? []) as MaintenanceSummary[])
          .reduce((sum, item) => sum + toAmount(item.repair_cost), 0);
      }

      setStats({ emptyRooms, occupiedRooms, revenue, repairCosts });
      setLoadError(null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Không thể tải số liệu thống kê.';
      setLoadError(message);
      Alert.alert('Không tải được thống kê', message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadStats(); }, [loadStats]));

  const refresh = async () => {
    setRefreshing(true);
    try {
      await loadStats();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.navy} /></View>;
  }

  const totalRooms = stats.emptyRooms + stats.occupiedRooms;
  const occupancy = totalRooms === 0 ? 0 : Math.round((stats.occupiedRooms / totalRooms) * 100);
  const net = stats.revenue - stats.repairCosts;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text style={styles.pageTitle}>Thống kê tổng quan</Text>
      <Text style={styles.subtitle}>Tổng hợp hoạt động các phòng đang quản lý</Text>

      {loadError ? (
        <TouchableOpacity style={styles.errorBox} onPress={loadStats} accessibilityRole="button">
          <Text style={styles.errorTitle}>Chưa tải đủ số liệu</Text>
          <Text style={styles.errorMessage}>{loadError}</Text>
          <Text style={styles.retryText}>Chạm để thử lại</Text>
        </TouchableOpacity>
      ) : null}

      <View style={styles.cardsGrid}>
        <StatCard
          label="Phòng trọ"
          value={String(totalRooms)}
          detail={`${stats.occupiedRooms} đang thuê · ${stats.emptyRooms} còn trống`}
          color={COLORS.blue}
        />
        <StatCard label="Doanh thu đã thu" value={formatCurrency(stats.revenue)} detail="Từ hóa đơn đã thanh toán" color={COLORS.green} />
        <StatCard label="Chi phí sửa chữa" value={formatCurrency(stats.repairCosts)} detail="Tổng chi phí bảo trì đã ghi nhận" color={COLORS.orange} />
        <StatCard label="Lợi nhuận ròng" value={formatCurrency(net)} detail="Doanh thu đã thu − chi phí sửa chữa" color={net < 0 ? COLORS.red : COLORS.navy} />
      </View>

      <View style={styles.occupancyCard}>
        <View style={styles.occupancyHeading}>
          <View>
            <Text style={styles.occupancyTitle}>Tỷ lệ lấp đầy</Text>
            <Text style={styles.metricDetail}>{stats.occupiedRooms}/{totalRooms} phòng đang có người thuê</Text>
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
        {totalRooms === 0 ? <Text style={styles.metricDetail}>Thêm phòng để bắt đầu theo dõi tỷ lệ lấp đầy.</Text> : null}
      </View>

      <Text style={styles.footnote}>Số liệu được tính từ các phòng đang hoạt động, hóa đơn đã thanh toán và chi phí sự cố đã ghi nhận.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 28 },
  pageTitle: { fontSize: 23, fontWeight: '800', color: COLORS.ink },
  subtitle: { fontSize: 13, color: COLORS.muted, marginTop: 5, marginBottom: 16 },
  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricCard: { width: '48%', flexGrow: 1, minHeight: 132, borderRadius: 12, padding: 13, backgroundColor: '#FFF', borderWidth: 1, borderColor: COLORS.line, overflow: 'hidden' },
  metricAccent: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  metricLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '700', marginTop: 3 },
  metricValue: { fontSize: 20, fontWeight: '800', marginTop: 10 },
  metricDetail: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 6 },
  occupancyCard: { backgroundColor: '#FFF', borderWidth: 1, borderColor: COLORS.line, borderRadius: 12, padding: 15, marginTop: 12 },
  occupancyHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  occupancyTitle: { color: COLORS.ink, fontSize: 16, fontWeight: '800' },
  occupancyPercent: { color: COLORS.navy, fontSize: 22, fontWeight: '800' },
  progressTrack: { height: 12, backgroundColor: '#DBEAFE', borderRadius: 10, overflow: 'hidden', marginTop: 14 },
  progressFill: { height: '100%', backgroundColor: COLORS.blue, borderRadius: 10 },
  footnote: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 14 },
  errorBox: { backgroundColor: '#FEF2F2', borderColor: '#FECACA', borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12 },
  errorTitle: { color: COLORS.red, fontWeight: '800', fontSize: 14 },
  errorMessage: { color: '#7F1D1D', fontSize: 12, marginTop: 4 },
  retryText: { color: COLORS.navy, fontSize: 12, fontWeight: '800', marginTop: 8 },
});
