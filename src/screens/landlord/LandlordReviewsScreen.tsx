import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { resolveRoomImageUrl, supabase } from '../../lib/supabase';

interface ReviewItem {
  id: string;
  room_id: string;
  tenant_id: string;
  rating: number;
  comment: string | null;
  landlord_reply: string | null;
  replied_at: string | null;
  created_at: string;
  room_name: string;
  room_image: string | null;
  tenant_name: string;
}

type ReviewFilter = 'all' | 'unreplied' | '5' | '4' | 'low';

function formatDateVN(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')}/${String(
    d.getMonth() + 1
  ).padStart(2, '0')}/${d.getFullYear()}`;
}

function getSupabaseErrorMessage(err: unknown, fallback: string): string {
  const errObj = err as { message?: string; code?: string; details?: string };
  const msg =
    errObj?.message || (err instanceof Error ? err.message : null) || fallback;
  const extra = [errObj?.code, errObj?.details].filter(Boolean).join(' - ');
  return extra ? `${msg} (${extra})` : msg;
}

export default function LandlordReviewsScreen() {
  const insets = useSafeAreaInsets();

  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const [replyTarget, setReplyTarget] = useState<ReviewItem | null>(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const fetchReviews = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: myRooms, error: roomErr } = await supabase
        .from('rooms')
        .select('id, room_name, image_url')
        .eq('landlord_id', user.id);

      if (roomErr) throw roomErr;
      if (!myRooms || myRooms.length === 0) {
        setReviews([]);
        return;
      }

      const uniqueRawPaths = Array.from(
        new Set(
          myRooms
            .map((r: any) => r.image_url)
            .filter(
              (url: unknown): url is string =>
                typeof url === 'string' && url.trim().length > 0
            )
        )
      );

      const resolvedPairs = await Promise.all(
        uniqueRawPaths.map(
          async (rawPath) =>
            [rawPath, await resolveRoomImageUrl(rawPath)] as const
        )
      );
      const signedUrlMap = Object.fromEntries(resolvedPairs);

      const roomMap: Record<string, { name: string; image: string | null }> =
        {};
      const roomIds: string[] = [];
      myRooms.forEach((r: any) => {
        roomIds.push(r.id);
        roomMap[r.id] = {
          name: r.room_name || 'Phòng trọ',
          image: r.image_url ? signedUrlMap[r.image_url] ?? null : null,
        };
      });

      const { data: reviewRows, error: revErr } = await supabase
        .from('reviews')
        .select('*')
        .in('room_id', roomIds)
        .order('created_at', { ascending: false });

      if (revErr) throw revErr;

      const tenantIds = Array.from(
        new Set(
          (reviewRows || []).map((r: any) => r.tenant_id).filter(Boolean)
        )
      );

      const tenantMap: Record<string, string> = {};
      if (tenantIds.length > 0) {
        const { data: usersData } = await supabase
          .from('users')
          .select('id, full_name')
          .in('id', tenantIds);

        (usersData || []).forEach((u: any) => {
          tenantMap[u.id] = u.full_name || 'Khách thuê';
        });
      }

      const merged: ReviewItem[] = (reviewRows || []).map((row: any) => ({
        id: row.id,
        room_id: row.room_id,
        tenant_id: row.tenant_id,
        rating: Number(row.rating || 5),
        comment: row.comment || null,
        landlord_reply: row.landlord_reply || null,
        replied_at: row.replied_at || null,
        created_at: row.created_at,
        room_name: roomMap[row.room_id]?.name || 'Phòng trọ',
        room_image: roomMap[row.room_id]?.image || null,
        tenant_name: tenantMap[row.tenant_id] || 'Sinh viên thuê trọ',
      }));

      setBrokenImages({});
      setReviews(merged);
    } catch (err: unknown) {
      Alert.alert(
        'Lỗi tải dữ liệu',
        getSupabaseErrorMessage(err, 'Không thể tải danh sách đánh giá')
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchReviews();
    }, [fetchReviews])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchReviews();
  };

  const stats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return { avg: '0.0', total: 0, unreplied: 0, counts: [0, 0, 0, 0, 0] };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const unreplied = reviews.filter((r) => !r.landlord_reply).length;
    const counts = [5, 4, 3, 2, 1].map(
      (star) => reviews.filter((r) => r.rating === star).length
    );
    return {
      avg: (sum / total).toFixed(1),
      total,
      unreplied,
      counts,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (filter === 'unreplied') return !r.landlord_reply;
      if (filter === '5') return r.rating === 5;
      if (filter === '4') return r.rating === 4;
      if (filter === 'low') return r.rating <= 3;
      return true;
    });
  }, [reviews, filter]);

  const openReplyModal = (item: ReviewItem) => {
    setReplyTarget(item);
    setReplyText(item.landlord_reply || '');
  };

  const handleSaveReply = async () => {
    if (!replyTarget) return;
    if (!replyText.trim()) {
      Alert.alert('Thiếu nội dung', 'Vui lòng nhập nội dung phản hồi.');
      return;
    }

    setSubmittingReply(true);
    try {
      const { error } = await supabase
        .from('reviews')
        .update({
          landlord_reply: replyText.trim(),
          replied_at: new Date().toISOString(),
        })
        .eq('id', replyTarget.id);

      if (error) throw error;

      setReplyTarget(null);
      setReplyText('');
      await fetchReviews();
    } catch (err: unknown) {
      Alert.alert(
        'Lỗi',
        getSupabaseErrorMessage(err, 'Không thể gửi phản hồi')
      );
    } finally {
      setSubmittingReply(false);
    }
  };

  const renderStars = (rating: number, size = 14) => (
    <View style={styles.starRow}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Ionicons
          key={s}
          name={s <= rating ? 'star' : 'star-outline'}
          size={size}
          color={s <= rating ? '#F59E0B' : '#CBD5E1'}
        />
      ))}
    </View>
  );

  const filterOptions: { key: ReviewFilter; label: string }[] = [
    { key: 'all', label: `Tất cả (${stats.total})` },
    { key: 'unreplied', label: `Chưa trả lời (${stats.unreplied})` },
    { key: '5', label: '5 ★' },
    { key: '4', label: '4 ★' },
    { key: 'low', label: '≤ 3 ★' },
  ];

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1E3A8A" />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <FlatList
        data={filteredReviews}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          padding: 14,
          paddingBottom: 28 + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#1E3A8A']}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.summaryCard}>
              <View style={styles.scoreBox}>
                <Text style={styles.scoreBig}>{stats.avg}</Text>
                {renderStars(Math.round(Number(stats.avg)), 16)}
                <Text style={styles.scoreSub}>{stats.total} đánh giá</Text>
              </View>

              <View style={styles.barsBox}>
                {[5, 4, 3, 2, 1].map((star, idx) => {
                  const count = stats.counts[idx];
                  const pct =
                    stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
                  return (
                    <View key={star} style={styles.distRow}>
                      <Text style={styles.distLabel}>{star}★</Text>
                      <View style={styles.distTrack}>
                        <View
                          style={[styles.distFill, { width: `${pct}%` }]}
                        />
                      </View>
                      <Text style={styles.distCount}>{count}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={styles.filterRow}>
              {filterOptions.map((opt) => {
                const active = filter === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                    onPress={() => setFilter(opt.key)}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="star-outline" size={42} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Chưa có đánh giá nào</Text>
            <Text style={styles.emptyDesc}>
              Đánh giá từ sinh viên sau khi xem hoặc thuê phòng sẽ hiển thị tại
              đây.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const showRoomImage = Boolean(item.room_image) && !brokenImages[item.id];
          return (
            <View style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <View style={styles.tenantAvatar}>
                  <Ionicons name="person" size={18} color="#1E3A8A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tenantName}>{item.tenant_name}</Text>
                  <View style={styles.metaSubRow}>
                    {renderStars(item.rating, 13)}
                    <Text style={styles.dateText}>
                      • {formatDateVN(item.created_at)}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={styles.roomBadgeRow}>
                {showRoomImage ? (
                  <Image
                    source={{ uri: item.room_image! }}
                    style={styles.roomMiniThumb}
                    onError={() =>
                      setBrokenImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                  />
                ) : (
                  <View style={styles.roomMiniPlaceholder}>
                    <Ionicons name="home-outline" size={14} color="#1E3A8A" />
                  </View>
                )}
                <Text style={styles.roomBadgeName} numberOfLines={1}>
                  {item.room_name}
                </Text>
              </View>

              {item.comment && (
                <Text style={styles.commentText}>{item.comment}</Text>
              )}

              {item.landlord_reply ? (
                <View style={styles.replyBox}>
                  <View style={styles.replyBoxHeader}>
                    <Text style={styles.replyLabel}>Phản hồi của bạn</Text>
                    <TouchableOpacity onPress={() => openReplyModal(item)}>
                      <Text style={styles.editReplyLink}>Sửa</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.replyBody}>{item.landlord_reply}</Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={styles.replyBtn}
                  onPress={() => openReplyModal(item)}
                >
                  <Ionicons
                    name="chatbubble-ellipses-outline"
                    size={15}
                    color="#1E3A8A"
                  />
                  <Text style={styles.replyBtnText}>Phản hồi đánh giá</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />

      <Modal visible={Boolean(replyTarget)} animationType="slide" transparent>
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={[
              styles.modalCard,
              { paddingBottom: 16 + Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Phản hồi khách thuê</Text>
              <TouchableOpacity onPress={() => setReplyTarget(null)}>
                <Ionicons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            {replyTarget && (
              <Text style={styles.modalSub} numberOfLines={2}>
                Trả lời đánh giá của {replyTarget.tenant_name} về{' '}
                {replyTarget.room_name}
              </Text>
            )}

            <TextInput
              style={styles.replyInput}
              value={replyText}
              onChangeText={setReplyText}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              placeholder="Nhập lời cảm ơn hoặc phản hồi của chủ trọ..."
              placeholderTextColor="#94A3B8"
            />

            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setReplyTarget(null)}
              >
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, submittingReply && { opacity: 0.6 }]}
                onPress={handleSaveReply}
                disabled={submittingReply}
              >
                <Text style={styles.saveBtnText}>
                  {submittingReply ? 'Đang gửi...' : 'Gửi phản hồi'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F1F5F9' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 16,
    alignItems: 'center',
  },
  scoreBox: {
    alignItems: 'center',
    paddingRight: 14,
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  scoreBig: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 4,
  },
  scoreSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 5,
    fontWeight: '600',
  },
  starRow: {
    flexDirection: 'row',
    gap: 2,
  },
  barsBox: {
    flex: 1,
    gap: 5,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distLabel: {
    width: 24,
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  distTrack: {
    flex: 1,
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 4,
  },
  distCount: {
    width: 20,
    textAlign: 'right',
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  emptyBox: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 10,
  },
  emptyDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 19,
  },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  tenantAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tenantName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  metaSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  dateText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  roomBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  roomMiniThumb: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  roomMiniPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  roomBadgeName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  commentText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
    marginBottom: 10,
  },
  replyBox: {
    backgroundColor: '#EFF6FF',
    borderLeftWidth: 3,
    borderLeftColor: '#1E3A8A',
    borderRadius: 8,
    padding: 10,
  },
  replyBoxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  replyLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  editReplyLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  replyBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  replyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
  },
  replyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E3A8A',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginBottom: 12,
  },
  replyInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    height: 100,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 14,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '700',
    color: '#475569',
  },
  saveBtn: {
    flex: 2,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#1E3A8A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtnText: {
    fontWeight: '700',
    color: '#FFFFFF',
    fontSize: 15,
  },
});