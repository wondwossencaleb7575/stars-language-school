-- LOCAL STACK ONLY: give Supabase's service roles the generated local password
-- (the same step as Supabase's self-hosting setup).
\set pgpass `echo "$POSTGRES_PASSWORD"`
alter user authenticator          with password :'pgpass';
alter user supabase_auth_admin    with password :'pgpass';
alter user supabase_storage_admin with password :'pgpass';
