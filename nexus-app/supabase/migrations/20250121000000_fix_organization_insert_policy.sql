-- Fix organization RLS policies to allow creation during signup
-- This migration addresses the 403 Forbidden error when creating organizations

-- Drop existing policies that might be too restrictive
DROP POLICY IF EXISTS "organizations_select_simple" ON organizations;
DROP POLICY IF EXISTS "Users can view their organization" ON organizations;
DROP POLICY IF EXISTS "Organization admins can update their organization" ON organizations;

-- Create comprehensive RLS policies for organizations table

-- 1. INSERT policy: Allow authenticated users to create organizations
CREATE POLICY "organizations_insert_policy" ON organizations
  FOR INSERT 
  WITH CHECK (auth.uid() IS NOT NULL);

-- 2. SELECT policy: Users can view organizations they belong to
CREATE POLICY "organizations_select_policy" ON organizations
  FOR SELECT USING (
    -- Allow if user belongs to this organization
    id IN (
      SELECT organization_id 
      FROM user_profiles 
      WHERE id = auth.uid() AND organization_id IS NOT NULL
    )
    OR
    -- Allow viewing during initial setup when user has no profile yet
    NOT EXISTS (
      SELECT 1 FROM user_profiles WHERE id = auth.uid()
    )
  );

-- 3. UPDATE policy: Organization admins can update their organization
CREATE POLICY "organizations_update_policy" ON organizations
  FOR UPDATE USING (
    id IN (
      SELECT up.organization_id 
      FROM user_profiles up
      JOIN roles r ON up.role_id = r.id
      WHERE up.id = auth.uid() 
      AND (
        r.permissions ? 'org.*' 
        OR r.permissions ? '*'
        OR r.name = 'Organization Admin'
      )
    )
  );

-- 4. DELETE policy: Only super admins can delete organizations
CREATE POLICY "organizations_delete_policy" ON organizations
  FOR DELETE USING (
    EXISTS (
      SELECT 1 
      FROM user_profiles up
      JOIN roles r ON up.role_id = r.id
      WHERE up.id = auth.uid() 
      AND (r.permissions ? '*' OR r.name = 'Super Admin')
    )
  );

-- Also fix related tables that might have RLS issues during organization creation

-- Fix departments table policies
DROP POLICY IF EXISTS "Users can view departments in their organization" ON departments;
CREATE POLICY "departments_select_policy" ON departments
  FOR SELECT USING (
    organization_id IN (
      SELECT organization_id 
      FROM user_profiles 
      WHERE id = auth.uid()
    )
  );

CREATE POLICY "departments_insert_policy" ON departments
  FOR INSERT WITH CHECK (
    organization_id IN (
      SELECT organization_id 
      FROM user_profiles 
      WHERE id = auth.uid()
    )
    OR
    -- Allow during organization setup when creating default departments
    auth.uid() IS NOT NULL
  );

-- Fix roles table policies  
DROP POLICY IF EXISTS "Users can view roles in their organization" ON roles;
CREATE POLICY "roles_select_policy" ON roles
  FOR SELECT USING (
    organization_id IN (
      SELECT organization_id 
      FROM user_profiles 
      WHERE id = auth.uid()
    )
    OR is_system_role = TRUE
  );

CREATE POLICY "roles_insert_policy" ON roles
  FOR INSERT WITH CHECK (
    organization_id IN (
      SELECT organization_id 
      FROM user_profiles 
      WHERE id = auth.uid()
    )
    OR
    -- Allow during organization setup when creating default roles
    auth.uid() IS NOT NULL
  );

-- Grant necessary permissions (if not already granted)
GRANT INSERT ON organizations TO authenticated;
GRANT INSERT ON departments TO authenticated;
GRANT INSERT ON roles TO authenticated;

-- Log the fix
SELECT 'Organization RLS policies fixed - users can now create organizations during signup' AS status;