import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { auth } from '../utils/supabase';
import { enterpriseAuth } from '../services/enterpriseAuth';
import type { UserProfile, Organization } from '../types';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  organization: Organization | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, userData?: any) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);

  // Load user profile and organization data
  const loadUserData = async (currentUser: User) => {
    try {
      setLoading(true);
      
      // Load user profile
      const profile = await enterpriseAuth.getUserProfile(currentUser.id);
      setUserProfile(profile);

      // Load organization if user has one
      if (profile?.organizationId) {
        const org = await enterpriseAuth.getUserOrganization(currentUser.id);
        setOrganization(org);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
      // Create default profile if none exists
      try {
        const defaultProfile = await enterpriseAuth.createUserProfile(
          currentUser.id,
          null, // No organization initially
          {
            first_name: currentUser.user_metadata?.first_name || '',
            last_name: currentUser.user_metadata?.last_name || '',
            display_name: currentUser.user_metadata?.display_name || currentUser.email || '',
            timezone: 'UTC',
            language: 'en',
            status: 'active'
          }
        );
        setUserProfile(defaultProfile);
      } catch (createError) {
        console.error('Error creating default profile:', createError);
      }
    } finally {
      setLoading(false);
    }
  };

  // Initialize auth state
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        const { data: { user: currentUser } } = await auth.getUser();
        setUser(currentUser);
        
        if (currentUser) {
          await loadUserData(currentUser);
        } else {
          setLoading(false);
        }
      } catch (error) {
        console.error('Error initializing auth:', error);
        setLoading(false);
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = auth.onAuthStateChange(async (event, session) => {
      const currentUser = session?.user ?? null;
      setUser(currentUser);
      
      if (currentUser && event === 'SIGNED_IN') {
        await loadUserData(currentUser);
      } else {
        setUserProfile(null);
        setOrganization(null);
        setLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Sign in function
  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const { data, error } = await auth.signInWithPassword({ email, password });
      if (error) throw error;
      
      if (data.user) {
        await loadUserData(data.user);
      }
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  // Sign up function
  const signUp = async (email: string, password: string, userData?: any) => {
    setLoading(true);
    try {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: {
          data: userData
        }
      });
      if (error) throw error;
      
      if (data.user) {
        // Create user profile
        const profile = await enterpriseAuth.createUserProfile(
          data.user.id,
          userData?.organizationId || null,
          {
            first_name: userData?.firstName || '',
            last_name: userData?.lastName || '',
            display_name: userData?.displayName || data.user.email || '',
            timezone: 'UTC',
            language: 'en',
            status: 'active'
          }
        );
        setUserProfile(profile);
      }
    } catch (error) {
      setLoading(false);
      throw error;
    }
  };

  // Sign out function
  const signOut = async () => {
    setLoading(true);
    try {
      const { error } = await auth.signOut();
      if (error) throw error;
      
      setUser(null);
      setUserProfile(null);
      setOrganization(null);
    } catch (error) {
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Update profile function
  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!userProfile) throw new Error('No user profile found');
    
    try {
      const updatedProfile = await enterpriseAuth.updateUserProfile(userProfile.id, updates);
      setUserProfile(updatedProfile);
    } catch (error) {
      throw error;
    }
  };

  // Refresh profile function
  const refreshProfile = async () => {
    if (!user) return;
    await loadUserData(user);
  };

  // Permission check function
  const hasPermission = (permission: string): boolean => {
    if (!userProfile) return false;
    return userProfile.permissions.includes(permission) || userProfile.role === 'admin';
  };

  // Role check function
  const hasRole = (role: string): boolean => {
    if (!userProfile) return false;
    
    const roleHierarchy = { admin: 3, manager: 2, user: 1 };
    const userRoleLevel = roleHierarchy[userProfile.role as keyof typeof roleHierarchy] || 0;
    const requiredRoleLevel = roleHierarchy[role as keyof typeof roleHierarchy] || 0;
    
    return userRoleLevel >= requiredRoleLevel;
  };

  const value: AuthContextType = {
    user,
    userProfile,
    organization,
    loading,
    signIn,
    signUp,
    signOut,
    updateProfile,
    refreshProfile,
    hasPermission,
    hasRole
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;