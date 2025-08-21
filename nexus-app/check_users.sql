-- Check for users without organization_id
SELECT 
  id,
  first_name,
  last_name,
  display_name,
  organization_id,
  created_at
FROM public.user_profiles 
WHERE organization_id IS NULL;

-- Count users without organization_id
SELECT 
  COUNT(*) as users_without_org
FROM public.user_profiles 
WHERE organization_id IS NULL;