import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { NavigationContainer, useFocusEffect } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

import WelcomeScreen from "../screens/auth/WelcomeScreen";
import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import RoomsScreen from "../screens/landlord/RoomsScreen";
import BankSettingScreen from "../screens/landlord/BankSettingScreen";
import RecordMeterScreen from "../screens/landlord/RecordMeterScreen";
import LandlordBillsScreen from "../screens/landlord/LandlordBillsScreen";
import StatsScreen from "../screens/landlord/StatsScreen";
import LandlordReviewsScreen from "../screens/landlord/LandlordReviewsScreen";
import LandlordAppointmentsScreen from "../screens/landlord/LandlordAppointmentsScreen";
import FindRoomsScreen from "../screens/tenant/FindRoomsScreen";
import TenantHomeScreen from "../screens/tenant/TenantHomeScreen";
import InvoiceDetailScreen from "../screens/tenant/InvoiceDetailScreen";
import MaintenanceScreen from "../screens/maintenance/MaintenanceScreen";
import NotificationsScreen from "../screens/notifications/NotificationsScreen";
import ProfileScreen from "../screens/profile/ProfileScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const LandlordMaintenanceScreen = () => <MaintenanceScreen role="landlord" />;
const LandlordNotificationsScreen = () => (
  <NotificationsScreen role="landlord" />
);
const TenantMaintenanceScreen = () => <MaintenanceScreen role="tenant" />;
const TenantNotificationsScreen = () => <NotificationsScreen role="tenant" />;

function confirmLogout() {
  Alert.alert("Đăng xuất", "Bạn có chắc muốn đăng xuất khỏi tài khoản?", [
    { text: "Hủy", style: "cancel" },
    {
      text: "Đăng xuất",
      style: "destructive",
      onPress: () => {
        supabase.auth.signOut();
      },
    },
  ]);
}

function TenantTabs({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(
    insets.bottom,
    Platform.OS === "android" ? 12 : 0,
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitleAlign: "center",
        headerStyle: {
          backgroundColor: "#FFFFFF",
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: "#E2E8F0",
        },
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 17,
          color: "#0F172A",
        },
        headerRight: () => (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => navigation.navigate("Profile")}
              accessibilityLabel="Hồ sơ cá nhân"
            >
              <Ionicons name="person-outline" size={20} color="#1E3A8A" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.headerLogoutBtn}
              onPress={confirmLogout}
              accessibilityLabel="Đăng xuất"
            >
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ),
        tabBarActiveTintColor: "#1E3A8A",
        tabBarInactiveTintColor: "#64748B",
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E2E8F0",
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "search-outline";
          if (route.name === "FindRooms") {
            iconName = focused ? "search" : "search-outline";
          } else if (route.name === "TenantHome") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "TenantMaintenance") {
            iconName = focused ? "build" : "build-outline";
          } else if (route.name === "TenantNotifications") {
            iconName = focused ? "notifications" : "notifications-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="FindRooms"
        component={FindRoomsScreen}
        options={{ title: "Tìm trọ" }}
      />
      <Tab.Screen
        name="TenantHome"
        component={TenantHomeScreen}
        options={{ title: "Phòng tôi" }}
      />
      <Tab.Screen
        name="TenantMaintenance"
        component={TenantMaintenanceScreen}
        options={{ title: "Báo hỏng" }}
      />
      <Tab.Screen
        name="TenantNotifications"
        component={TenantNotificationsScreen}
        options={{ title: "Thông báo" }}
      />
    </Tab.Navigator>
  );
}

function LandlordTabs({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(
    insets.bottom,
    Platform.OS === "android" ? 12 : 0,
  );
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingAppointmentsCount, setPendingAppointmentsCount] = useState(0);

  const fetchHeaderBadges = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const [notifRes, apptRes] = await Promise.all([
        supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("is_read", false)
          .eq("user_id", user.id),
        supabase
          .from("viewing_appointments")
          .select("id", { count: "exact", head: true })
          .eq("landlord_id", user.id)
          .eq("status", "pending"),
      ]);
      setUnreadCount(notifRes.count ?? 0);
      setPendingAppointmentsCount(apptRes.count ?? 0);
    } catch {
      // Bỏ qua nếu mất mạng tạm thời
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchHeaderBadges();
    }, [fetchHeaderBadges]),
  );

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerTitleAlign: "center",
        headerStyle: {
          backgroundColor: "#FFFFFF",
          elevation: 0,
          shadowOpacity: 0,
          borderBottomWidth: 1,
          borderBottomColor: "#E2E8F0",
        },
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 17,
          color: "#0F172A",
        },
        headerRight: () => (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.calendarBtn}
              onPress={() => navigation.navigate("LandlordAppointments")}
              accessibilityLabel="Lịch hẹn xem phòng"
            >
              <Ionicons name="calendar-outline" size={20} color="#1E3A8A" />
              {pendingAppointmentsCount > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.starBtn}
              onPress={() => navigation.navigate("LandlordReviews")}
              accessibilityLabel="Xem đánh giá phòng"
            >
              <Ionicons name="star-outline" size={20} color="#D97706" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() => navigation.navigate("LandlordNotifications")}
              accessibilityLabel="Mở thông báo"
            >
              <Ionicons name="notifications-outline" size={20} color="#0F172A" />
              {unreadCount > 0 && <View style={styles.bellDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.profileBtn}
              onPress={() => navigation.navigate("Profile")}
              accessibilityLabel="Hồ sơ cá nhân"
            >
              <Ionicons name="person-outline" size={19} color="#1E3A8A" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.headerLogoutBtn}
              onPress={confirmLogout}
              accessibilityLabel="Đăng xuất"
            >
              <Ionicons name="log-out-outline" size={20} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ),
        tabBarActiveTintColor: "#1E3A8A",
        tabBarInactiveTintColor: "#64748B",
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
          marginTop: 2,
        },
        tabBarStyle: {
          backgroundColor: "#FFFFFF",
          borderTopWidth: 1,
          borderTopColor: "#E2E8F0",
          height: 58 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "home-outline";
          if (route.name === "Rooms") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "RecordMeter") {
            iconName = focused ? "flash" : "flash-outline";
          } else if (route.name === "LandlordBills") {
            iconName = focused ? "receipt" : "receipt-outline";
          } else if (route.name === "Maintenance") {
            iconName = focused ? "build" : "build-outline";
          } else if (route.name === "Stats") {
            iconName = focused ? "stats-chart" : "stats-chart-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Rooms"
        component={RoomsScreen}
        options={{ title: "Phòng trọ" }}
      />
      <Tab.Screen
        name="RecordMeter"
        component={RecordMeterScreen}
        options={{ title: "Chốt số" }}
      />
      <Tab.Screen
        name="LandlordBills"
        component={LandlordBillsScreen}
        options={{ title: "Hóa đơn" }}
      />
      <Tab.Screen
        name="Maintenance"
        component={LandlordMaintenanceScreen}
        options={{ title: "Sự cố" }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{ title: "Thống kê" }}
      />
    </Tab.Navigator>
  );
}

type AuthState =
  | { status: "checking" }
  | { status: "unauthenticated" }
  | { status: "ready"; role: "landlord" | "tenant" }
  | { status: "error"; message: string };

function RootNavigator() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [authState, setAuthState] = useState<AuthState>({ status: "checking" });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionReady(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!sessionReady) return;

    if (!session) {
      setAuthState({ status: "unauthenticated" });
      return;
    }

    let isMounted = true;
    setAuthState({ status: "checking" });

    supabase
      .from("users")
      .select("role")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error || !data) {
          setAuthState({
            status: "error",
            message: "Không tìm thấy hồ sơ. Vui lòng đăng xuất và thử lại.",
          });
        } else {
          setAuthState({
            status: "ready",
            role: data.role as "landlord" | "tenant",
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [session, sessionReady]);

  if (!sessionReady || authState.status === "checking") {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  if (authState.status === "error") {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{authState.message}</Text>
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={() => supabase.auth.signOut()}
        >
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authState.status === "unauthenticated" ? (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : authState.role === "landlord" ? (
          <>
            <Stack.Screen name="LandlordMain" component={LandlordTabs} />
            <Stack.Screen
              name="BankSetting"
              component={BankSettingScreen}
              options={{
                headerShown: true,
                title: "Cài đặt VietQR & Tài khoản",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="LandlordReviews"
              component={LandlordReviewsScreen}
              options={{
                headerShown: true,
                title: "Đánh giá phòng trọ",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="LandlordAppointments"
              component={LandlordAppointmentsScreen}
              options={{
                headerShown: true,
                title: "Lịch hẹn xem phòng",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="LandlordNotifications"
              component={LandlordNotificationsScreen}
              options={{
                headerShown: true,
                title: "Thông báo",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
              options={{
                headerShown: true,
                title: "Hồ sơ cá nhân",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
          </>
        ) : (
          <>
            <Stack.Screen name="TenantMain" component={TenantTabs} />
            <Stack.Screen
              name="InvoiceDetail"
              component={InvoiceDetailScreen}
              options={{
                headerShown: true,
                title: "Chi tiết hóa đơn & Thanh toán",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
              options={{
                headerShown: true,
                title: "Hồ sơ cá nhân",
                headerTitleAlign: "center",
                headerTintColor: "#0F172A",
                headerStyle: { backgroundColor: "#FFFFFF" },
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function AppNavigator() {
  return (
    <SafeAreaProvider>
      <RootNavigator />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    padding: 24,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginRight: 10,
  },
  calendarBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
    position: "relative",
  },
  starBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#FEF3C7",
  },
  bellBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    position: "relative",
  },
  profileBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
  },
  headerLogoutBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: "#FEF2F2",
  },
  bellDot: {
    position: "absolute",
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#DC2626",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: "#FEE2E2",
  },
  logoutText: { color: "#DC2626", fontWeight: "700", fontSize: 14 },
  errorText: { color: "#DC2626", marginBottom: 16, textAlign: "center" },
});