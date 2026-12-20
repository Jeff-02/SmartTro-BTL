import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { getImageSignedUrl, supabase, uploadImage } from "../../lib/supabase";
import { TenantInvoice, TenantRoom } from "./TenantHomeScreen";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatMonthYear(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  const vnDate = new Date(d.getTime() + VN_OFFSET_MS);
  const month = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  return `${month}/${vnDate.getUTCFullYear()}`;
}

function toAsciiUpper(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-zA-Z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function extractStoragePath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
    return trimmed.replace(/^\/+/, "");
  }
  const publicMarker = "/storage/v1/object/public/images/";
  const signMarker = "/storage/v1/object/sign/images/";
  const publicIdx = trimmed.indexOf(publicMarker);
  if (publicIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(publicIdx + publicMarker.length).split("?")[0],
    );
  }
  const signIdx = trimmed.indexOf(signMarker);
  if (signIdx >= 0) {
    return decodeURIComponent(
      trimmed.slice(signIdx + signMarker.length).split("?")[0],
    );
  }
  return null;
}

export default function InvoiceDetailScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { invoice, room }: { invoice: TenantInvoice; room: TenantRoom } =
    route.params;

  const [bank, setBank] = useState<{
    code: string;
    account: string;
    owner: string;
  }>({
    code: "MB",
    account: "",
    owner: "",
  });
  const [meterUrl, setMeterUrl] = useState<string | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [loadingExtra, setLoadingExtra] = useState(true);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadExtra = async () => {
      try {
        const [{ data: landlord }, signedMeter, signedProof] =
          await Promise.all([
            supabase
              .from("users")
              .select("*")
              .eq("id", room.landlord_id)
              .maybeSingle(),
            invoice.meter_img
              ? getImageSignedUrl(invoice.meter_img)
              : Promise.resolve(null),
            invoice.proof_img
              ? getImageSignedUrl(invoice.proof_img)
              : Promise.resolve(null),
          ]);

        if (!isMounted) return;
        if (landlord) {
          const row = landlord as Record<string, any>;
          const resolvedCode = String(
            row.bank_code ?? row.bank_name ?? row.bank_id ?? ""
          ).trim();
          const resolvedAccount = String(
            row.bank_account ??
              row.account_number ??
              row.bank_account_number ??
              ""
          ).trim();
          setBank({
            code: resolvedCode || "MB",
            account: resolvedAccount,
            owner: String(row.full_name ?? ""),
          });
        }
        setMeterUrl(signedMeter);
        setProofUrl(signedProof);
      } finally {
        if (isMounted) setLoadingExtra(false);
      }
    };

    loadExtra();
    return () => {
      isMounted = false;
    };
  }, [invoice.meter_img, invoice.proof_img, room.landlord_id]);

  const elecUsed = Math.max(0, invoice.elec_new - invoice.elec_old);
  const waterUsed = Math.max(0, invoice.water_new - invoice.water_old);
  const elecCost = elecUsed * Number(room.elec_price || 0);
  const waterCost = waterUsed * Number(room.water_price || 0);
  const monthLabel = formatMonthYear(invoice.created_at);

  const cleanRoom = toAsciiUpper(room.room_name);
  const transferInfo = `${cleanRoom} THANH TOAN T${monthLabel.replace("/", "")}`;
  const roundedAmount = Math.max(0, Math.round(Number(invoice.total_amount || 0)));
  const vietQrUrl = bank.account
    ? `https://img.vietqr.io/image/${encodeURIComponent(bank.code)}-${encodeURIComponent(bank.account)}-compact2.png?amount=${roundedAmount}&addInfo=${encodeURIComponent(
        transferInfo,
      )}`
    : null;

  const handleUploadProof = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Thiếu quyền",
          "Vui lòng cấp quyền truy cập thư viện ảnh để gửi biên lai.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.6,
      });

      if (result.canceled || !result.assets || result.assets.length === 0)
        return;

      setUploading(true);

      const { data: currentInvoice } = await supabase
        .from("invoices")
        .select("status, proof_img")
        .eq("id", invoice.id)
        .maybeSingle();

      if (currentInvoice?.status === "paid") {
        Alert.alert(
          "Đã thanh toán",
          "Hóa đơn này đã được chủ trọ xác nhận thanh toán trước đó.",
        );
        navigation.goBack();
        return;
      }

      const previousProofPath = extractStoragePath(
        currentInvoice?.proof_img ?? invoice.proof_img,
      );

      const filePath = await uploadImage(result.assets[0].uri, "proofs");
      if (!filePath) {
        Alert.alert(
          "Lỗi tải ảnh",
          "Không thể tải ảnh biên lai lên hệ thống. Vui lòng thử lại.",
        );
        return;
      }

      const newProofPath = extractStoragePath(filePath);

      const { data: updatedInvoice, error: updateErr } = await supabase
        .from("invoices")
        .update({ proof_img: filePath, status: "pending" })
        .eq("id", invoice.id)
        .neq("status", "paid")
        .select("id")
        .maybeSingle();

      if (updateErr || !updatedInvoice) {
        if (newProofPath) {
          try {
            await supabase.storage.from("images").remove([newProofPath]);
          } catch {
            // Bỏ qua nếu dọn file mới thất bại
          }
        }
        if (updateErr) throw updateErr;

        Alert.alert(
          "Đã thanh toán",
          "Hóa đơn này đã được chủ trọ xác nhận thanh toán trước đó.",
        );
        navigation.goBack();
        return;
      }

      if (previousProofPath && previousProofPath !== newProofPath) {
        try {
          await supabase.storage.from("images").remove([previousProofPath]);
        } catch {
          // Không chặn luồng chính nếu xóa file cũ trên Storage lỗi tạm thời
        }
      }

      if (room.landlord_id) {
        try {
          await supabase.from("notifications").insert({
            user_id: room.landlord_id,
            title: "Biên lai thanh toán mới",
            content: `${room.room_name} đã gửi biên lai thanh toán hóa đơn tháng ${monthLabel} (${Number(
              invoice.total_amount,
            ).toLocaleString("vi-VN")}đ). Vui lòng kiểm tra và xác nhận.`,
            is_read: false,
          });
        } catch {
          // Không chặn luồng gửi biên lai nếu thông báo lỗi tạm thời
        }
      }

      Alert.alert(
        "Đã gửi biên lai",
        "Hóa đơn đã chuyển sang trạng thái Chờ duyệt. Chủ trọ sẽ xác nhận sớm nhất!",
      );
      navigation.goBack();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Có lỗi xảy ra khi gửi biên lai";
      Alert.alert("Lỗi", message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{
        paddingBottom: 24 + Math.max(insets.bottom, 16),
      }}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Chi tiết hóa đơn tháng {monthLabel} — {room.room_name}
        </Text>

        <View style={styles.detailBox}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Tiền phòng:</Text>
            <Text style={styles.detailValue}>
              {Number(room.price).toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              Điện ({invoice.elec_old} → {invoice.elec_new} = {elecUsed} kWh):
            </Text>
            <Text style={styles.detailValue}>
              {elecCost.toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              Nước ({invoice.water_old} → {invoice.water_new} = {waterUsed} m³):
            </Text>
            <Text style={styles.detailValue}>
              {waterCost.toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Mạng Internet:</Text>
            <Text style={styles.detailValue}>
              {Number(room.internet_price).toLocaleString("vi-VN")}đ
            </Text>
          </View>

          <View style={[styles.detailRow, styles.totalRow]}>
            <Text style={styles.totalLabel}>TỔNG CỘNG:</Text>
            <Text style={styles.totalValue}>
              {Number(invoice.total_amount).toLocaleString("vi-VN")}đ
            </Text>
          </View>
        </View>

        {loadingExtra ? (
          <ActivityIndicator
            size="small"
            color="#1E3A8A"
            style={{ marginTop: 8 }}
          />
        ) : meterUrl ? (
          <TouchableOpacity
            style={styles.meterPreviewWrap}
            onPress={() => setZoomImg(meterUrl)}
          >
            <View style={styles.meterHeader}>
              <Ionicons name="speedometer-outline" size={16} color="#1E3A8A" />
              <Text style={styles.meterTitle}>
                Ảnh công tơ đối chiếu (chạm để phóng to)
              </Text>
            </View>
            <Image source={{ uri: meterUrl }} style={styles.previewImg} />
          </TouchableOpacity>
        ) : (
          <Text style={styles.noImgText}>
            Chủ trọ không đính kèm ảnh công tơ cho hóa đơn này.
          </Text>
        )}
      </View>

      {invoice.status !== "paid" ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Thanh toán nhanh qua VietQR</Text>

          {loadingExtra ? (
            <ActivityIndicator
              size="small"
              color="#1E3A8A"
              style={{ marginVertical: 24 }}
            />
          ) : vietQrUrl ? (
            <>
              <Text style={styles.qrHint}>
                Mở app ngân hàng quét mã bên dưới — tự động điền đúng STK, số
                tiền và nội dung.
              </Text>
              <Image
                source={{ uri: vietQrUrl }}
                style={styles.qrImage}
                resizeMode="contain"
              />
              <View style={styles.bankInfoBox}>
                <Text style={styles.bankInfoText}>
                  Ngân hàng: <Text style={styles.bold}>{bank.code}</Text> • STK:{" "}
                  <Text style={styles.bold}>{bank.account}</Text>
                </Text>
                {bank.owner ? (
                  <Text style={styles.bankInfoText}>
                    Chủ TK: <Text style={styles.bold}>{bank.owner}</Text>
                  </Text>
                ) : null}
                <Text style={styles.bankInfoText}>
                  Nội dung: <Text style={styles.bold}>{transferInfo}</Text>
                </Text>
              </View>
            </>
          ) : (
            <View style={styles.warnBox}>
              <Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
              <Text style={styles.warnText}>
                Chủ trọ chưa cấu hình tài khoản ngân hàng nhận VietQR.
              </Text>
            </View>
          )}

          {proofUrl && (
            <TouchableOpacity
              style={styles.proofBox}
              onPress={() => setZoomImg(proofUrl)}
            >
              <Text style={styles.proofLabel}>
                Ảnh biên lai bạn đã gửi (chạm để phóng to):
              </Text>
              <Image source={{ uri: proofUrl }} style={styles.previewImg} />
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.uploadBtn, uploading && styles.disabledBtn]}
            onPress={handleUploadProof}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons
                  name="cloud-upload-outline"
                  size={20}
                  color="#FFFFFF"
                />
                <Text style={styles.uploadBtnText}>
                  {invoice.status === "pending"
                    ? "Tải lại ảnh biên lai chuyển khoản"
                    : "Tải ảnh biên lai chuyển khoản"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.card, styles.paidCard]}>
          <Ionicons name="checkmark-circle" size={26} color="#16A34A" />
          <Text style={styles.paidText}>
            Hóa đơn này đã được chủ trọ xác nhận thanh toán.
          </Text>
          {proofUrl && (
            <TouchableOpacity
              style={styles.viewProofBtn}
              onPress={() => setZoomImg(proofUrl)}
            >
              <Text style={styles.viewProofText}>Xem lại ảnh biên lai</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      <Modal visible={!!zoomImg} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalBg}
          activeOpacity={1}
          onPress={() => setZoomImg(null)}
        >
          {zoomImg && (
            <Image
              source={{ uri: zoomImg }}
              style={styles.zoomImage}
              resizeMode="contain"
            />
          )}
          <Text style={styles.closeHint}>Chạm bất kỳ đâu để đóng</Text>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F1F5F9", padding: 14 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 12,
  },
  detailBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  detailLabel: { fontSize: 13, color: "#475569", flex: 1, paddingRight: 8 },
  detailValue: { fontSize: 13, fontWeight: "600", color: "#0F172A" },
  totalRow: {
    borderTopWidth: 1,
    borderTopColor: "#CBD5E1",
    paddingTop: 10,
    marginTop: 4,
    marginBottom: 0,
  },
  totalLabel: { fontSize: 14, fontWeight: "800", color: "#1E3A8A" },
  totalValue: { fontSize: 18, fontWeight: "800", color: "#1E3A8A" },
  meterPreviewWrap: { marginTop: 4 },
  meterHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  meterTitle: { fontSize: 13, fontWeight: "700", color: "#1E3A8A" },
  previewImg: {
    width: "100%",
    height: 180,
    borderRadius: 10,
    resizeMode: "cover",
  },
  noImgText: { fontSize: 12, color: "#64748B", fontStyle: "italic" },
  qrHint: { fontSize: 12, color: "#64748B", marginBottom: 10, lineHeight: 18 },
  qrImage: { width: "100%", height: 290, marginBottom: 10 },
  bankInfoBox: {
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    marginBottom: 12,
    gap: 3,
  },
  bankInfoText: { fontSize: 12, color: "#1E3A8A" },
  bold: { fontWeight: "800" },
  warnBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF2F2",
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  warnText: { color: "#DC2626", fontSize: 13, flex: 1, fontWeight: "600" },
  proofBox: { marginBottom: 12 },
  proofLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#D97706",
    marginBottom: 6,
  },
  uploadBtn: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#059669",
    height: 48,
    borderRadius: 12,
  },
  uploadBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  disabledBtn: { opacity: 0.6 },
  paidCard: {
    backgroundColor: "#DCFCE7",
    borderColor: "#86EFAC",
    alignItems: "center",
    gap: 8,
  },
  paidText: {
    color: "#15803D",
    fontWeight: "700",
    fontSize: 14,
    textAlign: "center",
  },
  viewProofBtn: {
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
  },
  viewProofText: { color: "#15803D", fontWeight: "700", fontSize: 13 },
  modalBg: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  zoomImage: { width: "100%", height: "78%" },
  closeHint: {
    color: "#E2E8F0",
    marginTop: 14,
    fontWeight: "600",
    fontSize: 13,
  },
});