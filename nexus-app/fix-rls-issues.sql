-- Fix RLS issues for organizations table

-- First, check if the organizations table has the required columns
ALTER TABLE organizations 
ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS subscription_plan TEXT DEFAULT 'free';

-- Drop existing problematic RLS policies if they exist
DROP POLICY IF EXISTS "Organizations update policy" ON organizations;
DROP POLICY IF EXISTS "Authenticated users can create organizations" ON organizations;
DROP POLICY IF EXISTS "Users can create their own profile" ON user_profiles;

-- Create correct RLS policies for organizations
CREATE POLICY "Organizations select policy" ON organizations
    FOR SELECT USING (
        auth.uid() IN (
            SELECT up.user_id 
            FROM user_profiles up 
            WHERE up.organization_id = organizations.id
        )
    );

CREATE POLICY "Organizations insert policy" ON organizations
    FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Organizations update policy" ON organizations
    FOR UPDATE USING (
        auth.uid() IN (
            SELECT up.user_id 
            FROM user_profiles up 
            JOIN roles r ON up.role_id = r.id
            WHERE up.organization_id = organizations.id 
            AND r.permissions ? 'org.*'
        )
    );

-- Create RLS policy for user_profiles INSERT
CREATE POLICY "Users can create their own profile" ON user_profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Ensure RLS is enabled
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Create helpful indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_organizations_slug ON organizations(slug);
CREATE INDEX IF NOT EXISTS idx_user_profiles_organization_id ON user_profiles(organization_id);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role_id ON user_profiles(role_id);

-- Verify the setup
SELECT 'RLS policies created successfully' AS status;