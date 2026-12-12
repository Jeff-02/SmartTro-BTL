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