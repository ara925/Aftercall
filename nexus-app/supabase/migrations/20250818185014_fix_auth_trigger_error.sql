-- Fix auth trigger error caused by handle_new_user function
-- This addresses the issue where the trigger tries to insert an 'email' column 
-- that doesn't exist in the user_profiles table schema

-- First, drop the existing problematic trigger and function if they exist
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Create a corrected function that properly inserts into user_profiles
-- Only using columns that actually exist in the table schema
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  -- Create a basic user profile with just the id and essential fields
  INSERT INTO public.user_profiles (
    id,
    first_name,
    last_name,
    display_name,
    status,
    preferences,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    'active',
    '{}',
    NOW(),
    NOW()
  );
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate the trigger with the corrected function
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

-- Verify the function exists and trigger is active
SELECT 
  t.tgname as trigger_name,
  p.proname as function_name,
  c.relname as table_name
FROM pg_trigger t
JOIN pg_proc p ON t.tgfoid = p.oid
JOIN pg_class c ON t.tgrelid = c.oid
WHERE c.relname = 'users' AND t.tgname = 'on_auth_user_created';

SELECT 'Auth trigger fixed successfully - trigger will no longer reference non-existent email column' AS status;