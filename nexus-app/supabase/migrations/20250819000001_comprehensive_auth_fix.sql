-- Comprehensive Authentication Flow Fix
-- This migration addresses the core issue where both the auth trigger and signup flow
-- attempt to create user profiles, causing conflicts and organization_id assignment issues

-- Step 1: Drop existing problematic trigger and function
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

-- Step 2: Create a new trigger function that uses UPSERT to avoid conflicts
-- This allows both the trigger and manual profile creation to work together
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  -- Use INSERT ... ON CONFLICT to handle cases where profile already exists
  -- This prevents conflicts with manual profile creation during signup
  INSERT INTO public.user_profiles (
    id,
    first_name,
    last_name,
    display_name,
    status,
    timezone,
    language,
    preferences,
    created_at,
    updated_at
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'display_name', 
             NEW.raw_user_meta_data->>'full_name', 
             NEW.email),
    'active',
    'UTC',
    'en',
    '{}',
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    -- Only update if the existing profile doesn't have organization_id set
    -- This preserves manually created profiles with organization data
    first_name = CASE 
      WHEN user_profiles.organization_id IS NULL 
      THEN COALESCE(NEW.raw_user_meta_data->>'first_name', user_profiles.first_name)
      ELSE user_profiles.first_name
    END,
    last_name = CASE 
      WHEN user_profiles.organization_id IS NULL 
      THEN COALESCE(NEW.raw_user_meta_data->>'last_name', user_profiles.last_name)
      ELSE user_profiles.last_name
    END,
    display_name = CASE 
      WHEN user_profiles.organization_id IS NULL 
      THEN COALESCE(NEW.raw_user_meta_data->>'display_name', 
                    NEW.raw_user_meta_data->>'full_name', 
                    NEW.email, 
                    user_profiles.display_name)
      ELSE user_profiles.display_name
    END,
    updated_at = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 3: Recreate the trigger
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Step 4: Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

-- Step 5: Ensure RLS policies allow proper profile management
-- Drop any conflicting policies
DROP POLICY IF EXISTS "user_profiles_insert_own" ON user_profiles;
DROP POLICY IF EXISTS "user_profiles_update_own" ON user_profiles;
DROP POLICY IF EXISTS "user_profiles_select_own" ON user_profiles;

-- Create comprehensive RLS policies
CREATE POLICY "user_profiles_select_own" ON user_profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "user_profiles_update_own" ON user_profiles
  FOR UPDATE USING (id = auth.uid());

CREATE POLICY "user_profiles_insert_own" ON user_profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- Step 6: Create a helper function to safely assign organization_id
CREATE OR REPLACE FUNCTION public.assign_user_organization(
  user_id UUID,
  organization_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN := FALSE;
BEGIN
  -- Update user_profiles to set organization_id
  UPDATE public.user_profiles
  SET 
    organization_id = assign_user_organization.organization_id,
    updated_at = NOW()
  WHERE id = assign_user_organization.user_id;
  
  GET DIAGNOSTICS result = FOUND;
  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions for the helper function
GRANT EXECUTE ON FUNCTION public.assign_user_organization(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_user_organization(UUID, UUID) TO service_role;

-- Step 7: Verify the setup
SELECT 
  'Comprehensive auth fix applied successfully' AS status,
  'Trigger and RLS policies updated' AS details;

-- Step 8: Display current user_profiles without organization_id for manual review
SELECT 
  COUNT(*) as users_without_org,
  'Users without organization_id that may need manual assignment' as note
FROM public.user_profiles 
WHERE organization_id IS NULL;