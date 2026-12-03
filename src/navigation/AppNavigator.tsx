import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';

// Tạm thời tạo màn hình rỗng cho Chủ trọ và Người thuê để test
const LandlordHome = () => <View style={{flex:1, justifyContent:'center', alignItems:'center'}}><Text>Giao diện Chủ Trọ</Text></View>;
const TenantHome = () => <View style={{flex:1, justifyContent:'center', alignItems:'center'}}><Text>Giao diện Người Thuê</Text></View>;

const Stack = createNativeStackNavigator();

type AuthState =
  | { status: 'checking' }
  | { status: 'unauthenticated' }
  | { status: 'ready'; role: 'landlord' | 'tenant' }
  | { status: 'error'; message: string };

export default function AppNavigator() {
  const [authState, setAuthState] = useState<AuthState>({ status: 'checking' });
  const [session, setSession] = useState<Session | null>(null);

  // 1. Lắng nghe session
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, []);

  // 2. Lấy role
  useEffect(() => {
    if (!session) {
      setAuthState({ status: 'unauthenticated' });
      return;
    }
    
    let isMounted = true;
    supabase.from('users').select('role').eq('id', session.user.id).maybeSingle()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error || !data) {
          setAuthState({ status: 'error', message: 'Không tìm thấy hồ sơ. Vui lòng đăng xuất và thử lại.' });
        } else {
          setAuthState({ status: 'ready', role: data.role as 'landlord' | 'tenant' });
        }
      });
    return () => { isMounted = false; };
  }, [session]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  if (authState.status === 'checking') {
    return <View style={styles.center}><ActivityIndicator size="large" /></View>;
  }

  if (authState.status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={{ color: 'red', marginBottom: 20 }}>{authState.message}</Text>
        <TouchableOpacity onPress={handleLogout}><Text style={{ color: 'blue' }}>Đăng xuất</Text></TouchableOpacity>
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
          <Stack.Screen name="LandlordHome" component={LandlordHome} />
        ) : (
          <Stack.Screen name="TenantHome" component={TenantHome} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' }
});