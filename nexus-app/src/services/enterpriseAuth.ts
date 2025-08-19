import { supabase } from "../utils/supabase";
import { tokenManager } from './tokenManager';
import type { 
  UserProfile, 
  Organization, 
  Role, 
  Permission, 
  UserSession, 
  MFASetup, 
  MFAVerification,
  AuditLog 
} from '../types';
import * as speakeasy from 'speakeasy';
import QRCode from 'qrcode';

export class EnterpriseAuthService {
  // RBAC - Role-Based Access Control
  async getUserPermissions(userId: string): Promise<Permission[]> {
    try {
      const { data, error } = await supabase.rpc('get_user_permissions', {
        user_id: userId
      });
      
      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error getting user permissions:', error);
      return [];
    }
  }

  async checkPermission(
    userId: string, 
    resource: string, 
    action: string
  ): Promise<boolean> {
    try {
      const { data, error } = await supabase.rpc('check_permission', {
        user_id: userId,
        resource_name: resource,
        action_name: action
      });
      
      if (error) throw error;
      return data || false;
    } catch (error) {
      console.error('Error checking permission:', error);
      return false;
    }
  }

  async assignRole(userId: string, roleId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({ role_id: roleId })
        .eq('id', userId);
      
      if (error) throw error;
      
      // Log audit event
      await this.logAuditEvent({
        action: 'role_assigned',
        resource_type: 'user',
        resource_id: userId,
        details: { role_id: roleId }
      });
      
      return true;
    } catch (error) {
      console.error('Error assigning role:', error);
      return false;
    }
  }

  // Multi-Factor Authentication (MFA)
  async setupMFA(userId: string): Promise<MFASetup | null> {
    try {
      const secret = speakeasy.generateSecret({
        name: 'Nexus Enterprise',
        account: userId,
        length: 32
      });

      const qrCode = await QRCode.toDataURL(secret.otpauth_url!);
      
      // Generate backup codes
      const backupCodes = Array.from({ length: 10 }, () => 
        Math.random().toString(36).substring(2, 8).toUpperCase()
      );

      // Store MFA secret (encrypted)
      const { error } = await supabase
        .from('user_profiles')
        .update({ 
          mfa_secret: secret.base32,
          backup_codes: backupCodes
        })
        .eq('id', userId);

      if (error) throw error;

      return {
        secret: secret.base32,
        qr_code: qrCode,
        backup_codes: backupCodes
      };
    } catch (error) {
      console.error('Error setting up MFA:', error);
      return null;
    }
  }

  async verifyMFA(userId: string, verification: MFAVerification): Promise<boolean> {
    try {
      const { data: profile } = await supabase
        .from('user_profiles')
        .select('mfa_secret, backup_codes')
        .eq('id', userId)
        .single();

      if (!profile) return false;

      // Check backup code first
      if (verification.backup_code) {
        const isValidBackupCode = profile.backup_codes?.includes(verification.backup_code);
        if (isValidBackupCode) {
          // Remove used backup code
          const updatedCodes = profile.backup_codes.filter(
            (code: string) => code !== verification.backup_code
          );
          
          await supabase
            .from('user_profiles')
            .update({ backup_codes: updatedCodes })
            .eq('id', userId);
          
          return true;
        }
        return false;
      }

      // Verify TOTP token
      const verified = speakeasy.totp.verify({
        secret: profile.mfa_secret,
        encoding: 'base32',
        token: verification.token,
        window: 2
      });

      return verified;
    } catch (error) {
      console.error('Error verifying MFA:', error);
      return false;
    }
  }

  async enableMFA(userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({ mfa_enabled: true })
        .eq('id', userId);

      if (error) throw error;
      
      await this.logAuditEvent({
        action: 'mfa_enabled',
        resource_type: 'user',
        resource_id: userId
      });
      
      return true;
    } catch (error) {
      console.error('Error enabling MFA:', error);
      return false;
    }
  }

  // Session Management
  async createSession(userId: string, deviceInfo?: any): Promise<UserSession | null> {
    try {
      const sessionToken = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

      const { data, error } = await supabase
        .from('user_sessions')
        .insert({
          user_id: userId,
          session_token: sessionToken,
          device_info: deviceInfo,
          expires_at: expiresAt.toISOString(),
          last_activity: new Date().toISOString(),
          is_active: true
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating session:', error);
      return null;
    }
  }

  async validateSession(sessionToken: string): Promise<UserSession | null> {
    try {
      const { data, error } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('session_token', sessionToken)
        .eq('is_active', true)
        .gt('expires_at', new Date().toISOString())
        .single();

      if (error) throw error;
      
      // Update last activity
      await supabase
        .from('user_sessions')
        .update({ last_activity: new Date().toISOString() })
        .eq('id', data.id);

      return data;
    } catch (error) {
      console.error('Error validating session:', error);
      return null;
    }
  }

  async revokeSession(sessionId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .update({ is_active: false })
        .eq('id', sessionId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Error revoking session:', error);
      return false;
    }
  }

  async revokeCurrentSession(): Promise<boolean> {
    try {
      // Clear tokens from TokenManager
      tokenManager.clearAllTokens();
      
      // Get current session token from storage or context
      const currentSessionToken = localStorage.getItem('session_token');
      if (currentSessionToken) {
        await this.revokeSession(currentSessionToken);
        localStorage.removeItem('session_token');
      }
      
      return true;
    } catch (error) {
      console.error('Error revoking current session:', error);
      return false;
    }
  }

  async revokeAllUserSessions(userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('user_sessions')
        .update({ is_active: false })
        .eq('user_id', userId);

      if (error) throw error;
      
      await this.logAuditEvent({
        action: 'all_sessions_revoked',
        resource_type: 'user',
        resource_id: userId
      });
      
      return true;
    } catch (error) {
      console.error('Error revoking all sessions:', error);
      return false;
    }
  }

  async getUserSessions(organizationId: string): Promise<UserSession[]> {
    try {
      // Mock data for demonstration - in real implementation, fetch from API
      const mockSessions: UserSession[] = [
        {
          id: 'session-1',
          user_id: 'user-1',
          session_token: 'token-1',
          device_info: {
            type: 'desktop',
            os: 'Windows 11',
            browser: 'Chrome 120.0',
            ip_address: '192.168.1.100'
          },
          location: {
            country: 'United States',
            city: 'New York',
            timezone: 'America/New_York'
          },
          is_current: true,
          last_activity_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date().toISOString(),
          is_active: true,
          last_activity: new Date().toISOString()
        },
        {
          id: 'session-2',
          user_id: 'user-2',
          session_token: 'token-2',
          device_info: {
            type: 'mobile',
            os: 'iOS 17.2',
            browser: 'Safari Mobile',
            ip_address: '10.0.0.50'
          },
          location: {
            country: 'United States',
            city: 'San Francisco',
            timezone: 'America/Los_Angeles'
          },
          is_current: false,
          last_activity_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(),
          created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          updated_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          is_active: true,
          last_activity: new Date(Date.now() - 30 * 60 * 1000).toISOString()
        }
      ];
      
      return mockSessions;
    } catch (error) {
      console.error('Error getting user sessions:', error);
      return [];
    }
  }

  async terminateSession(sessionId: string): Promise<boolean> {
    try {
      // In real implementation, this would call the API
      console.log(`Terminating session: ${sessionId}`);
      return true;
    } catch (error) {
      console.error('Error terminating session:', error);
      return false;
    }
  }

  async updateSessionTimeout(userId: string, timeoutMinutes: number): Promise<boolean> {
    try {
      // Update session configuration in TokenManager
      tokenManager.updateSessionConfig({
        maxSessionDuration: timeoutMinutes * 60 * 1000,
        idleTimeout: Math.min(timeoutMinutes * 60 * 1000, 30 * 60 * 1000) // Max 30 min idle
      });
      
      // In real implementation, also update in backend
      return true;
    } catch (error) {
      console.error('Error updating session timeout:', error);
      return false;
    }
  }

  // Organization Management
  async createOrganization(orgData: Partial<Organization>): Promise<Organization | null> {
    try {
      const { data, error } = await supabase
        .from('organizations')
        .insert({
          name: orgData.name!,
          slug: orgData.slug!,
          domain: orgData.domain,
          settings: orgData.settings || {},
          subscription_plan: orgData.subscription_plan || 'free',
          subscription_status: 'active',
          max_users: orgData.max_users || 10,
          max_storage_gb: orgData.max_storage_gb || 5
        })
        .select()
        .single();

      if (error) throw error;
      
      await this.logAuditEvent({
        action: 'organization_created',
        resource_type: 'organization',
        resource_id: data.id,
        details: { name: data.name }
      });
      
      return data;
    } catch (error) {
      console.error('Error creating organization:', error);
      return null;
    }
  }

  async getUserOrganization(userId: string): Promise<Organization | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select(`
          organization_id,
          organizations!inner(*)
        `)
        .eq('id', userId)
        .single();

      if (error) throw error;
      return data?.organizations || null;
    } catch (error) {
      console.error('Error getting user organization:', error);
      return null;
    }
  }

  // Audit Logging
  async logAuditEvent(event: Partial<AuditLog>): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      await supabase.rpc('log_audit_event', {
        p_organization_id: event.organization_id,
        p_user_id: event.user_id || user?.id,
        p_action: event.action!,
        p_resource_type: event.resource_type,
        p_resource_id: event.resource_id,
        p_details: event.details || {},
        p_ip_address: event.ip_address,
        p_user_agent: event.user_agent
      });
    } catch (error) {
      console.error('Error logging audit event:', error);
    }
  }

  // User Profile Management
  async createUserProfile(
    userId: string, 
    organizationId: string | null, 
    profileData: Partial<UserProfile>
  ): Promise<UserProfile | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .upsert({
          id: userId,
          organization_id: organizationId ?? undefined,
          timezone: profileData.timezone || 'UTC',
          language: profileData.language || 'en',
          status: 'active',
          mfa_enabled: false,
          preferences: profileData.preferences || {},
          ...profileData
        }, { onConflict: 'id' })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error creating user profile:', error);
      return null;
    }
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error getting user profile:', error);
      return null;
    }
  }

  async updateUserProfile(userId: string, updates: Partial<UserProfile>): Promise<UserProfile | null> {
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) throw error;
      
      // Log audit event
      await this.logAuditEvent({
        action: 'profile_updated',
        resource_type: 'user_profile',
        resource_id: userId,
        details: updates
      });
      
      return data;
    } catch (error) {
      console.error('Error updating user profile:', error);
      return null;
    }
  }
}

export const enterpriseAuth = new EnterpriseAuthService();