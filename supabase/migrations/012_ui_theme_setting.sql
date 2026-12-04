-- Add global UI theme switcher column ('classic' | 'aeroglass') to platform_billing_settings
ALTER TABLE public.platform_billing_settings
  ADD COLUMN IF NOT EXISTS ui_theme text NOT NULL DEFAULT 'classic';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'platform_billing_settings_ui_theme_check'
  ) THEN
    ALTER TABLE public.platform_billing_settings
      ADD CONSTRAINT platform_billing_settings_ui_theme_check
      CHECK (ui_theme IN ('classic', 'aeroglass'));
  END IF;
END $$;
