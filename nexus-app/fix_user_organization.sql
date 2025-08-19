-- Fix user profiles that are missing organization_id
-- This script will create a default organization for users who don't have one

-- First, let's see if there are users without organization_id
SELECT 
  up.id as user_id,
  up.organization_id,
  au.email
FROM user_profiles up
JOIN auth.users au ON up.id = au.id
WHERE up.organization_id IS NULL;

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

-- Verify the fix
SELECT 
  up.id as user_id,
  up.organization_id,
  o.name as organization_name,
  au.email
FROM user_profiles up
JOIN auth.users au ON up.id = au.id
LEFT JOIN organizations o ON up.organization_id = o.id;