-- Compact diagnostic: returns a single JSON object with all relevant checks
select json_build_object(
  'extensions', (
    select coalesce(json_agg(row_to_json(t)), '[]'::json)
    from (
      select extname from pg_extension where extname in ('pgcrypto','citext','uuid-ossp') order by extname
    ) t
  ),
  'tables', json_build_object(
    'users', (
      select coalesce(json_agg(row_to_json(c)), '[]'::json)
      from (
        select column_name, data_type, column_default, is_nullable
        from information_schema.columns 
        where table_schema='auth' and table_name='users'
        order by ordinal_position
      ) c
    ),
    'identities', (
      select coalesce(json_agg(row_to_json(c)), '[]'::json)
      from (
        select column_name, data_type, column_default, is_nullable
        from information_schema.columns 
        where table_schema='auth' and table_name='identities'
        order by ordinal_position
      ) c
    )
  ),
  'rls', (
    select coalesce(json_agg(row_to_json(r)), '[]'::json)
    from (
      select c.relname as table, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as force_rls
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname='auth' and c.relname in ('users','identities')
      order by c.relname
    ) r
  ),
  'policies', (
    select coalesce(json_agg(row_to_json(p)), '[]'::json)
    from (
      select pol.polname, c.relname as table_name, pol.polcmd
      from pg_policy pol
      join pg_class c on c.oid = pol.polrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname='auth' and c.relname in ('users','identities')
      order by c.relname, pol.polname
    ) p
  ),
  'grants', (
    select coalesce(json_agg(row_to_json(g)), '[]'::json)
    from (
      select table_name, grantee, privilege_type
      from information_schema.role_table_grants
      where table_schema='auth' and table_name in ('users','identities')
        and grantee like '%supabase%'
      order by table_name, grantee, privilege_type
    ) g
  ),
  'constraints', (
    select coalesce(json_agg(row_to_json(k)), '[]'::json)
    from (
      select tc.constraint_name, tc.constraint_type
      from information_schema.table_constraints tc
      where tc.table_schema='auth' and tc.table_name='users'
      order by tc.constraint_type, tc.constraint_name
    ) k
  )
) as auth_diagnostic;