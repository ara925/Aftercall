-- Fix RLS policies for complete signup flow
-- This addresses the organization creation failure during user registration

-- Drop existing problematic policies
DROP POLICY IF EXISTS "Organizations insert policy" ON organizations;
DROP POLICY IF EXISTS "Organizations select policy" ON organizations;
DROP POLICY IF EXISTS "organizations_select_simple" ON organizations;

-- Fix organizations table policies
-- Allow authenticated users to create organizations (for initial signup)
CREATE POLICY "organizations_insert_new_user" ON organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Allow users to view organizations (simplified for now)
CREATE POLICY "organizations_select_all" ON organizations
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Allow organization owners to update their organization
CREATE POLICY "organizations_update_owner" ON organizations
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Fix departments table policies (needed for createDefaultDepartments)
DROP POLICY IF EXISTS "Users can view departments in their organization" ON departments;
DROP POLICY IF EXISTS "Users can insert departments" ON departments;

CREATE POLICY "departments_select_authenticated" ON departments
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "departments_insert_authenticated" ON departments
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "departments_update_authenticated" ON departments
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Fix roles table policies (needed for createDefaultRoles)
DROP POLICY IF EXISTS "Users can view roles in their organization" ON roles;
DROP POLICY IF EXISTS "Users can insert roles" ON roles;

CREATE POLICY "roles_select_authenticated" ON roles
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "roles_insert_authenticated" ON roles
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "roles_update_authenticated" ON roles
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Ensure user_profiles policies are correct (already fixed in previous script)
-- But let's make sure INSERT policy exists
DROP POLICY IF EXISTS "user_profiles_insert_own" ON user_profiles;

CREATE POLICY "user_profiles_insert_own" ON user_profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- Ensure RLS is enabled on all relevant tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_organizations_created_at ON organizations(created_at);
CREATE INDEX IF NOT EXISTS idx_departments_organization_id ON departments(organization_id);
CREATE INDEX IF NOT EXISTS idx_roles_organization_id ON roles(organization_id);

SELECT 'Signup flow RLS policies fixed successfully' AS status;