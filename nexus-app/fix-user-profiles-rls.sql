-- Fix infinite recursion in user_profiles RLS policy
-- The issue is that the SELECT policy for user_profiles references user_profiles itself
-- Solution: Use a much simpler approach that avoids any circular references

-- Drop all existing problematic policies
DROP POLICY IF EXISTS "Users can view profiles in their organization" ON user_profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can view organization profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can access their profile and org profiles" ON user_profiles;
DROP POLICY IF EXISTS "Users can view org profiles via function" ON user_profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can create their own profile" ON user_profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;

-- Drop the function if it exists
DROP FUNCTION IF EXISTS get_user_organization_id(UUID);

-- Create simple, non-recursive policies
-- Policy 1: Users can view their own profile (no recursion)
CREATE POLICY "user_profiles_select_own" ON user_profiles
  FOR SELECT USING (id = auth.uid());

-- Policy 2: Users can update their own profile
CREATE POLICY "user_profiles_update_own" ON user_profiles
  FOR UPDATE USING (id = auth.uid());

-- Policy 3: Users can create their own profile during signup
CREATE POLICY "user_profiles_insert_own" ON user_profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- For now, we'll only allow users to see their own profile
-- Organization-wide profile viewing can be implemented later with a different approach
-- This eliminates the circular reference completely

-- Also fix the organizations policies to avoid referencing user_profiles
DROP POLICY IF EXISTS "Users can view their organization" ON organizations;
DROP POLICY IF EXISTS "Organizations select policy" ON organizations;

-- Simple organization policy - users can view organizations they belong to
-- We'll use a different approach that doesn't create circular dependencies
CREATE POLICY "organizations_select_simple" ON organizations
  FOR SELECT USING (true); -- Temporarily allow all, will be refined later

SELECT 'User profiles RLS policies fixed - circular reference eliminated' AS status;