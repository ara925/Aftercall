# Nexus Database Setup Instructions

## Quick Setup

1. **Open Supabase Dashboard**
   - Go to: https://supabase.com/dashboard/project/szimlcgilgqpqruobxix
   - Login with your Supabase account

2. **Navigate to SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New Query"

3. **Execute Database Schema**
   - Copy the entire contents of `create-tables.sql`
   - Paste it into the SQL Editor
   - Click "Run" to execute

4. **Verify Tables Created**
   - Go to "Table Editor" in the left sidebar
   - You should see the following tables:
     - `organizations`
     - `user_profiles`
     - `roles`
     - `user_roles`
     - `audit_logs`
     - `user_sessions`
     - `api_keys`
     - `notifications`
     - `files`

## What This Creates

### Core Tables
- **organizations**: Multi-tenant organization management
- **user_profiles**: Extended user information beyond Supabase auth
- **roles**: Role-based access control system
- **user_roles**: Junction table for user-role assignments
- **audit_logs**: Security and compliance logging

### Additional Features
- **user_sessions**: Enhanced session management
- **api_keys**: External API integration support
- **notifications**: In-app notification system
- **files**: File upload and management

### Security Features
- Row Level Security (RLS) enabled on all tables
- Proper foreign key relationships
- Automatic user profile creation on signup
- Secure permission policies

### Performance Optimizations
- Strategic database indexes
- Optimized query patterns
- Automatic timestamp updates

## After Setup

Once the database is created, your Nexus application will have:
- ✅ Proper user management
- ✅ Organization support
- ✅ Role-based permissions
- ✅ Audit logging
- ✅ Session management
- ✅ File handling
- ✅ Notifications

The application should now work without the 404 table errors!