-- 010_quick_gate_register.sql
-- Smart App-Locked Quick Gate Register (Short Outing In/Out Logs)

ALTER TABLE public.pgs
  ADD COLUMN IF NOT EXISTS quick_gate_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS quick_gate_curfew_time TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS quick_gate_mode TEXT NOT NULL DEFAULT 'hybrid',
  ADD COLUMN IF NOT EXISTS quick_gate_lat DOUBLE PRECISION DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS quick_gate_lng DOUBLE PRECISION DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS quick_gate_radius_m INTEGER NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS quick_gate_require_photo BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.quick_gate_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pg_id UUID NOT NULL REFERENCES public.pgs(id) ON DELETE CASCADE,
  building_id UUID REFERENCES public.buildings(id) ON DELETE SET NULL,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  reason_category TEXT NOT NULL DEFAULT 'market',
  reason_note TEXT,
  expected_duration_mins INTEGER DEFAULT 60,
  expected_return_at TIMESTAMPTZ,
  out_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  out_method TEXT NOT NULL CHECK (out_method IN ('kiosk_qr', 'poster_qr', 'warden_id_scan', 'manual_owner')),
  out_marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  out_marked_by_role TEXT,
  out_photo_url TEXT,
  out_lat DOUBLE PRECISION,
  out_lng DOUBLE PRECISION,
  out_distance_m INTEGER,
  in_at TIMESTAMPTZ,
  in_method TEXT CHECK (in_method IN ('kiosk_qr', 'poster_qr', 'warden_id_scan', 'manual_owner')),
  in_marked_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  in_marked_by_role TEXT,
  in_photo_url TEXT,
  in_lat DOUBLE PRECISION,
  in_lng DOUBLE PRECISION,
  in_distance_m INTEGER,
  status TEXT NOT NULL DEFAULT 'out' CHECK (status IN ('out', 'returned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quick_gate_logs_pg_status ON public.quick_gate_logs(pg_id, status);
CREATE INDEX IF NOT EXISTS idx_quick_gate_logs_tenant_out ON public.quick_gate_logs(tenant_id, out_at DESC);

ALTER TABLE public.quick_gate_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS quick_gate_super_admin_all ON public.quick_gate_logs;
CREATE POLICY quick_gate_super_admin_all ON public.quick_gate_logs
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS quick_gate_owner_all ON public.quick_gate_logs;
CREATE POLICY quick_gate_owner_all ON public.quick_gate_logs
  FOR ALL TO authenticated
  USING (pg_id IN (SELECT public.get_owner_pg_ids()))
  WITH CHECK (pg_id IN (SELECT public.get_owner_pg_ids()));

DROP POLICY IF EXISTS quick_gate_staff_all ON public.quick_gate_logs;
CREATE POLICY quick_gate_staff_all ON public.quick_gate_logs
  FOR ALL TO authenticated
  USING (
    pg_id = public.get_staff_pg_id()
    AND (building_id IS NULL OR building_id = ANY(public.get_staff_building_ids()))
  )
  WITH CHECK (
    pg_id = public.get_staff_pg_id()
    AND (building_id IS NULL OR building_id = ANY(public.get_staff_building_ids()))
  );

DROP POLICY IF EXISTS quick_gate_tenant_select ON public.quick_gate_logs;
CREATE POLICY quick_gate_tenant_select ON public.quick_gate_logs
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT t_id FROM public.get_tenant_record()));

DROP POLICY IF EXISTS quick_gate_tenant_insert ON public.quick_gate_logs;
CREATE POLICY quick_gate_tenant_insert ON public.quick_gate_logs
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT t_id FROM public.get_tenant_record()));

DROP POLICY IF EXISTS quick_gate_tenant_update ON public.quick_gate_logs;
CREATE POLICY quick_gate_tenant_update ON public.quick_gate_logs
  FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT t_id FROM public.get_tenant_record()))
  WITH CHECK (tenant_id IN (SELECT t_id FROM public.get_tenant_record()));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'quick_gate_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.quick_gate_logs;
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public)
VALUES ('gate-photos', 'gate-photos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS gate_photos_public_read ON storage.objects;
CREATE POLICY gate_photos_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'gate-photos');

DROP POLICY IF EXISTS gate_photos_auth_insert ON storage.objects;
CREATE POLICY gate_photos_auth_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'gate-photos');
