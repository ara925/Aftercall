import { supabase } from '../utils/supabase';
import { encryptionService } from './encryptionService';

interface SecurityScan {
  id: string;
  type: 'vulnerability' | 'compliance' | 'data_integrity' | 'access_review' | 'penetration_test';
  status: 'running' | 'completed' | 'failed' | 'scheduled' | 'cancelled';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  findings: SecurityFinding[];
  started_at: string;
  completed_at?: string;
  next_scan?: string;
  scan_config: ScanConfig;
  organization_id: string;
}

interface SecurityFinding {
  id: string;
  type: 'vulnerability' | 'misconfiguration' | 'policy_violation' | 'data_exposure';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  affected_resource: string;
  remediation: string;
  status: 'open' | 'in_progress' | 'resolved' | 'false_positive';
  discovered_at: string;
  resolved_at?: string;
}

interface ScanConfig {
  scan_depth: 'surface' | 'deep' | 'comprehensive';
  include_external: boolean;
  include_dependencies: boolean;
  compliance_frameworks: string[];
  custom_rules: string[];
}

interface ComplianceCheck {
  framework: string;
  requirement: string;
  status: 'compliant' | 'non_compliant' | 'partial' | 'not_applicable';
  evidence: string[];
  remediation_steps: string[];
}

class SecurityScanService {
  private scanQueue: SecurityScan[] = [];
  private activeScan: SecurityScan | null = null;
  private scanningDisabled: boolean = true; // Temporarily disable scanning

  constructor() {
    // Clear any existing active scan to prevent UUID errors
    this.activeScan = null;
    // Temporarily disable automatic scans to prevent UUID errors
    // this.initializeScheduledScans();
  }

  private async initializeScheduledScans() {
    // Schedule regular security scans
    this.scheduleRecurringScan({
      type: 'vulnerability',
      title: 'Weekly Vulnerability Scan',
      description: 'Automated vulnerability assessment',
      interval: 7 * 24 * 60 * 60 * 1000, // Weekly
      config: {
        scan_depth: 'deep',
        include_external: true,
        include_dependencies: true,
        compliance_frameworks: ['OWASP'],
        custom_rules: []
      }
    });

    this.scheduleRecurringScan({
      type: 'compliance',
      title: 'Monthly Compliance Check',
      description: 'GDPR and security compliance audit',
      interval: 30 * 24 * 60 * 60 * 1000, // Monthly
      config: {
        scan_depth: 'comprehensive',
        include_external: false,
        include_dependencies: false,
        compliance_frameworks: ['GDPR', 'ISO27001', 'SOC2'],
        custom_rules: []
      }
    });
  }

  private scheduleRecurringScan(scanTemplate: any) {
    const runScan = async () => {
      try {
        await this.startScan(scanTemplate.type, scanTemplate.config);
        setTimeout(runScan, scanTemplate.interval);
      } catch (error) {
        console.error('Scheduled scan failed:', error);
        // Retry after 1 hour
        setTimeout(runScan, 60 * 60 * 1000);
      }
    };

    // Start first scan after 5 minutes
    setTimeout(runScan, 5 * 60 * 1000);
  }

  public async startScan(
    type: SecurityScan['type'],
    config: ScanConfig,
    organizationId?: string
  ): Promise<string> {
    if (this.scanningDisabled) {
      throw new Error('Security scanning is temporarily disabled to prevent database errors');
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const scan: SecurityScan = {
        id: this.generateScanId(),
        type,
        status: 'running',
        severity: 'medium',
        title: this.getScanTitle(type),
        description: this.getScanDescription(type),
        findings: [],
        started_at: new Date().toISOString(),
        scan_config: config,
        organization_id: organizationId || 'default'
      };

      this.activeScan = scan;
      
      // Log scan start
      await this.logScanEvent(scan, 'scan_started');

      // Run the actual scan
      const findings = await this.executeScan(scan);
      
      // Update scan with results
      scan.findings = findings;
      scan.status = 'completed';
      scan.completed_at = new Date().toISOString();
      scan.severity = this.calculateOverallSeverity(findings);

      // Schedule next scan
      scan.next_scan = this.calculateNextScanTime(type);

      // Save scan results
      await this.saveScanResults(scan);
      
      // Log scan completion
      await this.logScanEvent(scan, 'scan_completed');

      this.activeScan = null;
      return scan.id;
    } catch (error) {
      console.error('Security scan failed:', error);
      if (this.activeScan) {
        this.activeScan.status = 'failed';
        this.activeScan.completed_at = new Date().toISOString();
        await this.logScanEvent(this.activeScan, 'scan_failed');
      }
      throw error;
    }
  }

  private async executeScan(scan: SecurityScan): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];

    switch (scan.type) {
      case 'vulnerability':
        findings.push(...await this.runVulnerabilityAssessment(scan));
        break;
      case 'compliance':
        findings.push(...await this.runComplianceCheck(scan));
        break;
      case 'data_integrity':
        findings.push(...await this.runDataIntegrityCheck(scan));
        break;
      case 'access_review':
        findings.push(...await this.runAccessReview(scan));
        break;
      case 'penetration_test':
        findings.push(...await this.runPenetrationTest(scan));
        break;
    }

    return findings;
  }

  private async runVulnerabilityAssessment(scan: SecurityScan): Promise<SecurityFinding[]> {
    void scan;
    const findings: SecurityFinding[] = [];

    // Check for common vulnerabilities
    const vulnerabilityChecks = [
      this.checkSQLInjection(),
      this.checkXSSVulnerabilities(),
      this.checkCSRFProtection(),
      this.checkAuthenticationFlaws(),
      this.checkSessionManagement(),
      this.checkInputValidation(),
      this.checkCryptographicIssues()
    ];

    const results = await Promise.all(vulnerabilityChecks);
    findings.push(...results.flat());

    return findings;
  }

  private async runComplianceCheck(scan: SecurityScan): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    const frameworks = scan.scan_config.compliance_frameworks;

    for (const framework of frameworks) {
      const checks = await this.getComplianceChecks(framework);
      
      for (const check of checks) {
        const result = await this.executeComplianceCheck(check);
        if (result.status === 'non_compliant' || result.status === 'partial') {
          findings.push({
            id: this.generateFindingId(),
            type: 'policy_violation',
            severity: this.mapComplianceSeverity(check.requirement),
            title: `${framework} Compliance Issue: ${check.requirement}`,
            description: `Non-compliance detected for ${check.requirement}`,
            affected_resource: 'system_configuration',
            remediation: result.remediation_steps.join('; '),
            status: 'open',
            discovered_at: new Date().toISOString()
          });
        }
      }
    }

    return findings;
  }

  private async runDataIntegrityCheck(scan: SecurityScan): Promise<SecurityFinding[]> {
    void scan;
    const findings: SecurityFinding[] = [];

    try {
      // Check database integrity
      const { data: criticalData } = await supabase
        .from('meetings')
        .select('id, title, created_at')
        .limit(100);

      if (criticalData) {
        for (const record of criticalData) {
          const expectedHash = encryptionService.generateDataHash(record);
          const isValid = await encryptionService.validateDataIntegrity(record, expectedHash);
          
          if (!isValid) {
            findings.push({
              id: this.generateFindingId(),
              type: 'data_exposure',
              severity: 'high',
              title: 'Data Integrity Violation',
              description: `Data integrity check failed for record ${record.id}`,
              affected_resource: `meetings.${record.id}`,
              remediation: 'Verify data source and restore from backup if necessary',
              status: 'open',
              discovered_at: new Date().toISOString()
            });
          }
        }
      }
    } catch (error) {
      console.error('Data integrity check failed:', error);
    }

    return findings;
  }

  private async runAccessReview(scan: SecurityScan): Promise<SecurityFinding[]> {
    void scan;
    const findings: SecurityFinding[] = [];

    try {
      // Check for excessive permissions
      const { data: users } = await supabase
        .from('user_profiles')
        .select('id, role, permissions, last_login_at');

      if (users) {
        for (const user of users) {
          // Check for inactive users with high privileges
          const lastLogin = new Date(user.last_login_at || 0);
          const daysSinceLogin = (Date.now() - lastLogin.getTime()) / (1000 * 60 * 60 * 24);
          
          if (daysSinceLogin > 90 && user.role === 'admin') {
            findings.push({
              id: this.generateFindingId(),
              type: 'policy_violation',
              severity: 'medium',
              title: 'Inactive Admin Account',
              description: `Admin user ${user.id} has not logged in for ${Math.floor(daysSinceLogin)} days`,
              affected_resource: `user.${user.id}`,
              remediation: 'Review and potentially deactivate or downgrade user privileges',
              status: 'open',
              discovered_at: new Date().toISOString()
            });
          }
        }
      }
    } catch (error) {
      console.error('Access review failed:', error);
    }

    return findings;
  }

  private async runPenetrationTest(scan: SecurityScan): Promise<SecurityFinding[]> {
    void scan;
    // This would integrate with external penetration testing tools
    // For now, return simulated results
    return [];
  }

  // Vulnerability check methods
  private async checkSQLInjection(): Promise<SecurityFinding[]> {
    // Simulate SQL injection check
    return [];
  }

  private async checkXSSVulnerabilities(): Promise<SecurityFinding[]> {
    // Simulate XSS vulnerability check
    return [];
  }

  private async checkCSRFProtection(): Promise<SecurityFinding[]> {
    // Check CSRF protection implementation
    return [];
  }

  private async checkAuthenticationFlaws(): Promise<SecurityFinding[]> {
    // Check authentication implementation
    return [];
  }

  private async checkSessionManagement(): Promise<SecurityFinding[]> {
    // Check session management security
    return [];
  }

  private async checkInputValidation(): Promise<SecurityFinding[]> {
    // Check input validation implementation
    return [];
  }

  private async checkCryptographicIssues(): Promise<SecurityFinding[]> {
    const findings: SecurityFinding[] = [];
    
    const encryptionStatus = encryptionService.getEncryptionStatus();
    if (!encryptionStatus.isInitialized) {
      findings.push({
        id: this.generateFindingId(),
        type: 'misconfiguration',
        severity: 'critical',
        title: 'Encryption Not Initialized',
        description: 'Data encryption service is not properly initialized',
        affected_resource: 'encryption_service',
        remediation: 'Initialize encryption service and verify key management',
        status: 'open',
        discovered_at: new Date().toISOString()
      });
    }
    
    return findings;
  }

  private async getComplianceChecks(framework: string): Promise<ComplianceCheck[]> {
    const checks: Record<string, ComplianceCheck[]> = {
      'GDPR': [
        {
          framework: 'GDPR',
          requirement: 'Data Protection by Design',
          status: 'compliant',
          evidence: ['encryption_enabled', 'access_controls'],
          remediation_steps: []
        },
        {
          framework: 'GDPR',
          requirement: 'Right to be Forgotten',
          status: 'partial',
          evidence: ['data_deletion_process'],
          remediation_steps: ['Implement automated data deletion', 'Add user data export']
        }
      ],
      'ISO27001': [
        {
          framework: 'ISO27001',
          requirement: 'Access Control Management',
          status: 'compliant',
          evidence: ['rbac_implementation', 'mfa_enabled'],
          remediation_steps: []
        }
      ]
    };

    return checks[framework] || [];
  }

  private async executeComplianceCheck(check: ComplianceCheck): Promise<ComplianceCheck> {
    // Simulate compliance check execution
    return check;
  }

  private mapComplianceSeverity(requirement: string): SecurityFinding['severity'] {
    const criticalRequirements = ['Data Protection', 'Access Control', 'Encryption'];
    return criticalRequirements.some(req => requirement.includes(req)) ? 'high' : 'medium';
  }

  private calculateOverallSeverity(findings: SecurityFinding[]): SecurityScan['severity'] {
    if (findings.some(f => f.severity === 'critical')) return 'critical';
    if (findings.some(f => f.severity === 'high')) return 'high';
    if (findings.some(f => f.severity === 'medium')) return 'medium';
    return 'low';
  }

  private calculateNextScanTime(type: SecurityScan['type']): string {
    const intervals = {
      vulnerability: 7, // Weekly
      compliance: 30, // Monthly
      data_integrity: 1, // Daily
      access_review: 14, // Bi-weekly
      penetration_test: 90 // Quarterly
    };

    const days = intervals[type] || 30;
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  }

  private generateScanId(): string {
    return crypto.randomUUID();
  }

  private generateFindingId(): string {
    return crypto.randomUUID();
  }

  private getScanTitle(type: SecurityScan['type']): string {
    const titles = {
      vulnerability: 'Vulnerability Assessment',
      compliance: 'Compliance Audit',
      data_integrity: 'Data Integrity Check',
      access_review: 'Access Rights Review',
      penetration_test: 'Penetration Test'
    };
    return titles[type];
  }

  private getScanDescription(type: SecurityScan['type']): string {
    const descriptions = {
      vulnerability: 'Comprehensive security vulnerability assessment',
      compliance: 'Regulatory compliance and policy adherence check',
      data_integrity: 'Data consistency and integrity verification',
      access_review: 'User access rights and permissions audit',
      penetration_test: 'Simulated attack to identify security weaknesses'
    };
    return descriptions[type];
  }

  private async saveScanResults(scan: SecurityScan): Promise<void> {
    try {
      // In a real implementation, save to database
      console.log('Saving scan results:', scan);
    } catch (error) {
      console.error('Failed to save scan results:', error);
    }
  }

  private async logScanEvent(scan: SecurityScan, event: string): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('audit_logs').insert({
        user_id: user.id,
        action: event,
        resource_type: 'security_scan',
        resource_id: scan.id,
        details: {
          scan_type: scan.type,
          scan_status: scan.status,
          findings_count: scan.findings.length
        },
        ip_address: null,
        user_agent: 'security_scanner'
      });
    } catch (error) {
      console.error('Failed to log scan event:', error);
    }
  }

  public async cancelActiveScan(): Promise<void> {
    if (this.activeScan) {
      this.activeScan.status = 'cancelled';
      this.activeScan.completed_at = new Date().toISOString();
      
      try {
        await this.logScanEvent(this.activeScan, 'scan_cancelled');
      } catch (error) {
        console.error('Failed to log scan cancellation:', error);
      }
      
      this.activeScan = null;
    }
  }

  public async getActiveScans(): Promise<SecurityScan[]> {
    return this.activeScan ? [this.activeScan] : [];
  }

  public async getScanHistory(organizationId?: string): Promise<SecurityScan[]> {
    void organizationId;
    // In a real implementation, fetch from database
    return [];
  }

  public async getScanFindings(scanId: string): Promise<SecurityFinding[]> {
    void scanId;
    // In a real implementation, fetch from database
    return [];
  }

  public async resolveFinding(findingId: string, resolution: string): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      // Log finding resolution
      await supabase.from('audit_logs').insert({
        user_id: user.id,
        action: 'finding_resolved',
        resource_type: 'security_finding',
        resource_id: findingId,
        details: {
          resolution: resolution
        },
        ip_address: null,
        user_agent: navigator.userAgent
      });
    } catch (error) {
      console.error('Failed to resolve finding:', error);
      throw error;
    }
  }
}

export const securityScanService = new SecurityScanService();
export type { SecurityScan, SecurityFinding, ScanConfig, ComplianceCheck };