-- Test invitations: a browser may move to a new invitation (Quentin, 4 Dec 2026).
--
-- Cause: redeem_external_test_invitation refused every correct password when the
-- browser's anonymous user still held an unexpired grant for ANOTHER invitation,
-- even after that invitation was revoked. Each new link Benoît generated for the
-- same browser was answered « Mot de passe incorrect ou invitation indisponible ».
-- A correct password for a valid invitation now replaces the browser's previous
-- grant (the existing ON CONFLICT upsert). Single-use binding, validity period,
-- revocation and code check are unchanged.
--
-- Also ports 20261108110000 (never applied by Lovable): the encrypted copy of the
-- code lets the console show a password again instead of regenerating it.
ALTER TABLE public.external_test_invitations
  ADD COLUMN IF NOT EXISTS code_ciphertext text;

COMMENT ON COLUMN public.external_test_invitations.code_ciphertext IS
  'v1:<iv>:<ciphertext> AES-GCM copy of the invitation code, readable only by the manage-test-invitations Edge Function (service role).';

CREATE OR REPLACE FUNCTION public.redeem_external_test_invitation(p_invitation_id uuid, p_code_hash text, p_anonymous_user_id uuid)
 RETURNS TABLE(invitation_id uuid, environment_id text, tester_label text, creator_display_name text, access_expires_at timestamp with time zone)
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private'
AS $function$
DECLARE
  v_invitation public.external_test_invitations%ROWTYPE;
  v_creator_display_name text;
BEGIN
  IF p_code_hash !~ '^[a-f0-9]{64}$' THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_anonymous_user_id AND COALESCE(is_anonymous, false)) THEN RETURN; END IF;

  SELECT * INTO v_invitation FROM public.external_test_invitations WHERE id = p_invitation_id FOR UPDATE;

  IF NOT FOUND
     OR v_invitation.revoked_at IS NOT NULL
     OR v_invitation.valid_from > clock_timestamp()
     OR v_invitation.expires_at <= clock_timestamp()
     OR v_invitation.code_hash <> p_code_hash
     OR (NOT v_invitation.multi_use
         AND v_invitation.redeemed_by_user_id IS NOT NULL
         AND v_invitation.redeemed_by_user_id <> p_anonymous_user_id) THEN
    RETURN;
  END IF;

  IF v_invitation.redeemed_at IS NULL THEN
    UPDATE public.external_test_invitations
    SET redeemed_at = clock_timestamp(),
        redeemed_by_user_id = CASE WHEN v_invitation.multi_use THEN NULL ELSE p_anonymous_user_id END
    WHERE id = v_invitation.id RETURNING * INTO v_invitation;
  END IF;

  -- One grant per browser: a new valid invitation replaces the previous one.
  INSERT INTO public.external_test_access_grants (anonymous_user_id, invitation_id, created_at, expires_at)
  VALUES (p_anonymous_user_id, v_invitation.id, clock_timestamp(), v_invitation.expires_at)
  ON CONFLICT (anonymous_user_id) DO UPDATE SET
    invitation_id = EXCLUDED.invitation_id, created_at = EXCLUDED.created_at, expires_at = EXCLUDED.expires_at;

  SELECT display_name INTO v_creator_display_name FROM public.admin_users WHERE user_id = v_invitation.created_by_user_id;

  RETURN QUERY SELECT v_invitation.id, v_invitation.environment_id, v_invitation.tester_label, v_creator_display_name, v_invitation.expires_at;
END;
$function$;
REVOKE ALL ON FUNCTION public.redeem_external_test_invitation(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_external_test_invitation(uuid, text, uuid) TO service_role;
