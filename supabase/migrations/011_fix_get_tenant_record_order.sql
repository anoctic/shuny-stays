-- Ensure get_tenant_record() returns active tenant rows ordered newest-first
-- so RLS and Supabase Realtime match getTenantLiveProfile().
CREATE OR REPLACE FUNCTION public.get_tenant_record()
RETURNS TABLE(t_id uuid, t_pg_id uuid, t_building_id uuid, t_bed_id uuid)
LANGUAGE sql
STABLE SECURITY DEFINER
AS $function$
  SELECT id, pg_id, building_id, bed_id
  FROM public.tenants
  WHERE user_id = auth.uid() AND is_active = true
  ORDER BY created_at DESC;
$function$;
