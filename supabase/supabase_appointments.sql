-- =====================================================================
-- SmartTro: Bỏ mã mời & Thêm tính năng Hẹn lịch xem phòng
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor
-- =====================================================================

-- 1. Cho phép rooms.invite_code để trống (nếu cột đang tồn tại)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'rooms'
      AND column_name = 'invite_code'
  ) THEN
    ALTER TABLE public.rooms ALTER COLUMN invite_code DROP NOT NULL;
  END IF;
END $$;

-- 2. Tạo bảng lưu lịch hẹn xem phòng
CREATE TABLE IF NOT EXISTS public.viewing_appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  landlord_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  tenant_name text NOT NULL,
  tenant_phone text NOT NULL,
  scheduled_date date NOT NULL,
  scheduled_time text NOT NULL,
  note text,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'rejected', 'cancelled', 'completed')),
  landlord_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_viewing_appointments_landlord
  ON public.viewing_appointments (landlord_id, status, scheduled_date);

CREATE INDEX IF NOT EXISTS idx_viewing_appointments_tenant
  ON public.viewing_appointments (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_viewing_appointments_room
  ON public.viewing_appointments (room_id, status);

-- 3. Bật RLS & chính sách truy cập
ALTER TABLE public.viewing_appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Tenant view own appointments" ON public.viewing_appointments;
CREATE POLICY "Tenant view own appointments"
  ON public.viewing_appointments
  FOR SELECT
  USING (auth.uid() = tenant_id);

DROP POLICY IF EXISTS "Landlord view room appointments" ON public.viewing_appointments;
CREATE POLICY "Landlord view room appointments"
  ON public.viewing_appointments
  FOR SELECT
  USING (auth.uid() = landlord_id);

DROP POLICY IF EXISTS "Tenant create appointment for empty room" ON public.viewing_appointments;
CREATE POLICY "Tenant create appointment for empty room"
  ON public.viewing_appointments
  FOR INSERT
  WITH CHECK (
    auth.uid() = tenant_id
    AND status = 'pending'
    AND EXISTS (
      SELECT 1
      FROM public.rooms r
      WHERE r.id = room_id
        AND r.landlord_id = landlord_id
        AND r.status = 'empty'
        AND r.is_active = true
    )
  );

DROP POLICY IF EXISTS "Tenant cancel own appointment" ON public.viewing_appointments;
CREATE POLICY "Tenant cancel own appointment"
  ON public.viewing_appointments
  FOR UPDATE
  USING (auth.uid() = tenant_id AND status IN ('pending', 'confirmed'))
  WITH CHECK (auth.uid() = tenant_id AND status = 'cancelled');

DROP POLICY IF EXISTS "Landlord update appointment status" ON public.viewing_appointments;
CREATE POLICY "Landlord update appointment status"
  ON public.viewing_appointments
  FOR UPDATE
  USING (auth.uid() = landlord_id)
  WITH CHECK (auth.uid() = landlord_id);

-- 4. RPC để chủ trọ chốt cho thuê & gán sinh viên vào phòng từ lịch hẹn
CREATE OR REPLACE FUNCTION public.assign_tenant_to_room(p_appointment_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_appt public.viewing_appointments%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_existing_room_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn chưa đăng nhập.';
  END IF;

  SELECT * INTO v_appt
  FROM public.viewing_appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy lịch hẹn xem phòng.';
  END IF;

  IF v_appt.landlord_id <> v_uid THEN
    RAISE EXCEPTION 'Bạn không có quyền thao tác lịch hẹn này.';
  END IF;

  IF v_appt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Chỉ có thể chốt cho thuê với lịch hẹn đang chờ hoặc đã xác nhận.';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = v_appt.room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.is_active IS NOT TRUE THEN
    RAISE EXCEPTION 'Phòng trọ không tồn tại hoặc đã ngừng hoạt động.';
  END IF;

  IF v_room.status <> 'empty' THEN
    RAISE EXCEPTION 'Phòng này đã có người thuê.';
  END IF;

  SELECT room_id INTO v_existing_room_id
  FROM public.users
  WHERE id = v_appt.tenant_id
  FOR UPDATE;

  IF v_existing_room_id IS NOT NULL THEN
    RAISE EXCEPTION 'Sinh viên này hiện đang thuê một phòng khác.';
  END IF;

  UPDATE public.users
  SET room_id = v_appt.room_id
  WHERE id = v_appt.tenant_id;

  UPDATE public.rooms
  SET status = 'occupied'
  WHERE id = v_appt.room_id;

  UPDATE public.viewing_appointments
  SET status = 'completed'
  WHERE id = p_appointment_id;

  -- Tự động từ chối các lịch hẹn khác đang chờ cho cùng phòng đã cho thuê
  UPDATE public.viewing_appointments
  SET status = 'rejected',
      landlord_note = COALESCE(landlord_note, 'Phòng đã được cho thuê.')
  WHERE room_id = v_appt.room_id
    AND id <> p_appointment_id
    AND status IN ('pending', 'confirmed');

  INSERT INTO public.notifications (user_id, title, content, is_read)
  VALUES (
    v_appt.tenant_id,
    'Đã được nhận vào phòng',
    format('Chủ trọ đã xác nhận cho bạn thuê %s. Bạn có thể xem thông tin phòng và hóa đơn tại mục Phòng tôi.', v_room.room_name),
    false
  );

  RETURN jsonb_build_object(
    'room_id', v_room.id,
    'room_name', v_room.room_name,
    'tenant_id', v_appt.tenant_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.assign_tenant_to_room(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_tenant_to_room(uuid) TO authenticated;
