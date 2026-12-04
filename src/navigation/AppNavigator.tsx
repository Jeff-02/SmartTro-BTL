import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

import LoginScreen from "../screens/auth/LoginScreen";
import RegisterScreen from "../screens/auth/RegisterScreen";
import RoomsScreen from "../screens/landlord/RoomsScreen";
import BankSettingScreen from "../screens/landlord/BankSettingScreen";
import RecordMeterScreen from "../screens/landlord/RecordMeterScreen";
import LandlordBillsScreen from "../screens/landlord/LandlordBillsScreen";
import TenantHomeScreen from "../screens/tenant/TenantHomeScreen";
import InvoiceDetailScreen from "../screens/tenant/InvoiceDetailScreen";

const Placeholder = ({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
}) => (
  <View style={styles.center}>
    <View style={styles.placeholderIconBox}>
      <Ionicons name={icon} size={32} color="#1E3A8A" />
    </View>
    <Text style={styles.placeholderTitle}>{title}</Text>
    <Text style={styles.placeholderText}>{subtitle}</Text>
  </View>
);

const MaintenancePlaceholder = () => (
  <Placeholder
    icon="build-outline"
    title="Báo cáo sự cố"
    subtitle="Phân hệ đang được SV4 (Khánh Toàn) phát triển"
  />
);

const StatsPlaceholder = () => (
  <Placeholder
    icon="stats-chart-outline"
    title="Thống kê doanh thu"
    subtitle="Phân hệ đang được SV4 (Khánh Toàn) phát triển"
  />
);

const NotificationsPlaceholder = () => (
  <Placeholder
    icon="notifications-outline"
    title="Thông báo"
    subtitle="Phân hệ đang được SV4 (Khánh Toàn) phát triển"
  />
);

function TenantTabs() {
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
          if (route.name === "TenantHome") {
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
        name="TenantHome"
        component={TenantHomeScreen}
        options={{ title: "Trang chủ" }}
      />
      <Tab.Screen
        name="TenantMaintenance"
        component={MaintenancePlaceholder}
        options={{ title: "Báo hỏng" }}
      />
      <Tab.Screen
        name="TenantNotifications"
        component={NotificationsPlaceholder}
        options={{ title: "Thông báo" }}
      />
    </Tab.Navigator>
  );
}

const TenantHomePlaceholder = () => (
  <View style={styles.center}>
    <View style={styles.placeholderIconBox}>
      <Ionicons name="home-outline" size={32} color="#1E3A8A" />
    </View>
    <Text style={styles.placeholderTitle}>Không gian Người thuê</Text>
    <Text style={styles.placeholderText}>
      Phân hệ đang được SV3 (Đức Đại) phát triển
    </Text>
    <TouchableOpacity
      style={styles.logoutBtn}
      onPress={() => supabase.auth.signOut()}
    >
      <Ionicons name="log-out-outline" size={18} color="#DC2626" />
      <Text style={styles.logoutText}>Đăng xuất</Text>
    </TouchableOpacity>
  </View>
);

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function LandlordTabs() {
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
        component={MaintenancePlaceholder}
        options={{ title: "Sự cố" }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsPlaceholder}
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
  placeholderIconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 6,
  },
  placeholderText: {
    color: "#64748B",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 20,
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
