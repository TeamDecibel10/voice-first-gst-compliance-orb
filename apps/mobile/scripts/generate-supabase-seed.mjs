// Generates supabase/seed.sql from apps/mobile/src/data/db.json.
// Run: pnpm seed:sql
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = resolve(__dirname, '../src/data/db.json');
const OUT_PATH = resolve(__dirname, '../../../supabase/seed.sql');

const EMAIL = 'decibelelectronics@gmail.com';
const PASSWORD = 'Deciebl@Electronics10';

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'));
db.business.email = EMAIL;

// Safety check against dollar-quote delimiter collision
const json = JSON.stringify(db);
if (json.includes('$DECIBEL_JSON$')) {
  throw new Error('Unexpected delimiter collision in db.json');
}

const sql = `-- =============================================================================
-- Decibel Electronics — Pre-seeded Supabase Auth User + Workspace Data
-- =============================================================================
-- Run supabase/schema.sql FIRST, then run this script in Supabase -> SQL Editor.
-- Safe to re-run (idempotent): updates password & workspace data if user exists.
--
-- Login credentials created by this script:
--   Email:    ${EMAIL}
--   Password: ${PASSWORD}
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_email constant text := '${EMAIL}';
  v_password constant text := '${PASSWORD}';
  v_user_id uuid;
  v_data jsonb := $DECIBEL_JSON$${json}$DECIBEL_JSON$::jsonb;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower(v_email)
  limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      extensions.crypt(v_password, extensions.gen_salt('bf')),
      now(),
      '',
      '',
      '',
      '',
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"name":"Srikanth Vanapalli","business":"Decibel Electronics"}'::jsonb,
      now(),
      now()
    );

    insert into auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      v_user_id::text,
      jsonb_build_object(
        'sub', v_user_id::text,
        'email', v_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    );
  else
    update auth.users
    set encrypted_password = extensions.crypt(v_password, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        confirmation_token = coalesce(confirmation_token, ''),
        recovery_token = coalesce(recovery_token, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        email_change = coalesce(email_change, ''),
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"name":"Srikanth Vanapalli","business":"Decibel Electronics"}'::jsonb,
        updated_at = now()
    where id = v_user_id;

    if not exists (
      select 1 from auth.identities where user_id = v_user_id and provider = 'email'
    ) then
      insert into auth.identities (
        id,
        user_id,
        provider_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      ) values (
        gen_random_uuid(),
        v_user_id,
        v_user_id::text,
        jsonb_build_object(
          'sub', v_user_id::text,
          'email', v_email,
          'email_verified', true,
          'phone_verified', false
        ),
        'email',
        now(),
        now(),
        now()
      );
    end if;
  end if;

  insert into public.workspaces (user_id, data, updated_at)
  values (v_user_id, v_data, now())
  on conflict (user_id) do update
    set data = excluded.data,
        updated_at = now();

  raise notice 'Seeded Decibel Electronics for % (user_id=%)', v_email, v_user_id;
end
$$;
`;

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, sql, 'utf8');
console.log(`Generated ${OUT_PATH} (${(Buffer.byteLength(sql) / 1024).toFixed(1)} KB) for ${EMAIL}`);
