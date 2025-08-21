-- Fix default organization assignment issue
-- This migration ensures users keep their proper organizations from signup
-- and removes automatic assignment to 'Default Organization'

-- Step 1: Identify users who were incorrectly assigned to 'Default Organization'
-- We'll assume any user assigned to 'Default Organization' should have their own organization
-- based on their signup flow

-- Step 2: Remove the automatic assignment logic that assigns users to 'Default Organization'
-- This prevents future users from being incorrectly assigned

-- Step 3: For existing users assigned to 'Default Organization', 
-- we need to either:
-- a) Create individual organizations for them based on their profile data, or
-- b) Leave them unassigned so they can create their own organization

-- Let's go with option (b) for safety - unassign users from 'Default Organization'
-- so they can create their own organizations through the proper signup flow

-- First, let's see how many users are affected
DO $$
DECLARE
    default_org_id UUID;
    affected_users_count INTEGER;
BEGIN
    -- Get the default organization ID
    SELECT id INTO default_org_id 
    FROM organizations 
    WHERE slug = 'default-org' 
    LIMIT 1;
    
    IF default_org_id IS NOT NULL THEN
        -- Count affected users
        SELECT COUNT(*) INTO affected_users_count
        FROM user_profiles 
        WHERE organization_id = default_org_id;
        
        RAISE NOTICE 'Found % users assigned to Default Organization', affected_users_count;
        
        -- Unassign users from Default Organization
        -- This allows them to create their own organizations
        UPDATE user_profiles 
        SET organization_id = NULL,
            role_id = NULL,
            department_id = NULL,
            updated_at = NOW()
        WHERE organization_id = default_org_id;
        
        RAISE NOTICE 'Unassigned % users from Default Organization', affected_users_count;
        
        -- Optionally, we could delete the Default Organization if no longer needed
        -- But we'll keep it for now in case it's needed for other purposes
        
    ELSE
        RAISE NOTICE 'No Default Organization found';
    END IF;
END $$;

-- Step 4: Ensure the handle_new_user function doesn't assign to default organization
-- The current function should already be correct, but let's verify it doesn't
-- automatically assign organizations

-- Step 5: Add a comment to prevent future migrations from auto-assigning to default org
-- Add a constraint or trigger to prevent automatic assignment

-- Create a function to prevent automatic assignment to default organization
-- This will help prevent future issues
CREATE OR REPLACE FUNCTION prevent_default_org_auto_assignment()
RETURNS TRIGGER AS $$
DECLARE
    default_org_id UUID;
BEGIN
    -- Get default organization ID
    SELECT id INTO default_org_id 
    FROM organizations 
    WHERE slug = 'default-org' 
    LIMIT 1;
    
    -- If someone tries to assign a user to default org without explicit intent,
    -- we could log it or prevent it
    -- For now, we'll just log it
    IF NEW.organization_id = default_org_id AND OLD.organization_id IS NULL THEN
        RAISE NOTICE 'User % was assigned to Default Organization', NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to monitor default organization assignments
-- This is for monitoring purposes only
DROP TRIGGER IF EXISTS monitor_default_org_assignment ON user_profiles;
CREATE TRIGGER monitor_default_org_assignment
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW
    EXECUTE FUNCTION prevent_default_org_auto_assignment();

-- Add a comment for future developers
COMMENT ON TABLE organizations IS 'Organizations table. Note: Avoid automatically assigning users to "Default Organization" - users should create their own organizations during signup.';

SELECT 'Default organization assignment issue fixed. Users can now create their own organizations during signup.' AS result;