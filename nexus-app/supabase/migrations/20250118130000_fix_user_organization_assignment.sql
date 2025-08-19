-- Fix user profiles that are missing organization_id
-- This migration will create a default organization for users who don't have one

-- Create a default organization if none exists
INSERT INTO organizations (id, name, slug, subscription_plan, settings)
SELECT 
  gen_random_uuid(),
  'Default Organization',
  'default-org',
  'free',
  '{
    "branding": {},
    "features": {
      "analytics_enabled": true,
      "integrations_enabled": true,
      "custom_fields_enabled": false,
      "workflow_automation": false,
      "advanced_security": false
    },
    "security": {
      "enforce_mfa": false,
      "session_timeout_minutes": 480,
      "password_policy": {
        "min_length": 8,
        "require_uppercase": true,
        "require_lowercase": true,
        "require_numbers": true,
        "require_symbols": false
      }
    }
  }'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM organizations WHERE slug = 'default-org'
);

-- Update user profiles to assign them to the default organization
UPDATE user_profiles 
SET organization_id = (
  SELECT id FROM organizations WHERE slug = 'default-org' LIMIT 1
)
WHERE organization_id IS NULL;

-- Create default departments for the default organization
INSERT INTO departments (organization_id, name, description)
SELECT 
  o.id,
  'General',
  'Default department for all users'
FROM organizations o
WHERE o.slug = 'default-org'
  AND NOT EXISTS (
    SELECT 1 FROM departments d 
    WHERE d.organization_id = o.id AND d.name = 'General'
  );

-- Create default roles for the default organization
INSERT INTO roles (organization_id, name, description, permissions, is_system_role)
SELECT 
  o.id,
  'Member',
  'Standard user access',
  '["meetings.read", "meetings.create", "tasks.read", "tasks.create"]'::jsonb,
  false
FROM organizations o
WHERE o.slug = 'default-org'
  AND NOT EXISTS (
    SELECT 1 FROM roles r 
    WHERE r.organization_id = o.id AND r.name = 'Member'
  );

-- Assign users to the default role if they don't have one
UPDATE user_profiles 
SET role_id = (
  SELECT r.id FROM roles r 
  JOIN organizations o ON r.organization_id = o.id
  WHERE o.slug = 'default-org' AND r.name = 'Member'
  LIMIT 1
)
WHERE role_id IS NULL;