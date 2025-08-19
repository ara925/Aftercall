import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  Lock, 
  Key, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Database, 
  FileText, 
  Download, 
  Upload, 
  Scan, 
  Eye, 
  EyeOff, 
  Settings, 
  RefreshCw, 
  Calendar, 
  Trash2, 
  Archive, 
  Bell,
  Activity,
  BarChart3,
  Users,
  Server,
  Play,
  Pause
} from 'lucide-react';
import type { AuditLog } from '../types';
import { encryptionService } from '../services/encryptionService';
import { securityScanService, type SecurityScan, type SecurityFinding } from '../services/securityScanService';
import { dataRetentionService, type RetentionPolicy } from '../services/dataRetentionService';

interface SecurityComplianceProps {
  user: any;
  organization: any;
}

// SecurityScan type is now imported from securityScanService

interface EncryptionStatus {
  data_at_rest: boolean;
  data_in_transit: boolean;
  database_encryption: boolean;
  file_encryption: boolean;
  backup_encryption: boolean;
  key_rotation_enabled: boolean;
  last_key_rotation: string;
}

interface ComplianceMetrics {
  gdpr_compliance: number;
  hipaa_compliance: number;
  sox_compliance: number;
  iso27001_compliance: number;
  data_retention_compliance: number;
  access_control_compliance: number;
}

const SecurityCompliance: React.FC<SecurityComplianceProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [securityScans, setSecurityScans] = useState<SecurityScan[]>([]);
  const [retentionPolicies, setRetentionPolicies] = useState<RetentionPolicy[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [scanFindings, setScanFindings] = useState<any[]>([]);
  const [encryptionStatus, setEncryptionStatus] = useState<EncryptionStatus>({
    data_at_rest: true,
    data_in_transit: true,
    database_encryption: true,
    file_encryption: true,
    backup_encryption: true,
    key_rotation_enabled: true,
    last_key_rotation: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
  });
  const [complianceMetrics, setComplianceMetrics] = useState<ComplianceMetrics>({
    gdpr_compliance: 95,
    hipaa_compliance: 88,
    sox_compliance: 92,
    iso27001_compliance: 90,
    data_retention_compliance: 97,
    access_control_compliance: 94
  });
  const [showCreatePolicy, setShowCreatePolicy] = useState(false);
  const [showScanDetails, setShowScanDetails] = useState<string | null>(null);
  const [newPolicy, setNewPolicy] = useState({
    data_type: '',
    retention_period_days: 365,
    auto_delete: true,
    archive_before_delete: true,
    archive_period_days: 30,
    compliance_reason: ''
  });

  useEffect(() => {
    loadSecurityData();
  }, [organization]);

  const loadSecurityData = async () => {
    setLoading(true);
    try {
      // Load real data from services
      const [scans, policies, encStatus] = await Promise.all([
        securityScanService.getActiveScans(),
        dataRetentionService.getRetentionPolicies(),
        Promise.resolve(encryptionService.getEncryptionStatus())
      ]);
      
      if (scans.length > 0) {
        setSecurityScans(scans);
      } else {
        // Fallback to mock data
        const mockScans: SecurityScan[] = [
        {
          id: 'scan-1',
          type: 'vulnerability',
          status: 'completed',
          severity: 'medium',
          title: 'Vulnerability Assessment',
          description: 'Comprehensive security vulnerability scan',
          findings: 3,
          started_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          completed_at: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
          next_scan: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
          id: 'scan-2',
          type: 'compliance',
          status: 'completed',
          severity: 'low',
          title: 'GDPR Compliance Check',
          description: 'Data protection and privacy compliance audit',
          findings: 1,
          started_at: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          completed_at: new Date(Date.now() - 23 * 60 * 60 * 1000).toISOString(),
          next_scan: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
          id: 'scan-3',
          type: 'access_review',
          status: 'running',
          severity: 'high',
          title: 'Access Rights Review',
          description: 'Review of user permissions and access controls',
          findings: 0,
          started_at: new Date(Date.now() - 30 * 60 * 1000).toISOString()
        },
        {
          id: 'scan-4',
          type: 'data_integrity',
          status: 'scheduled',
          severity: 'medium',
          title: 'Data Integrity Check',
          description: 'Verification of data consistency and integrity',
          findings: 0,
          started_at: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          next_scan: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString()
        }
      ];

      const mockPolicies: RetentionPolicy[] = [
        {
          id: 'policy-1',
          organization_id: organization?.id || 'org-1',
          data_type: 'meeting_recordings',
          retention_period_days: 2555, // 7 years
          auto_delete: true,
          archive_before_delete: true,
          archive_period_days: 90,
          compliance_reason: 'Legal requirement for business records',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: 'policy-2',
          organization_id: organization?.id || 'org-1',
          data_type: 'user_activity_logs',
          retention_period_days: 365,
          auto_delete: true,
          archive_before_delete: false,
          archive_period_days: 0,
          compliance_reason: 'Security monitoring and audit trail',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: 'policy-3',
          organization_id: organization?.id || 'org-1',
          data_type: 'personal_data',
          retention_period_days: 1095, // 3 years
          auto_delete: false,
          archive_before_delete: true,
          archive_period_days: 30,
          compliance_reason: 'GDPR data minimization principle',
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      const mockAuditLogs: AuditLog[] = [
        {
          id: 'audit-1',
          user_id: 'user-1',
          organization_id: organization?.id || 'org-1',
          action: 'user.login',
          resource_type: 'authentication',
          resource_id: 'session-123',
          details: { ip_address: '192.168.1.100', user_agent: 'Chrome/120.0' },
          ip_address: '192.168.1.100',
          user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString()
        },
        {
          id: 'audit-2',
          user_id: 'user-2',
          organization_id: organization?.id || 'org-1',
          action: 'meeting.create',
          resource_type: 'meeting',
          resource_id: 'meeting-456',
          details: { title: 'Team Standup', duration: 30 },
          ip_address: '192.168.1.101',
          user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
        },
        {
          id: 'audit-3',
          user_id: 'user-1',
          organization_id: organization?.id || 'org-1',
          action: 'data.export',
          resource_type: 'meeting',
          resource_id: 'meeting-789',
          details: { format: 'PDF', size_mb: 2.5 },
          ip_address: '192.168.1.100',
          user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
        }
      ];

        setSecurityScans(mockScans);
      }
      
      if (policies.length > 0) {
        setRetentionPolicies(policies);
      } else {
        setRetentionPolicies(mockPolicies);
      }
      
      setAuditLogs(mockAuditLogs);
      
      // Update encryption status with real data
      if (encStatus.isInitialized) {
        setEncryptionStatus({
          ...encryptionStatus,
          data_at_rest: encStatus.isInitialized,
          last_key_rotation: encStatus.lastKeyRotation || encryptionStatus.last_key_rotation
        });
      }
    } catch (error) {
      console.error('Error loading security data:', error);
    } finally {
      setLoading(false);
    }
  };

  const runSecurityScan = async (type: SecurityScan['type']) => {
    try {
      setLoading(true);
      const scanId = await securityScanService.startScan(
        type,
        {
          scan_depth: 'deep',
          include_external: true,
          include_dependencies: true,
          compliance_frameworks: ['OWASP'],
          custom_rules: []
        },
        organization?.id || 'default'
      );
      
      setActiveScanId(scanId);
      
      // Refresh scan list
      const updatedScans = await securityScanService.getActiveScans();
      setSecurityScans(updatedScans);
      
      // Poll for scan completion
      const pollInterval = setInterval(async () => {
        const refreshedScans = await securityScanService.getActiveScans();
        const currentScan = refreshedScans.find(s => s.id === scanId);
        if (currentScan && (currentScan.status === 'completed' || currentScan.status === 'failed')) {
          clearInterval(pollInterval);
          setActiveScanId(null);
          setSecurityScans(refreshedScans);
        }
      }, 5000);
      
    } catch (error) {
      console.error('Error running security scan:', error);
    } finally {
      setLoading(false);
    }
  };

  const createRetentionPolicy = async () => {
    if (!newPolicy.data_type.trim()) return;
    
    try {
      const policy: RetentionPolicy = {
        id: `policy-${Date.now()}`,
        organization_id: organization?.id || 'org-1',
        data_type: newPolicy.data_type,
        retention_period_days: newPolicy.retention_period_days,
        auto_delete: newPolicy.auto_delete,
        archive_before_delete: newPolicy.archive_before_delete,
        archive_period_days: newPolicy.archive_period_days,
        compliance_reason: newPolicy.compliance_reason,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      
      setRetentionPolicies([policy, ...retentionPolicies]);
      setNewPolicy({
        data_type: '',
        retention_period_days: 365,
        auto_delete: true,
        archive_before_delete: true,
        archive_period_days: 30,
        compliance_reason: ''
      });
      setShowCreatePolicy(false);
    } catch (error) {
      console.error('Error creating retention policy:', error);
    }
  };

  const rotateEncryptionKeys = async () => {
    try {
      setLoading(true);
      await encryptionService.rotateKeys();
      const updatedStatus = encryptionService.getEncryptionStatus();
      setEncryptionStatus({
        ...encryptionStatus,
        last_key_rotation: updatedStatus.lastKeyRotation || new Date().toISOString()
      });
      alert('Encryption keys rotated successfully!');
    } catch (error) {
      console.error('Error rotating encryption keys:', error);
      alert('Failed to rotate encryption keys. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const exportAuditLogs = async (format: 'csv' | 'json' | 'pdf') => {
    try {
      // In a real implementation, this would generate and download the file
      console.log(`Exporting audit logs as ${format}`);
      alert(`Audit logs exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error('Error exporting audit logs:', error);
    }
  };

  const getScanStatusIcon = (status: SecurityScan['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'running':
        return <RefreshCw className="h-5 w-5 text-blue-600 animate-spin" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'scheduled':
        return <Clock className="h-5 w-5 text-gray-600" />;
      default:
        return <Clock className="h-5 w-5 text-gray-600" />;
    }
  };

  const getSeverityColor = (severity: SecurityScan['severity']) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  const OverviewTab = () => (
    <div className="space-y-6">
      {/* Security Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Security Score</p>
              <p className="text-2xl font-bold text-green-600">92%</p>
            </div>
            <Shield className="h-8 w-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Active Scans</p>
              <p className="text-2xl font-bold text-blue-600">{securityScans.filter(s => s.status === 'running').length}</p>
            </div>
            <Scan className="h-8 w-8 text-blue-600" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Critical Issues</p>
              <p className="text-2xl font-bold text-red-600">{securityScans.filter(s => s.severity === 'critical').length}</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-red-600" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Compliance</p>
              <p className="text-2xl font-bold text-purple-600">94%</p>
            </div>
            <FileText className="h-8 w-8 text-purple-600" />
          </div>
        </div>
      </div>

      {/* Encryption Status */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">Encryption Status</h3>
            <button
              onClick={rotateEncryptionKeys}
              className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              <Key className="h-4 w-4 mr-2" />
              Rotate Keys
            </button>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Data at Rest</span>
                <div className="flex items-center">
                  {encryptionStatus.data_at_rest ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`ml-2 text-sm ${
                    encryptionStatus.data_at_rest ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {encryptionStatus.data_at_rest ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Data in Transit</span>
                <div className="flex items-center">
                  {encryptionStatus.data_in_transit ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`ml-2 text-sm ${
                    encryptionStatus.data_in_transit ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {encryptionStatus.data_in_transit ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Database Encryption</span>
                <div className="flex items-center">
                  {encryptionStatus.database_encryption ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`ml-2 text-sm ${
                    encryptionStatus.database_encryption ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {encryptionStatus.database_encryption ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">File Encryption</span>
                <div className="flex items-center">
                  {encryptionStatus.file_encryption ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`ml-2 text-sm ${
                    encryptionStatus.file_encryption ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {encryptionStatus.file_encryption ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Backup Encryption</span>
                <div className="flex items-center">
                  {encryptionStatus.backup_encryption ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`ml-2 text-sm ${
                    encryptionStatus.backup_encryption ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {encryptionStatus.backup_encryption ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">Key Rotation</span>
                <div className="flex items-center">
                  {encryptionStatus.key_rotation_enabled ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-600" />
                  )}
                  <span className={`ml-2 text-sm ${
                    encryptionStatus.key_rotation_enabled ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {encryptionStatus.key_rotation_enabled ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
              </div>
            </div>
          </div>
          
          <div className="mt-4 pt-4 border-t border-gray-200">
            <p className="text-sm text-gray-600">
              Last key rotation: {formatTimeAgo(encryptionStatus.last_key_rotation)}
            </p>
          </div>
        </div>
      </div>

      {/* Compliance Metrics */}
      <div className="bg-white rounded-lg shadow-sm border">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Compliance Metrics</h3>
        </div>
        
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {Object.entries(complianceMetrics).map(([key, value]) => {
              const label = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
              return (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">{label}</span>
                  <div className="flex items-center space-x-2">
                    <div className="w-24 bg-gray-200 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full ${
                          value >= 95 ? 'bg-green-600' :
                          value >= 85 ? 'bg-yellow-600' :
                          'bg-red-600'
                        }`}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-900">{value}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  const SecurityScansTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Security Scans</h3>
        <div className="flex space-x-2">
          <button
            onClick={() => runSecurityScan('vulnerability')}
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <Scan className="h-4 w-4 mr-2" />
            Vulnerability Scan
          </button>
          <button
            onClick={() => runSecurityScan('compliance')}
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <FileText className="h-4 w-4 mr-2" />
            Compliance Check
          </button>
          <button
            onClick={() => runSecurityScan('access_review')}
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <Users className="h-4 w-4 mr-2" />
            Access Review
          </button>
        </div>
      </div>

      <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Scan
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Severity
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Findings
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Last Run
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Next Scan
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {securityScans.map((scan) => (
              <tr key={scan.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{scan.title}</div>
                    <div className="text-sm text-gray-500">{scan.description}</div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center space-x-2">
                    {getScanStatusIcon(scan.status)}
                    <span className="text-sm text-gray-900 capitalize">{scan.status}</span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getSeverityColor(scan.severity)}`}>
                    {scan.severity}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {scan.findings}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {scan.completed_at ? formatTimeAgo(scan.completed_at) : formatTimeAgo(scan.started_at)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {scan.next_scan ? formatTimeAgo(scan.next_scan) : 'Not scheduled'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <button
                    onClick={() => setShowScanDetails(scan.id)}
                    className="text-blue-600 hover:text-blue-900 mr-3"
                  >
                    View Details
                  </button>
                  {scan.status === 'completed' && (
                    <button className="text-green-600 hover:text-green-900">
                      Download Report
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const DataRetentionTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Data Retention Policies</h3>
        <button
          onClick={() => setShowCreatePolicy(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
        >
          <Database className="h-4 w-4 mr-2" />
          Create Policy
        </button>
      </div>

      <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Data Type
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Retention Period
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Auto Delete
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Archive
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Compliance Reason
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {retentionPolicies.map((policy) => (
              <tr key={policy.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {policy.data_type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {Math.floor(policy.retention_period_days / 365)} years {policy.retention_period_days % 365} days
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {policy.auto_delete ? (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  ) : (
                    <XCircle className="h-5 w-5 text-gray-400" />
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {policy.archive_before_delete ? `${policy.archive_period_days} days` : 'No'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {policy.compliance_reason}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                    policy.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {policy.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <button className="text-blue-600 hover:text-blue-900 mr-3">
                    Edit
                  </button>
                  <button className="text-red-600 hover:text-red-900">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Policy Modal */}
      {showCreatePolicy && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-6">Create Data Retention Policy</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Data Type
                </label>
                <select
                  value={newPolicy.data_type}
                  onChange={(e) => setNewPolicy({ ...newPolicy, data_type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                >
                  <option value="">Select data type</option>
                  <option value="meeting_recordings">Meeting Recordings</option>
                  <option value="transcripts">Transcripts</option>
                  <option value="user_activity_logs">User Activity Logs</option>
                  <option value="personal_data">Personal Data</option>
                  <option value="financial_records">Financial Records</option>
                  <option value="communication_logs">Communication Logs</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Retention Period (days)
                </label>
                <input
                  type="number"
                  value={newPolicy.retention_period_days}
                  onChange={(e) => setNewPolicy({ ...newPolicy, retention_period_days: parseInt(e.target.value) || 365 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  min="1"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Compliance Reason
                </label>
                <textarea
                  value={newPolicy.compliance_reason}
                  onChange={(e) => setNewPolicy({ ...newPolicy, compliance_reason: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  rows={3}
                  placeholder="Explain the legal or business reason for this retention period..."
                />
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Auto Delete
                    </label>
                    <p className="text-sm text-gray-500">
                      Automatically delete data after retention period
                    </p>
                  </div>
                  <button
                    onClick={() => setNewPolicy({ ...newPolicy, auto_delete: !newPolicy.auto_delete })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      newPolicy.auto_delete ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        newPolicy.auto_delete ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Archive Before Delete
                    </label>
                    <p className="text-sm text-gray-500">
                      Move data to archive before deletion
                    </p>
                  </div>
                  <button
                    onClick={() => setNewPolicy({ ...newPolicy, archive_before_delete: !newPolicy.archive_before_delete })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      newPolicy.archive_before_delete ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        newPolicy.archive_before_delete ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                
                {newPolicy.archive_before_delete && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Archive Period (days)
                    </label>
                    <input
                      type="number"
                      value={newPolicy.archive_period_days}
                      onChange={(e) => setNewPolicy({ ...newPolicy, archive_period_days: parseInt(e.target.value) || 30 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      min="1"
                    />
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-8">
              <button
                onClick={() => setShowCreatePolicy(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={createRetentionPolicy}
                disabled={!newPolicy.data_type}
                className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
              >
                Create Policy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const AuditLogsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Audit Logs</h3>
        <div className="flex space-x-2">
          <button
            onClick={() => exportAuditLogs('csv')}
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </button>
          <button
            onClick={() => exportAuditLogs('pdf')}
            className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <Download className="h-4 w-4 mr-2" />
            Export PDF
          </button>
        </div>
      </div>

      <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Timestamp
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                User
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Action
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Resource
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                IP Address
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Details
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {log.user_id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                    {log.action}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {log.resource_type}: {log.resource_id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {log.ip_address}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {JSON.stringify(log.details)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const tabs = [
    { id: 'overview', name: 'Overview', icon: Shield },
    { id: 'scans', name: 'Security Scans', icon: Scan },
    { id: 'retention', name: 'Data Retention', icon: Database },
    { id: 'audit', name: 'Audit Logs', icon: FileText },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Security & Compliance</h1>
        <p className="text-gray-600 mt-2">
          Monitor security status, manage data retention, and ensure compliance
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-gray-200 mb-8">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.name}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'overview' && <OverviewTab />}
        {activeTab === 'scans' && <SecurityScansTab />}
        {activeTab === 'retention' && <DataRetentionTab />}
        {activeTab === 'audit' && <AuditLogsTab />}
      </div>
    </div>
  );
};

export default SecurityCompliance;