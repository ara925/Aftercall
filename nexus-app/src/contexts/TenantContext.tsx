import React, { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { supabase } from '../utils/supabase';
import type { Organization, UserProfile } from '../types';
import { organizationService } from '../services/organizationService';


interface TenantContextType {
  currentOrganization: Organization | null;
  userOrganizations: Organization[];
  currentUserProfile: UserProfile | null;
  isLoading: boolean;
  error: string | null;
  switchOrganization: (organizationId: string) => Promise<void>;
  refreshOrganizations: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const TenantContext = createContext<TenantContextType | undefined>(undefined);

export const useTenant = () => {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};

interface TenantProviderProps {
  children: ReactNode;
}

export const TenantProvider: React.FC<TenantProviderProps> = ({ children }) => {
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(null);
  const [userOrganizations, setUserOrganizations] = useState<Organization[]>([]);
  const [currentUserProfile, setCurrentUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize tenant context
  useEffect(() => {
    initializeTenant();
  }, []);

  // Listen for auth state changes
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session) {
        await initializeTenant();
      } else if (event === 'SIGNED_OUT') {
        resetTenantState();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const initializeTenant = async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        resetTenantState();
        return;
      }

      // Load user's organizations
      const organizations = await organizationService.getUserOrganizations();
      setUserOrganizations(organizations);

      // Load current organization from storage or use first available
      let currentOrg = await organizationService.loadCurrentOrganization();
      
      if (!currentOrg && organizations.length > 0) {
        currentOrg = organizations[0];
        organizationService.setCurrentOrganization(currentOrg);
      }

      setCurrentOrganization(currentOrg);

      // Load user profile for current organization
      if (currentOrg) {
        await refreshUserProfile();
      }
    } catch (err) {
      console.error('Error initializing tenant:', err);
      setError(err instanceof Error ? err.message : 'Failed to initialize tenant');
    } finally {
      setIsLoading(false);
    }
  };

  const resetTenantState = () => {
    setCurrentOrganization(null);
    setUserOrganizations([]);
    setCurrentUserProfile(null);
    setIsLoading(false);
    setError(null);
    localStorage.removeItem('current_organization');
  };

  const switchOrganization = async (organizationId: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const organization = await organizationService.switchOrganization(organizationId);
      setCurrentOrganization(organization);
      
      // Refresh user profile for new organization
      await refreshUserProfile();
      
      // Trigger a page refresh to ensure all components update with new tenant context
      window.location.reload();
    } catch (err) {
      console.error('Error switching organization:', err);
      setError(err instanceof Error ? err.message : 'Failed to switch organization');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshOrganizations = async () => {
    try {
      const organizations = await organizationService.getUserOrganizations();
      setUserOrganizations(organizations);
    } catch (err) {
      console.error('Error refreshing organizations:', err);
      setError(err instanceof Error ? err.message : 'Failed to refresh organizations');
    }
  };

  const refreshUserProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !currentOrganization) return;

      const { data: profile, error } = await supabase
        .from('user_profiles')
        .select(`
          *,
          departments:department_id(name),
          roles:role_id(name, permissions)
        `)
        .eq('id', user.id)
        .eq('organization_id', currentOrganization.id)
        .single();

      if (error) {
        console.error('Error fetching user profile:', error);
        return;
      }

      setCurrentUserProfile(profile);
    } catch (err) {
      console.error('Error refreshing user profile:', err);
    }
  };

  const value: TenantContextType = {
    currentOrganization,
    userOrganizations,
    currentUserProfile,
    isLoading,
    error,
    switchOrganization,
    refreshOrganizations,
    refreshUserProfile
  };

  return (
    <TenantContext.Provider value={value}>
      {children}
    </TenantContext.Provider>
  );
};

export default TenantProvider;