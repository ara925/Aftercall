-- Check current state of user profiles and organizations
SELECT 
    up.id,
    up.first_name,
    up.last_name,
    up.organization_id,
    o.name as organization_name,
    au.email,
    up.created_at
FROM user_profiles up
JOIN auth.users au ON up.id = au.id
LEFT JOIN organizations o ON up.organization_id = o.id
ORDER BY up.created_at DESC;

-- Count users without organization_id
SELECT 
    COUNT(*) as users_without_org
FROM user_profiles 
WHERE organization_id IS NULL;

-- List all organizations
SELECT 
    id,
    name,
    slug,
    created_at
FROM organizations
ORDER BY created_at DESC;