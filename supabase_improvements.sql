-- =====================================================================
-- SmartTro: Bổ sung RPC Trả phòng (Checkout)
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor
-- =====================================================================

CREATE OR REPLACE FUNCTION public.checkout_room(p_room_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.rooms%ROWTYPE;
  v_tenant_ids uuid[];
  v_tid uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn chưa đăng nhập.';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy phòng trọ.';
  END IF;

  IF v_room.landlord_id <> v_uid THEN
    RAISE EXCEPTION 'Bạn không có quyền thao tác phòng này.';
  END IF;

  IF v_room.status <> 'occupied' THEN
    RAISE EXCEPTION 'Phòng hiện không ở trạng thái đang thuê.';
  END IF;

  SELECT array_agg(id) INTO v_tenant_ids
  FROM public.users
  WHERE room_id = p_room_id
    AND role = 'tenant';

  UPDATE public.users
  SET room_id = NULL
  WHERE room_id = p_room_id;

  UPDATE public.rooms
  SET status = 'empty',
      contract_end = NULL
  WHERE id = p_room_id;

  IF v_tenant_ids IS NOT NULL THEN
    FOREACH v_tid IN ARRAY v_tenant_ids LOOP
      INSERT INTO public.notifications (user_id, title, content, is_read)
      VALUES (
        v_tid,
        'Đã hoàn tất trả phòng',
        format('Chủ trọ đã xác nhận kết thúc hợp đồng thuê %s. Cảm ơn bạn đã đồng hành cùng SmartTro.', v_room.room_name),
        false
      );
    END LOOP;
  END IF;

  RETURN jsonb_build_object(
    'room_id', v_room.id,
    'room_name', v_room.room_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.checkout_room(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_room(uuid) TO authenticated;
