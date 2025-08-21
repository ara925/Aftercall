-- Fix existing users without organization_id
-- This migration assigns users without organization_id to a default organization

-- First, ensure we have a default organization
INSERT INTO public.organizations (name, description, settings, created_at, updated_at)
VALUES (
  'Default Organization',
  'Default organization for users without specific organization assignment',
  '{}',
  NOW(),
  NOW()
)
ON CONFLICT (name) DO NOTHING;

-- Get the default organization ID and assign it to users without organization_id
WITH default_org AS (
  SELECT id FROM public.organizations WHERE name = 'Default Organization' LIMIT 1
)
UPDATE public.user_profiles 
SET 
  organization_id = (SELECT id FROM default_org),
  updated_at = NOW()
WHERE organization_id IS NULL;

-- Display results
SELECT 
  COUNT(*) as total_users,
  COUNT(organization_id) as users_with_org,
  COUNT(*) - COUNT(organization_id) as users_without_org
FROM public.user_profiles;