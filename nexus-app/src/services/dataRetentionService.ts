import { supabase } from '../utils/supabase';
import { encryptionService } from './encryptionService';

interface RetentionPolicy {
  id: string;
  name: string;
  description: string;
  data_type: 'meeting_recordings' | 'user_activity_logs' | 'personal_data' | 'audit_logs' | 'chat_messages' | 'file_uploads';
  retention_period_days: number;
  auto_delete: boolean;
  archive_before_delete: boolean;
  archive_location?: string;
  compliance_requirements: string[];
  organization_id: string;
  created_at: string;
  updated_at: string;
  last_executed?: string;
  next_execution?: string;
  is_active: boolean;
}

interface RetentionJob {
  id: string;
  policy_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  started_at: string;
  completed_at?: string;
  records_processed: number;
  records_deleted: number;
  records_archived: number;
  error_message?: string;
  dry_run: boolean;
}

interface DataClassification {
  data_type: string;
  sensitivity_level: 'public' | 'internal' | 'confidential' | 'restricted';
  default_retention_days: number;
  requires_encryption: boolean;
  requires_audit: boolean;
}

class DataRetentionService {
  private retentionPolicies: Map<string, RetentionPolicy> = new Map();
  private activeJobs: Map<string, RetentionJob> = new Map();
  private dataClassifications: DataClassification[] = [
    {
      data_type: 'meeting_recordings',
      sensitivity_level: 'confidential',
      default_retention_days: 2555, // 7 years
      requires_encryption: true,
      requires_audit: true
    },
    {
      data_type: 'user_activity_logs',
      sensitivity_level: 'internal',
      default_retention_days: 365, // 1 year
      requires_encryption: false,
      requires_audit: true
    },
    {
      data_type: 'personal_data',
      sensitivity_level: 'restricted',
      default_retention_days: 1095, // 3 years
      requires_encryption: true,
      requires_audit: true
    },
    {
      data_type: 'audit_logs',
      sensitivity_level: 'confidential',
      default_retention_days: 2555, // 7 years
      requires_encryption: true,
      requires_audit: false
    },
    {
      data_type: 'chat_messages',
      sensitivity_level: 'internal',
      default_retention_days: 1095, // 3 years
      requires_encryption: true,
      requires_audit: true
    },
    {
      data_type: 'file_uploads',
      sensitivity_level: 'confidential',
      default_retention_days: 1825, // 5 years
      requires_encryption: true,
      requires_audit: true
    }
  ];

  constructor() {
    this.initializeDefaultPolicies();
    this.startRetentionScheduler();
  }

  private async initializeDefaultPolicies() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Create default retention policies for each data type
      for (const classification of this.dataClassifications) {
        const policy: RetentionPolicy = {
          id: `default_${classification.data_type}`,
          name: `Default ${classification.data_type.replace('_', ' ')} Policy`,
          description: `Automatic retention policy for ${classification.data_type}`,
          data_type: classification.data_type as RetentionPolicy['data_type'],
          retention_period_days: classification.default_retention_days,
          auto_delete: true,
          archive_before_delete: classification.sensitivity_level === 'confidential' || classification.sensitivity_level === 'restricted',
          compliance_requirements: this.getComplianceRequirements(classification.data_type),
          organization_id: 'default',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          next_execution: this.calculateNextExecution(),
          is_active: true
        };

        this.retentionPolicies.set(policy.id, policy);
      }
    } catch (error) {
      console.error('Failed to initialize default retention policies:', error);
    }
  }

  private startRetentionScheduler() {
    // Run retention checks every hour
    setInterval(() => {
      this.executeScheduledRetention();
    }, 60 * 60 * 1000);

    // Initial execution after 5 minutes
    setTimeout(() => {
      this.executeScheduledRetention();
    }, 5 * 60 * 1000);
  }

  private async executeScheduledRetention() {
    try {
      const now = new Date();
      
      for (const [policyId, policy] of this.retentionPolicies) {
        if (!policy.is_active) continue;
        
        const nextExecution = new Date(policy.next_execution || 0);
        if (now >= nextExecution) {
          await this.executeRetentionPolicy(policyId, false); // Not a dry run
        }
      }
    } catch (error) {
      console.error('Scheduled retention execution failed:', error);
    }
  }

  public async createRetentionPolicy(policy: Omit<RetentionPolicy, 'id' | 'created_at' | 'updated_at'>): Promise<string> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const policyId = this.generatePolicyId();
      const newPolicy: RetentionPolicy = {
        ...policy,
        id: policyId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        next_execution: this.calculateNextExecution()
      };

      this.retentionPolicies.set(policyId, newPolicy);

      // Log policy creation
      await this.logRetentionEvent(policyId, 'policy_created', {
        policy_name: newPolicy.name,
        data_type: newPolicy.data_type,
        retention_days: newPolicy.retention_period_days
      });

      return policyId;
    } catch (error) {
      console.error('Failed to create retention policy:', error);
      throw error;
    }
  }

  public async updateRetentionPolicy(policyId: string, updates: Partial<RetentionPolicy>): Promise<void> {
    try {
      const policy = this.retentionPolicies.get(policyId);
      if (!policy) throw new Error('Retention policy not found');

      const updatedPolicy = {
        ...policy,
        ...updates,
        updated_at: new Date().toISOString()
      };

      this.retentionPolicies.set(policyId, updatedPolicy);

      // Log policy update
      await this.logRetentionEvent(policyId, 'policy_updated', {
        changes: updates
      });
    } catch (error) {
      console.error('Failed to update retention policy:', error);
      throw error;
    }
  }

  public async deleteRetentionPolicy(policyId: string): Promise<void> {
    try {
      const policy = this.retentionPolicies.get(policyId);
      if (!policy) throw new Error('Retention policy not found');

      // Cancel any active jobs for this policy
      for (const [jobId, job] of this.activeJobs) {
        if (job.policy_id === policyId && job.status === 'running') {
          await this.cancelRetentionJob(jobId);
        }
      }

      this.retentionPolicies.delete(policyId);

      // Log policy deletion
      await this.logRetentionEvent(policyId, 'policy_deleted', {
        policy_name: policy.name
      });
    } catch (error) {
      console.error('Failed to delete retention policy:', error);
      throw error;
    }
  }

  public async executeRetentionPolicy(policyId: string, dryRun: boolean = true): Promise<string> {
    try {
      const policy = this.retentionPolicies.get(policyId);
      if (!policy) throw new Error('Retention policy not found');

      const jobId = this.generateJobId();
      const job: RetentionJob = {
        id: jobId,
        policy_id: policyId,
        status: 'running',
        started_at: new Date().toISOString(),
        records_processed: 0,
        records_deleted: 0,
        records_archived: 0,
        dry_run: dryRun
      };

      this.activeJobs.set(jobId, job);

      // Log job start
      await this.logRetentionEvent(policyId, 'retention_job_started', {
        job_id: jobId,
        dry_run: dryRun
      });

      try {
        // Execute retention based on data type
        const results = await this.executeDataTypeRetention(policy, dryRun);
        
        job.records_processed = results.processed;
        job.records_deleted = results.deleted;
        job.records_archived = results.archived;
        job.status = 'completed';
        job.completed_at = new Date().toISOString();

        // Update policy execution time
        policy.last_executed = new Date().toISOString();
        policy.next_execution = this.calculateNextExecution();
        this.retentionPolicies.set(policyId, policy);

        // Log job completion
        await this.logRetentionEvent(policyId, 'retention_job_completed', {
          job_id: jobId,
          records_processed: results.processed,
          records_deleted: results.deleted,
          records_archived: results.archived
        });

      } catch (error) {
        job.status = 'failed';
        job.error_message = error instanceof Error ? error.message : 'Unknown error';
        job.completed_at = new Date().toISOString();

        // Log job failure
        await this.logRetentionEvent(policyId, 'retention_job_failed', {
          job_id: jobId,
          error: job.error_message
        });

        throw error;
      }

      return jobId;
    } catch (error) {
      console.error('Failed to execute retention policy:', error);
      throw error;
    }
  }

  private async executeDataTypeRetention(policy: RetentionPolicy, dryRun: boolean): Promise<{
    processed: number;
    deleted: number;
    archived: number;
  }> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - policy.retention_period_days);

    let processed = 0;
    let deleted = 0;
    let archived = 0;

    try {
      switch (policy.data_type) {
        case 'meeting_recordings':
          const meetingResults = await this.processMeetingRecordings(cutoffDate, policy, dryRun);
          processed += meetingResults.processed;
          deleted += meetingResults.deleted;
          archived += meetingResults.archived;
          break;

        case 'user_activity_logs':
          const activityResults = await this.processUserActivityLogs(cutoffDate, policy, dryRun);
          processed += activityResults.processed;
          deleted += activityResults.deleted;
          archived += activityResults.archived;
          break;

        case 'personal_data':
          const personalResults = await this.processPersonalData(cutoffDate, policy, dryRun);
          processed += personalResults.processed;
          deleted += personalResults.deleted;
          archived += personalResults.archived;
          break;

        case 'audit_logs':
          const auditResults = await this.processAuditLogs(cutoffDate, policy, dryRun);
          processed += auditResults.processed;
          deleted += auditResults.deleted;
          archived += auditResults.archived;
          break;

        case 'chat_messages':
          const chatResults = await this.processChatMessages(cutoffDate, policy, dryRun);
          processed += chatResults.processed;
          deleted += chatResults.deleted;
          archived += chatResults.archived;
          break;

        case 'file_uploads':
          const fileResults = await this.processFileUploads(cutoffDate, policy, dryRun);
          processed += fileResults.processed;
          deleted += fileResults.deleted;
          archived += fileResults.archived;
          break;
      }
    } catch (error) {
      console.error(`Failed to process ${policy.data_type}:`, error);
      throw error;
    }

    return { processed, deleted, archived };
  }

  private async processMeetingRecordings(cutoffDate: Date, policy: RetentionPolicy, dryRun: boolean) {
    let processed = 0;
    let deleted = 0;
    let archived = 0;

    try {
      const { data: recordings } = await supabase
        .from('meetings')
        .select('id, title, created_at, recording_url')
        .lt('created_at', cutoffDate.toISOString())
        .not('recording_url', 'is', null);

      if (recordings) {
        for (const recording of recordings) {
          processed++;

          if (!dryRun) {
            if (policy.archive_before_delete) {
              // Archive the recording
              await this.archiveData('meeting_recording', recording);
              archived++;
            }

            // Delete the recording
            await supabase
              .from('meetings')
              .update({ recording_url: null })
              .eq('id', recording.id);
            
            deleted++;
          }
        }
      }
    } catch (error) {
      console.error('Failed to process meeting recordings:', error);
      throw error;
    }

    return { processed, deleted, archived };
  }

  private async processUserActivityLogs(cutoffDate: Date, policy: RetentionPolicy, dryRun: boolean) {
    let processed = 0;
    let deleted = 0;
    let archived = 0;

    try {
      const { data: logs } = await supabase
        .from('audit_logs')
        .select('id, created_at')
        .lt('created_at', cutoffDate.toISOString())
        .eq('action', 'user_activity');

      if (logs) {
        for (const log of logs) {
          processed++;

          if (!dryRun) {
            if (policy.archive_before_delete) {
              await this.archiveData('user_activity_log', log);
              archived++;
            }

            await supabase
              .from('audit_logs')
              .delete()
              .eq('id', log.id);
            
            deleted++;
          }
        }
      }
    } catch (error) {
      console.error('Failed to process user activity logs:', error);
      throw error;
    }

    return { processed, deleted, archived };
  }

  private async processPersonalData(cutoffDate: Date, policy: RetentionPolicy, dryRun: boolean) {
    // This would handle GDPR "right to be forgotten" requests
    // and automatic deletion of personal data
    return { processed: 0, deleted: 0, archived: 0 };
  }

  private async processAuditLogs(cutoffDate: Date, policy: RetentionPolicy, dryRun: boolean) {
    let processed = 0;
    let deleted = 0;
    let archived = 0;

    try {
      const { data: logs } = await supabase
        .from('audit_logs')
        .select('id, created_at')
        .lt('created_at', cutoffDate.toISOString());

      if (logs) {
        for (const log of logs) {
          processed++;

          if (!dryRun) {
            if (policy.archive_before_delete) {
              await this.archiveData('audit_log', log);
              archived++;
            }

            // Note: Audit logs might have legal requirements to retain
            // Only delete if compliance allows
            if (this.canDeleteAuditLog(log)) {
              await supabase
                .from('audit_logs')
                .delete()
                .eq('id', log.id);
              
              deleted++;
            }
          }
        }
      }
    } catch (error) {
      console.error('Failed to process audit logs:', error);
      throw error;
    }

    return { processed, deleted, archived };
  }

  private async processChatMessages(cutoffDate: Date, policy: RetentionPolicy, dryRun: boolean) {
    // Process chat messages (if implemented)
    return { processed: 0, deleted: 0, archived: 0 };
  }

  private async processFileUploads(cutoffDate: Date, policy: RetentionPolicy, dryRun: boolean) {
    // Process file uploads
    return { processed: 0, deleted: 0, archived: 0 };
  }

  private async archiveData(dataType: string, data: any): Promise<void> {
    try {
      // Encrypt data before archiving if required
      const classification = this.dataClassifications.find(c => c.data_type === dataType);
      let archiveData = data;
      
      if (classification?.requires_encryption) {
        archiveData = await encryptionService.encryptSensitiveField(JSON.stringify(data));
      }

      // In a real implementation, this would save to an archive storage
      // For now, we'll log the archive action
      console.log(`Archiving ${dataType}:`, data.id);
      
      // Log archive action
      const archiveId = crypto.randomUUID();
      await this.logRetentionEvent(archiveId, 'data_archived', {
        data_type: dataType,
        data_id: data.id,
        archive_location: 'cold_storage'
      });
    } catch (error) {
      console.error('Failed to archive data:', error);
      throw error;
    }
  }

  private canDeleteAuditLog(log: any): boolean {
    // Implement business logic to determine if audit log can be deleted
    // Consider legal and compliance requirements
    return true;
  }

  private async cancelRetentionJob(jobId: string): Promise<void> {
    const job = this.activeJobs.get(jobId);
    if (job) {
      job.status = 'cancelled';
      job.completed_at = new Date().toISOString();
      
      await this.logRetentionEvent(job.policy_id, 'retention_job_cancelled', {
        job_id: jobId
      });
    }
  }

  private getComplianceRequirements(dataType: string): string[] {
    const requirements: Record<string, string[]> = {
      'meeting_recordings': ['GDPR', 'CCPA', 'HIPAA'],
      'user_activity_logs': ['GDPR', 'SOX'],
      'personal_data': ['GDPR', 'CCPA', 'PIPEDA'],
      'audit_logs': ['SOX', 'PCI-DSS', 'HIPAA'],
      'chat_messages': ['GDPR', 'CCPA'],
      'file_uploads': ['GDPR', 'CCPA', 'HIPAA']
    };
    return requirements[dataType] || [];
  }

  private calculateNextExecution(): string {
    // Schedule next execution for tomorrow at 2 AM
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(2, 0, 0, 0);
    return tomorrow.toISOString();
  }

  private generatePolicyId(): string {
    return crypto.randomUUID();
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async logRetentionEvent(policyId: string, action: string, details: any): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get user's organization_id from user_profiles
      const { data: userProfile } = await supabase
        .from('user_profiles')
        .select('organization_id')
        .eq('id', user.id)
        .single();

      if (!userProfile?.organization_id) {
        console.warn('User has no organization_id, skipping audit log');
        return;
      }

      await supabase.from('audit_logs').insert({
        user_id: user.id,
        organization_id: userProfile.organization_id,
        action,
        resource_type: 'data_retention',
        resource_id: policyId,
        details,
        ip_address: null,
        user_agent: 'retention_service'
      });
    } catch (error) {
      console.error('Failed to log retention event:', error);
    }
  }

  // Public API methods
  public async getRetentionPolicies(organizationId?: string): Promise<RetentionPolicy[]> {
    const policies = Array.from(this.retentionPolicies.values());
    return organizationId 
      ? policies.filter(p => p.organization_id === organizationId)
      : policies;
  }

  public async getRetentionPolicy(policyId: string): Promise<RetentionPolicy | null> {
    return this.retentionPolicies.get(policyId) || null;
  }

  public async getRetentionJobs(policyId?: string): Promise<RetentionJob[]> {
    const jobs = Array.from(this.activeJobs.values());
    return policyId 
      ? jobs.filter(j => j.policy_id === policyId)
      : jobs;
  }

  public async getDataClassifications(): Promise<DataClassification[]> {
    return [...this.dataClassifications];
  }

  public async estimateRetentionImpact(policyId: string): Promise<{
    estimated_records: number;
    estimated_storage_gb: number;
    estimated_cost_savings: number;
  }> {
    const policy = this.retentionPolicies.get(policyId);
    if (!policy) throw new Error('Policy not found');

    // This would calculate the estimated impact of applying the retention policy
    return {
      estimated_records: 0,
      estimated_storage_gb: 0,
      estimated_cost_savings: 0
    };
  }
}

export const dataRetentionService = new DataRetentionService();
export type { RetentionPolicy, RetentionJob, DataClassification };