-- V2: email verification at sign-up.
-- Accounts that already exist count as verified; new ones start unverified
-- when the server can send email (the app sets that per account).
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS email_verified boolean DEFAULT true NOT NULL;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS verify_code character varying(64);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS verify_code_expires_at timestamp(6) with time zone;
