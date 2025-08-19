-- Auth Schema Diagnostic SQL for "Database error saving new user"
-- Run this in Supabase SQL Editor to identify issues preventing auth.users insert

SELECT 'Checking extensions required for auth schema' AS status;

-- 1. Check required extensions
SELECT 
    extname,
    case when extname IN ('pgcrypto', 'citext') then '✓ Required' else '? Optional' end as importance
FROM pg_extension 
WHERE extname IN ('pgcrypto', 'citext', 'uuid-ossp')
ORDER BY extname;

SELECT 'Checking auth.users and auth.identities table structure' AS status;

-- 2. Check auth.users table structure and defaults
SELECT 
    column_name, 
    data_type, 
    column_default, 
    is_nullable,
    case 
        when column_name = 'id' and column_default like '%gen_random_uuid%' then '✓ Good'
        when column_name = 'id' and column_default is null then '❌ Missing UUID default'
        when column_name = 'email' and data_type = 'citext' then '✓ Good'
        when column_name = 'email' and data_type != 'citext' then '⚠ Not citext'
        else ''
    end as check_result
FROM information_schema.columns 
WHERE table_schema = 'auth' AND table_name = 'users'
ORDER BY ordinal_position;

-- 3. Check auth.identities table structure  
SELECT 
    column_name, 
    data_type, 
    column_default, 
    is_nullable
FROM information_schema.columns 
WHERE table_schema = 'auth' AND table_name = 'identities'
ORDER BY ordinal_position;

SELECT 'Checking RLS and policies on auth tables' AS status;

-- 4. Check RLS status on auth.users and auth.identities (should be FALSE)
SELECT 
    n.nspname as schema,
    c.relname as table,
    c.relrowsecurity as rls_enabled,
    c.relforcerowsecurity as force_rls,
    case 
        when c.relrowsecurity = false then '✓ Good (no RLS)'
        when c.relrowsecurity = true then '❌ Bad (RLS enabled)'
    end as check_result
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'auth' AND c.relname IN ('users', 'identities');

-- 5. Check for any policies on auth tables (should be NONE)
SELECT 
    pol.polname as policy_name,
    c.relname as table_name,
    pol.polcmd as command,
    '❌ Should not exist' as issue
FROM pg_policy pol
JOIN pg_class c ON c.oid = pol.polrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'auth' AND c.relname IN ('users', 'identities');

SELECT 'Checking privileges for auth service roles' AS status;

-- 6. Check table privileges for auth service roles
SELECT 
    table_name,
    grantee,
    privilege_type,
    case 
        when grantee like '%auth%' and privilege_type = 'INSERT' then '✓ Good'
        when grantee like '%auth%' and privilege_type = 'UPDATE' then '✓ Good'
        when grantee like '%auth%' and privilege_type = 'SELECT' then '✓ Good'
        else ''
    end as check_result
FROM information_schema.role_table_grants
WHERE table_schema = 'auth' AND table_name IN ('users', 'identities')
    AND grantee LIKE '%supabase%'
ORDER BY table_name, grantee, privilege_type;

SELECT 'Checking constraints that might block inserts' AS status;

-- 7. Check constraints on auth.users that might prevent inserts
SELECT 
    tc.constraint_name,
    tc.constraint_type,
    kcu.column_name,
    case 
        when tc.constraint_type = 'CHECK' then '⚠ Check constraint'
        when tc.constraint_type = 'FOREIGN KEY' then '⚠ FK constraint'
        when tc.constraint_type = 'NOT NULL' then 'ℹ Not null'
        else tc.constraint_type
    end as impact
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu 
    ON tc.constraint_name = kcu.constraint_name
WHERE tc.table_schema = 'auth' AND tc.table_name = 'users'
ORDER BY tc.constraint_type, tc.constraint_name;

SELECT 'Diagnostic complete - check results above' AS final_status;