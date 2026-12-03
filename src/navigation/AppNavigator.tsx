import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import RoomsScreen from '../screens/landlord/RoomsScreen';
import StatsScreen from '../screens/landlord/StatsScreen';
import BankSettingScreen from '../screens/landlord/BankSettingScreen';
import MaintenanceScreen from '../screens/maintenance/MaintenanceScreen';
import NotificationsScreen from '../screens/notifications/NotificationsScreen';

// Màn hình chờ sẵn cho SV2 (Bách), SV3 (Đại), SV4 (Toàn) thay thế sau
const Placeholder = ({ label }: { label: string }) => (
  <View style={styles.center}>
    <Text style={styles.placeholderText}>{label}</Text>
  </View>
);

const RecordMeterPlaceholder = () => (
  <Placeholder label="Phân hệ Chốt điện nước (SV2 - Bách)" />
);
const LandlordBillsPlaceholder = () => (
  <Placeholder label="Phân hệ Hóa đơn Chủ trọ (SV2 - Bách)" />
);
const LandlordMaintenanceScreen = () => <MaintenanceScreen role="landlord" />;
const LandlordNotificationsScreen = () => <NotificationsScreen role="landlord" />;
const TenantMaintenanceScreen = () => <MaintenanceScreen role="tenant" />;
const TenantNotificationsScreen = () => <NotificationsScreen role="tenant" />;

function TenantTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Tab.Screen name="Maintenance" component={TenantMaintenanceScreen} options={{ title: '\u0053\u1ef1 c\u1ed1' }} />
      <Tab.Screen name="Notifications" component={TenantNotificationsScreen} options={{ title: '\u0054h\u00f4ng b\u00e1o' }} />
    </Tab.Navigator>
  );
}

const TenantHomePlaceholder = () => (
  <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
    <View style={{ padding: 8, alignItems: 'flex-end' }}>
      <TouchableOpacity style={styles.logoutLink} onPress={() => supabase.auth.signOut()}>
        <Text style={styles.logoutText}>{String.fromCharCode(272) + String.fromCharCode(259) + "ng xu" + String.fromCharCode(7845) + "t"}</Text>
      </TouchableOpacity>
    </View>
    <TenantTabs />
  </View>
);

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function LandlordTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerTitleAlign: 'center' }}>
      <Tab.Screen
        name="Rooms"
        component={RoomsScreen}
        options={{ title: 'Phòng trọ' }}
      />
      <Tab.Screen
        name="RecordMeter"
        component={RecordMeterPlaceholder}
        options={{ title: 'Chốt số' }}
      />
      <Tab.Screen
        name="LandlordBills"
        component={LandlordBillsPlaceholder}
        options={{ title: 'Hóa đơn' }}
      />
      <Tab.Screen
        name="Maintenance"
        component={LandlordMaintenanceScreen}
        options={{ title: 'Sự cố' }}
      />
      <Tab.Screen
        name="Stats"
        component={StatsScreen}
        options={{ title: 'Thống kê' }}
      />
      <Tab.Screen
        name="Notifications"
        component={LandlordNotificationsScreen}
        options={{ title: '\u0054h\u00f4ng b\u00e1o' }}
      />
    </Tab.Navigator>
  );
}

type AuthState =
  | { status: 'checking' }
  | { status: 'unauthenticated' }
  | { status: 'ready'; role: 'landlord' | 'tenant' }
  | { status: 'error'; message: string };

export default function AppNavigator() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [authState, setAuthState] = useState<AuthState>({ status: 'checking' });

  // 1. Lấy session ban đầu và lắng nghe thay đổi Auth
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

  // 2. Chỉ truy vấn role sau khi đã xác định xong sessionReady
  useEffect(() => {
    if (!sessionReady) return;

    if (!session) {
      setAuthState({ status: 'unauthenticated' });
      return;
    }

    let isMounted = true;
    setAuthState({ status: 'checking' });

    supabase
      .from('users')
      .select('role')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error || !data) {
          setAuthState({
            status: 'error',
            message: 'Không tìm thấy hồ sơ. Vui lòng đăng xuất và thử lại.',
          });
        } else {
          setAuthState({
            status: 'ready',
            role: data.role as 'landlord' | 'tenant',
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [session, sessionReady]);

  if (!sessionReady || authState.status === 'checking') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  if (authState.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{authState.message}</Text>
        <TouchableOpacity onPress={() => supabase.auth.signOut()}>
          <Text style={styles.retryLogoutText}>Đăng xuất</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authState.status === 'unauthenticated' ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : authState.role === 'landlord' ? (
          <>
            <Stack.Screen name="LandlordMain" component={LandlordTabs} />
            <Stack.Screen
              name="BankSetting"
              component={BankSettingScreen}
              options={{ headerShown: true, title: 'Cài đặt VietQR & Tài khoản' }}
            />
          </>
        ) : (
          <Stack.Screen name="TenantHome" component={TenantHomePlaceholder} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  placeholderText: { color: '#64748B', fontSize: 15, textAlign: 'center' },
  tenantTitle: { fontSize: 16, marginBottom: 16, color: '#0F172A' },
  logoutLink: { paddingVertical: 8, paddingHorizontal: 16 },
  logoutText: { color: '#DC2626', fontWeight: '700' },
  errorText: { color: '#DC2626', marginBottom: 16, textAlign: 'center' },
  retryLogoutText: { color: '#1E3A8A', fontWeight: '700' },
});
