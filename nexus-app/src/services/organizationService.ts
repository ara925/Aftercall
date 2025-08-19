import { supabase } from '../utils/supabase';
import type { Organization, Department, UserProfile, Role } from '../types';

export interface OrganizationInvite {
  id: string;
  organization_id: string;
  email: string;
  role_id: string;
  department_id?: string;
  invited_by: string;
  expires_at: string;
  status: 'pending' | 'accepted' | 'expired' | 'cancelled';
  created_at: string;
}

export interface TenantSettings {
  branding?: {
    logo_url?: string;
    primary_color?: string;
    secondary_color?: string;
    custom_css?: string;
  };
  features?: {
    analytics_enabled: boolean;
    integrations_enabled: boolean;
    custom_fields_enabled: boolean;
    workflow_automation: boolean;
    advanced_security: boolean;
  };
  limits?: {
    max_meetings_per_month?: number;
    max_storage_gb?: number;
    max_integrations?: number;
  };
  security?: {
    enforce_mfa: boolean;
    session_timeout_minutes: number;
    password_policy: {
      min_length: number;
      require_uppercase: boolean;
      require_lowercase: boolean;
      require_numbers: boolean;
      require_symbols: boolean;
    };
    allowed_domains?: string[];
    ip_whitelist?: string[];
  };
}

class OrganizationService {
  private currentOrganization: Organization | null = null;

  /**
   * Get current organization
   */
  getCurrentOrganization(): Organization | null {
    return this.currentOrganization;
  }

  /**
   * Set current organization (for tenant switching)
   */
  setCurrentOrganization(organization: Organization): void {
    this.currentOrganization = organization;
    // Store in localStorage for persistence
    localStorage.setItem('current_organization', JSON.stringify(organization));
  }

  /**
   * Load current organization from storage
   */
  async loadCurrentOrganization(): Promise<Organization | null> {
    try {
      const stored = localStorage.getItem('current_organization');
      if (stored) {
        const org = JSON.parse(stored);
        // Verify organization still exists and user has access
        const { data, error } = await supabase
          .from('organizations')
          .select('*')
          .eq('id', org.id)
          .single();
        
        if (!error && data) {
          this.currentOrganization = data;
          return data;
        }
      }
      return null;
    } catch (error) {
      console.error('Error loading current organization:', error);
      return null;
    }
  }

  /**
   * Get organizations user has access to
   */
  async getUserOrganizations(): Promise<Organization[]> {
    try {
      const { data: userProfile } = await supabase
        .from('user_profiles')
        .select('organization_id')
        .eq('id', (await supabase.auth.getUser()).data.user?.id)
        .single();

      // If no profile or no organization assigned yet, return empty list and avoid invalid query
      if (!userProfile || !userProfile.organization_id) {
        return [];
      }

      const { data, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', userProfile.organization_id);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching user organizations:', error);
      return [];
    }
  }

  /**
   * Create new organization
   */
  async createOrganization(organizationData: {
    name: string;
    slug: string;
    domain?: string;
    subscription_plan?: 'free' | 'pro' | 'enterprise';
  }): Promise<Organization> {
    try {
      const { data, error } = await supabase
        .from('organizations')
        .insert({
          ...organizationData,
          settings: {
            branding: {},
            features: {
              analytics_enabled: true,
              integrations_enabled: true,
              custom_fields_enabled: organizationData.subscription_plan !== 'free',
              workflow_automation: organizationData.subscription_plan === 'enterprise',
              advanced_security: organizationData.subscription_plan === 'enterprise'
            },
            security: {
              enforce_mfa: false,
              session_timeout_minutes: 480,
              password_policy: {
                min_length: 8,
                require_uppercase: true,
                require_lowercase: true,
                require_numbers: true,
                require_symbols: false
              }
            }
          }
        })
        .select()
        .single();

      if (error) throw error;

      // Create default departments
      await this.createDefaultDepartments(data.id);
      
      // Create default roles
      await this.createDefaultRoles(data.id);

      return data;
    } catch (error) {
      console.error('Error creating organization:', error);
      throw error;
    }
  }

  /**
   * Update organization settings
   */
  async updateOrganization(organizationId: string, updates: Partial<Organization>): Promise<Organization> {
    try {
      const { data, error } = await supabase
        .from('organizations')
        .update(updates)
        .eq('id', organizationId)
        .select()
        .single();

      if (error) throw error;
      
      // Update current organization if it's the one being updated
      if (this.currentOrganization?.id === organizationId) {
        this.currentOrganization = data;
        this.setCurrentOrganization(data);
      }

      return data;
    } catch (error) {
      console.error('Error updating organization:', error);
      throw error;
    }
  }

  /**
   * Get organization departments with hierarchy
   */
  async getOrganizationDepartments(organizationId: string): Promise<Department[]> {
    try {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching departments:', error);
      return [];
    }
  }

  /**
   * Create department
   */
  async createDepartment(departmentData: {
    organization_id: string;
    name: string;
    description?: string;
    parent_department_id?: string;
    manager_id?: string;
  }): Promise<Department> {
    try {
      const { data, error } = await supabase
        .from('departments')
        .insert(departmentData)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating department:', error);
      throw error;
    }
  }

  /**
   * Update department
   */
  async updateDepartment(departmentId: string, updates: Partial<Department>): Promise<Department> {
    try {
      const { data, error } = await supabase
        .from('departments')
        .update(updates)
        .eq('id', departmentId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error updating department:', error);
      throw error;
    }
  }

  /**
   * Delete department
   */
  async deleteDepartment(departmentId: string): Promise<void> {
    try {
      // Check if department has child departments
      const { data: children } = await supabase
        .from('departments')
        .select('id')
        .eq('parent_department_id', departmentId);

      if (children && children.length > 0) {
        throw new Error('Cannot delete department with child departments');
      }

      // Check if department has users
      const { data: users } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('department_id', departmentId);

      if (users && users.length > 0) {
        throw new Error('Cannot delete department with assigned users');
      }

      const { error } = await supabase
        .from('departments')
        .delete()
        .eq('id', departmentId);

      if (error) throw error;
    } catch (error) {
      console.error('Error deleting department:', error);
      throw error;
    }
  }

  /**
   * Get organization users
   */
  async getOrganizationUsers(organizationId: string): Promise<UserProfile[]> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select(`
          *,
          departments:department_id(name),
          roles:role_id(name, permissions)
        `)
        .eq('organization_id', organizationId)
        .order('display_name');

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching organization users:', error);
      return [];
    }
  }

  /**
   * Invite user to organization
   */
  async inviteUser(inviteData: {
    organization_id: string;
    email: string;
    role_id: string;
    department_id?: string;
    display_name?: string;
  }): Promise<OrganizationInvite> {
    try {
      const user = await supabase.auth.getUser();
      if (!user.data.user) throw new Error('Not authenticated');

      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

      const { data, error } = await supabase
        .from('organization_invites')
        .insert({
          ...inviteData,
          invited_by: user.data.user.id,
          expires_at: expiresAt.toISOString(),
          status: 'pending'
        })
        .select()
        .single();

      if (error) throw error;

      // TODO: Send invitation email
      // await this.sendInvitationEmail(data);

      return data;
    } catch (error) {
      console.error('Error inviting user:', error);
      throw error;
    }
  }

  /**
   * Accept organization invitation
   */
  async acceptInvitation(inviteId: string): Promise<UserProfile> {
    try {
      const user = await supabase.auth.getUser();
      if (!user.data.user) throw new Error('Not authenticated');

      // Get invitation details
      const { data: invite, error: inviteError } = await supabase
        .from('organization_invites')
        .select('*')
        .eq('id', inviteId)
        .eq('email', user.data.user.email)
        .eq('status', 'pending')
        .single();

      if (inviteError || !invite) {
        throw new Error('Invalid or expired invitation');
      }

      // Check if invitation is expired
      if (new Date(invite.expires_at) < new Date()) {
        throw new Error('Invitation has expired');
      }

      // Create or update user profile
      const { data: userProfile, error: profileError } = await supabase
        .from('user_profiles')
        .upsert({
          id: user.data.user.id,
          organization_id: invite.organization_id,
          role_id: invite.role_id,
          department_id: invite.department_id,
          display_name: user.data.user.user_metadata?.display_name || user.data.user.email,
          timezone: 'UTC',
          language: 'en',
          status: 'active',
          mfa_enabled: false,
          preferences: {}
        })
        .select()
        .single();

      if (profileError) throw profileError;

      // Mark invitation as accepted
      await supabase
        .from('organization_invites')
        .update({ status: 'accepted' })
        .eq('id', inviteId);

      return userProfile;
    } catch (error) {
      console.error('Error accepting invitation:', error);
      throw error;
    }
  }

  /**
   * Create default departments for new organization
   */
  private async createDefaultDepartments(organizationId: string): Promise<void> {
    const defaultDepartments = [
      { name: 'General', description: 'Default department for all users' },
      { name: 'Administration', description: 'Administrative and management functions' },
      { name: 'Operations', description: 'Day-to-day operations and support' }
    ];

    for (const dept of defaultDepartments) {
      await this.createDepartment({
        organization_id: organizationId,
        ...dept
      });
    }
  }

  /**
   * Create default roles for new organization
   */
  private async createDefaultRoles(organizationId: string): Promise<void> {
    const defaultRoles = [
      {
        name: 'Organization Admin',
        description: 'Full access to organization management',
        permissions: ['org.*', 'users.*', 'meetings.*', 'tasks.*', 'analytics.*', 'settings.*']
      },
      {
        name: 'Manager',
        description: 'Department and team management',
        permissions: ['meetings.*', 'tasks.*', 'users.read', 'analytics.read']
      },
      {
        name: 'Member',
        description: 'Standard user access',
        permissions: ['meetings.read', 'meetings.create', 'tasks.read', 'tasks.create']
      }
    ];

    for (const role of defaultRoles) {
      await supabase
        .from('roles')
        .insert({
          organization_id: organizationId,
          ...role,
          is_system_role: false
        });
    }
  }

  /**
   * Switch to different organization (for multi-tenant users)
   */
  async switchOrganization(organizationId: string): Promise<Organization> {
    try {
      // Verify user has access to this organization
      const { data: userProfile } = await supabase
        .from('user_profiles')
        .select('organization_id')
        .eq('id', (await supabase.auth.getUser()).data.user?.id)
        .eq('organization_id', organizationId)
        .single();

      if (!userProfile) {
        throw new Error('Access denied to this organization');
      }

      const { data: organization, error } = await supabase
        .from('organizations')
        .select('*')
        .eq('id', organizationId)
        .single();

      if (error) throw error;

      this.setCurrentOrganization(organization);
      return organization;
    } catch (error) {
      console.error('Error switching organization:', error);
      throw error;
    }
  }

  /**
   * Get organization hierarchy (departments with nested structure)
   */
  buildDepartmentHierarchy(departments: Department[]): Department[] {
    const departmentMap = new Map<string, Department & { children: Department[] }>();
    const rootDepartments: (Department & { children: Department[] })[] = [];

    // Create map with children arrays
    departments.forEach(dept => {
      departmentMap.set(dept.id, { ...dept, children: [] });
    });

    // Build hierarchy
    departments.forEach(dept => {
      const deptWithChildren = departmentMap.get(dept.id)!;
      
      if (dept.parent_department_id) {
        const parent = departmentMap.get(dept.parent_department_id);
        if (parent) {
          parent.children.push(deptWithChildren);
        }
      } else {
        rootDepartments.push(deptWithChildren);
      }
    });

    return rootDepartments;
  }
}

export const organizationService = new OrganizationService();
export default organizationService;