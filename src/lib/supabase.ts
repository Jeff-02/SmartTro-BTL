import 'react-native-url-polyfill/auto';

import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// 1. Lấy thông tin từ file .env
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Thiếu EXPO_PUBLIC_SUPABASE_URL hoặc EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY trong file .env'
  );
}

// 2. Khởi tạo Supabase Client dùng chung toàn ứng dụng
export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey,
  {
    auth: {
      ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

// 3. Tự động quản lý phiên đăng nhập khi ứng dụng chạy nền
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

// 4. Upload ảnh lên bucket Private 'images'
// Trả về đường dẫn file, KHÔNG trả về Public URL.
export async function uploadImage(
  uri: string,
  folder: string
): Promise<string | null> {
  try {
    const cleanFolder = folder
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '');

    if (
      !cleanFolder ||
      cleanFolder.split('/').some(
        (part) => !part || part === '.' || part === '..'
      )
    ) {
      throw new Error('Đường dẫn thư mục không hợp lệ');
    }

    // Xác định định dạng ảnh
    const cleanUri = uri.split(/[?#]/)[0];
    const ext = cleanUri.split('.').pop()?.toLowerCase();

    const mimeTypes: Record<string, string> = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
    };

    if (!ext || !mimeTypes[ext]) {
      throw new Error('Chỉ hỗ trợ ảnh JPG, JPEG, PNG hoặc WEBP');
    }

    // Tạo tên file duy nhất
    const fileName =
      `${cleanFolder}/${Date.now()}-${Math.random()
        .toString(36).slice(2, 8)}.${ext}`;

    // Đọc ảnh từ thiết bị
    const response = await fetch(uri);

    if (!response.ok) {
      throw new Error('Không đọc được file ảnh từ thiết bị');
    }

    const arrayBuffer = await response.arrayBuffer();

    // Upload lên Supabase Storage
    const { error } = await supabase.storage
      .from('images')
      .upload(fileName, arrayBuffer, {
        contentType: mimeTypes[ext],
        upsert: false,
      });

    if (error) throw error;

    console.log('Upload ảnh thành công:', fileName);

    // Lưu đường dẫn file vào database
    return fileName;
  } catch (err) {
    console.error('Lỗi upload ảnh:', err);
    return null;
  }
}

// 5. Tạo Signed URL khi cần hiển thị ảnh Private
export async function getImageSignedUrl(
  filePath: string,
  expiresIn = 3600
): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage
      .from('images')
      .createSignedUrl(filePath, expiresIn);

    if (error) throw error;

    return data.signedUrl;
  } catch (err) {
    console.error('Lỗi tạo Signed URL:', err);
    return null;
  }
}

// 6. Chuyển đổi đường dẫn lưu trữ (hoặc URL Storage cũ) sang Signed URL hợp lệ
export async function resolveRoomImageUrl(
  imageUrl?: string | null
): Promise<string | null> {
  if (!imageUrl) return null;
  const trimmed = imageUrl.trim();
  if (!trimmed) return null;

  if (/^https?:\/\//i.test(trimmed)) {
    const marker = '/storage/v1/object/';
    const idx = trimmed.indexOf(marker);
    if (idx === -1) return trimmed;

    const afterMarker = trimmed.slice(idx + marker.length);
    const cleanPath = afterMarker.split('?')[0];
    const parts = cleanPath.split('/');

    if (parts.length >= 2 && parts[0] === 'images') {
      const storagePath = decodeURIComponent(parts.slice(1).join('/'));
      return await getImageSignedUrl(storagePath);
    }
    if (parts.length >= 3 && parts[1] === 'images') {
      const storagePath = decodeURIComponent(parts.slice(2).join('/'));
      return await getImageSignedUrl(storagePath);
    }
    return trimmed;
  }

  return await getImageSignedUrl(trimmed);
}