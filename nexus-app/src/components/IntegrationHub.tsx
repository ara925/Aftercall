import React, { useState, useEffect } from 'react';
import {
  Plug,
  Settings,
  Check,
  X,
  AlertTriangle,
  RefreshCw,
  Plus,
  Search,
  Filter,
  Eye,
  EyeOff,
  Edit,
  Trash2,
  Copy,
  ExternalLink,
  Key,
  Shield,
  Clock,
  Activity,
  BarChart3,
  Zap,
  Globe,
  Database,
  Mail,
  MessageSquare,
  Calendar,
  FileText,
  Users,
  Building,
  CreditCard,
  Smartphone,
  Monitor,
  Cloud,
  Server,
  Code,
  Webhook,
  Link,
  Download,
  Upload,
  // Sync, // Removed - not available in this version of lucide-react
  PlayCircle,
  PauseCircle,
  StopCircle,
  RotateCcw,
  CheckCircle,
  XCircle,
  AlertCircle,
  Info,
  ChevronRight,
  ChevronDown,
  MoreHorizontal
} from 'lucide-react';

interface IntegrationHubProps {
  user: any;
  organization: any;
}

interface Integration {
  id: string;
  name: string;
  description: string;
  category: string;
  provider: string;
  icon: string;
  status: 'connected' | 'disconnected' | 'error' | 'pending';
  version: string;
  last_sync: string;
  sync_frequency: string;
  data_types: string[];
  permissions: string[];
  webhook_url?: string;
  api_key?: string;
  config: Record<string, any>;
  usage_stats: {
    requests_today: number;
    requests_month: number;
    data_synced: number;
    errors: number;
  };
  created_at: string;
  updated_at: string;
}

interface AvailableIntegration {
  id: string;
  name: string;
  description: string;
  category: string;
  provider: string;
  icon: string;
  features: string[];
  pricing: string;
  setup_complexity: 'easy' | 'medium' | 'advanced';
  documentation_url: string;
  is_premium: boolean;
}

interface SyncLog {
  id: string;
  integration_id: string;
  status: 'success' | 'error' | 'warning';
  message: string;
  records_processed: number;
  duration: number;
  timestamp: string;
  error_details?: string;
}

const IntegrationHub: React.FC<IntegrationHubProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('connected');
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [availableIntegrations, setAvailableIntegrations] = useState<AvailableIntegration[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showApiKeys, setShowApiKeys] = useState<Set<string>>(new Set());
  const [expandedIntegrations, setExpandedIntegrations] = useState<Set<string>>(new Set());
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);

  const categories = [
    { value: 'all', label: 'All Categories' },
    { value: 'communication', label: 'Communication' },
    { value: 'productivity', label: 'Productivity' },
    { value: 'analytics', label: 'Analytics' },
    { value: 'storage', label: 'Storage' },
    { value: 'crm', label: 'CRM' },
    { value: 'finance', label: 'Finance' },
    { value: 'hr', label: 'Human Resources' },
    { value: 'development', label: 'Development' },
    { value: 'marketing', label: 'Marketing' }
  ];

  useEffect(() => {
    loadIntegrations();
    loadAvailableIntegrations();
    loadSyncLogs();
  }, []);

  const loadIntegrations = async () => {
    setLoading(true);
    try {
      // Mock data - replace with actual API calls
      const mockIntegrations: Integration[] = [
        {
          id: '1',
          name: 'Slack',
          description: 'Team communication and collaboration platform',
          category: 'communication',
          provider: 'Slack Technologies',
          icon: 'slack',
          status: 'connected',
          version: '2.1.0',
          last_sync: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          sync_frequency: 'real-time',
          data_types: ['messages', 'channels', 'users', 'files'],
          permissions: ['read_messages', 'send_messages', 'manage_channels'],
          webhook_url: 'https://hooks.slack.com/services/...',
          api_key: 'xoxb-1234567890-abcdefghijk',
          config: {
            workspace: 'nexus-team',
            default_channel: '#general',
            notification_types: ['mentions', 'direct_messages']
          },
          usage_stats: {
            requests_today: 1250,
            requests_month: 45000,
            data_synced: 2800,
            errors: 2
          },
          created_at: '2024-01-10T10:00:00Z',
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          name: 'Google Calendar',
          description: 'Calendar and scheduling integration',
          category: 'productivity',
          provider: 'Google',
          icon: 'calendar',
          status: 'connected',
          version: '3.0.1',
          last_sync: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
          sync_frequency: 'every 15 minutes',
          data_types: ['events', 'calendars', 'attendees'],
          permissions: ['read_calendar', 'write_calendar'],
          config: {
            calendar_ids: ['primary', 'work@company.com'],
            sync_direction: 'bidirectional',
            conflict_resolution: 'manual'
          },
          usage_stats: {
            requests_today: 480,
            requests_month: 12000,
            data_synced: 156,
            errors: 0
          },
          created_at: '2024-01-08T14:30:00Z',
          updated_at: new Date().toISOString()
        },
        {
          id: '3',
          name: 'Salesforce',
          description: 'Customer relationship management platform',
          category: 'crm',
          provider: 'Salesforce',
          icon: 'building',
          status: 'error',
          version: '1.5.2',
          last_sync: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          sync_frequency: 'hourly',
          data_types: ['contacts', 'leads', 'opportunities', 'accounts'],
          permissions: ['read_contacts', 'write_contacts', 'read_leads'],
          config: {
            instance_url: 'https://company.salesforce.com',
            api_version: '58.0',
            sandbox: false
          },
          usage_stats: {
            requests_today: 0,
            requests_month: 8500,
            data_synced: 0,
            errors: 15
          },
          created_at: '2024-01-05T09:15:00Z',
          updated_at: new Date().toISOString()
        }
      ];
      setIntegrations(mockIntegrations);
    } catch (error) {
      console.error('Error loading integrations:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAvailableIntegrations = async () => {
    try {
      // Mock data - replace with actual API calls
      const mockAvailable: AvailableIntegration[] = [
        {
          id: 'microsoft-teams',
          name: 'Microsoft Teams',
          description: 'Collaborate with your team using Microsoft Teams integration',
          category: 'communication',
          provider: 'Microsoft',
          icon: 'message-square',
          features: ['Chat sync', 'Meeting integration', 'File sharing', 'Presence status'],
          pricing: 'Free',
          setup_complexity: 'easy',
          documentation_url: 'https://docs.microsoft.com/teams',
          is_premium: false
        },
        {
          id: 'jira',
          name: 'Jira',
          description: 'Project management and issue tracking',
          category: 'productivity',
          provider: 'Atlassian',
          icon: 'code',
          features: ['Issue sync', 'Project tracking', 'Sprint management', 'Custom fields'],
          pricing: 'Premium',
          setup_complexity: 'medium',
          documentation_url: 'https://developer.atlassian.com/cloud/jira',
          is_premium: true
        },
        {
          id: 'hubspot',
          name: 'HubSpot',
          description: 'Marketing, sales, and customer service platform',
          category: 'crm',
          provider: 'HubSpot',
          icon: 'users',
          features: ['Contact sync', 'Deal tracking', 'Email marketing', 'Analytics'],
          pricing: 'Free tier available',
          setup_complexity: 'medium',
          documentation_url: 'https://developers.hubspot.com',
          is_premium: false
        },
        {
          id: 'stripe',
          name: 'Stripe',
          description: 'Payment processing and financial data',
          category: 'finance',
          provider: 'Stripe',
          icon: 'credit-card',
          features: ['Payment tracking', 'Invoice sync', 'Customer data', 'Revenue analytics'],
          pricing: 'Transaction fees apply',
          setup_complexity: 'advanced',
          documentation_url: 'https://stripe.com/docs',
          is_premium: true
        },
        {
          id: 'github',
          name: 'GitHub',
          description: 'Code repository and development workflow',
          category: 'development',
          provider: 'GitHub',
          icon: 'code',
          features: ['Repository sync', 'Issue tracking', 'Pull requests', 'Actions integration'],
          pricing: 'Free',
          setup_complexity: 'easy',
          documentation_url: 'https://docs.github.com',
          is_premium: false
        }
      ];
      setAvailableIntegrations(mockAvailable);
    } catch (error) {
      console.error('Error loading available integrations:', error);
    }
  };

  const loadSyncLogs = async () => {
    try {
      // Mock data - replace with actual API calls
      const mockLogs: SyncLog[] = [
        {
          id: '1',
          integration_id: '1',
          status: 'success',
          message: 'Successfully synced 45 messages from #general channel',
          records_processed: 45,
          duration: 1200,
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
        },
        {
          id: '2',
          integration_id: '2',
          status: 'success',
          message: 'Calendar events synchronized successfully',
          records_processed: 12,
          duration: 800,
          timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString()
        },
        {
          id: '3',
          integration_id: '3',
          status: 'error',
          message: 'Authentication failed - token expired',
          records_processed: 0,
          duration: 0,
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          error_details: 'OAuth token has expired. Please re-authenticate the integration.'
        }
      ];
      setSyncLogs(mockLogs);
    } catch (error) {
      console.error('Error loading sync logs:', error);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected': return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'disconnected': return <XCircle className="h-5 w-5 text-gray-400" />;
      case 'error': return <AlertCircle className="h-5 w-5 text-red-600" />;
      case 'pending': return <Clock className="h-5 w-5 text-yellow-600" />;
      default: return <Info className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected': return 'bg-green-100 text-green-800';
      case 'disconnected': return 'bg-gray-100 text-gray-800';
      case 'error': return 'bg-red-100 text-red-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'communication': return MessageSquare;
      case 'productivity': return Calendar;
      case 'analytics': return BarChart3;
      case 'storage': return Database;
      case 'crm': return Users;
      case 'finance': return CreditCard;
      case 'hr': return Building;
      case 'development': return Code;
      case 'marketing': return Globe;
      default: return Plug;
    }
  };

  const toggleApiKeyVisibility = (integrationId: string) => {
    const newVisible = new Set(showApiKeys);
    if (newVisible.has(integrationId)) {
      newVisible.delete(integrationId);
    } else {
      newVisible.add(integrationId);
    }
    setShowApiKeys(newVisible);
  };

  const toggleIntegrationExpansion = (integrationId: string) => {
    const newExpanded = new Set(expandedIntegrations);
    if (newExpanded.has(integrationId)) {
      newExpanded.delete(integrationId);
    } else {
      newExpanded.add(integrationId);
    }
    setExpandedIntegrations(newExpanded);
  };

  const handleSync = async (integrationId: string) => {
    try {
      // Mock sync operation
      console.log('Syncing integration:', integrationId);
      // Update integration status
      setIntegrations(prev => prev.map(int => 
        int.id === integrationId 
          ? { ...int, last_sync: new Date().toISOString() }
          : int
      ));
    } catch (error) {
      console.error('Error syncing integration:', error);
    }
  };

  const handleDisconnect = async (integrationId: string) => {
    try {
      // Mock disconnect operation
      console.log('Disconnecting integration:', integrationId);
      setIntegrations(prev => prev.map(int => 
        int.id === integrationId 
          ? { ...int, status: 'disconnected' as const }
          : int
      ));
    } catch (error) {
      console.error('Error disconnecting integration:', error);
    }
  };

  const filteredIntegrations = integrations.filter(integration => {
    const matchesSearch = integration.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         integration.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || integration.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const filteredAvailable = availableIntegrations.filter(integration => {
    const matchesSearch = integration.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         integration.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || integration.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const ConnectedTab = () => (
    <div className="space-y-6">
      {filteredIntegrations.map((integration) => {
        const isExpanded = expandedIntegrations.has(integration.id);
        const isApiKeyVisible = showApiKeys.has(integration.id);
        const CategoryIcon = getCategoryIcon(integration.category);
        
        return (
          <div key={integration.id} className="bg-white border rounded-lg overflow-hidden">
            <div className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-4">
                  <div className="flex-shrink-0">
                    <CategoryIcon className="h-8 w-8 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h3 className="text-lg font-medium text-gray-900">{integration.name}</h3>
                      {getStatusIcon(integration.status)}
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getStatusColor(integration.status)}`}>
                        {integration.status.toUpperCase()}
                      </span>
                      <span className="text-sm text-gray-500">v{integration.version}</span>
                    </div>
                    <p className="text-gray-600 mb-3">{integration.description}</p>
                    <div className="flex items-center space-x-6 text-sm text-gray-500">
                      <span>Last sync: {new Date(integration.last_sync).toLocaleString()}</span>
                      <span>Frequency: {integration.sync_frequency}</span>
                      <span>Provider: {integration.provider}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleSync(integration.id)}
                    className="p-2 text-gray-400 hover:text-gray-600"
                    title="Sync now"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setSelectedIntegration(integration)}
                    className="p-2 text-gray-400 hover:text-gray-600"
                    title="Configure"
                  >
                    <Settings className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleIntegrationExpansion(integration.id)}
                    className="p-2 text-gray-400 hover:text-gray-600"
                  >
                    {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                  </button>
                </div>
              </div>
              
              {/* Usage Stats */}
              <div className="mt-4 grid grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-lg font-semibold text-gray-900">{integration.usage_stats.requests_today}</div>
                  <div className="text-xs text-gray-500">Requests Today</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-gray-900">{integration.usage_stats.requests_month.toLocaleString()}</div>
                  <div className="text-xs text-gray-500">Requests This Month</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-semibold text-gray-900">{integration.usage_stats.data_synced}</div>
                  <div className="text-xs text-gray-500">Records Synced</div>
                </div>
                <div className="text-center">
                  <div className={`text-lg font-semibold ${integration.usage_stats.errors > 0 ? 'text-red-600' : 'text-green-600'}`}>
                    {integration.usage_stats.errors}
                  </div>
                  <div className="text-xs text-gray-500">Errors</div>
                </div>
              </div>
              
              {isExpanded && (
                <div className="mt-6 pt-6 border-t border-gray-200 space-y-4">
                  {/* Data Types */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Data Types</h4>
                    <div className="flex flex-wrap gap-2">
                      {integration.data_types.map((type, index) => (
                        <span key={index} className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                          {type}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  {/* Permissions */}
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Permissions</h4>
                    <div className="flex flex-wrap gap-2">
                      {integration.permissions.map((permission, index) => (
                        <span key={index} className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                          {permission}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  {/* API Key */}
                  {integration.api_key && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-2">API Key</h4>
                      <div className="flex items-center space-x-2">
                        <code className="flex-1 px-3 py-2 bg-gray-100 rounded text-sm font-mono">
                          {isApiKeyVisible ? integration.api_key : '••••••••••••••••••••••••••••••••'}
                        </code>
                        <button
                          onClick={() => toggleApiKeyVisibility(integration.id)}
                          className="p-2 text-gray-400 hover:text-gray-600"
                        >
                          {isApiKeyVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => navigator.clipboard.writeText(integration.api_key!)}
                          className="p-2 text-gray-400 hover:text-gray-600"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {/* Webhook URL */}
                  {integration.webhook_url && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-2">Webhook URL</h4>
                      <div className="flex items-center space-x-2">
                        <code className="flex-1 px-3 py-2 bg-gray-100 rounded text-sm font-mono">
                          {integration.webhook_url}
                        </code>
                        <button
                          onClick={() => navigator.clipboard.writeText(integration.webhook_url!)}
                          className="p-2 text-gray-400 hover:text-gray-600"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                  
                  {/* Actions */}
                  <div className="flex justify-end space-x-3">
                    <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                      <ExternalLink className="h-4 w-4" />
                      <span>View Logs</span>
                    </button>
                    <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                      <Download className="h-4 w-4" />
                      <span>Export Data</span>
                    </button>
                    <button
                      onClick={() => handleDisconnect(integration.id)}
                      className="flex items-center space-x-2 px-3 py-2 text-sm text-red-600 hover:text-red-800"
                    >
                      <X className="h-4 w-4" />
                      <span>Disconnect</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const AvailableTab = () => (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredAvailable.map((integration) => {
          const CategoryIcon = getCategoryIcon(integration.category);
          
          return (
            <div key={integration.id} className="bg-white border rounded-lg p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  <CategoryIcon className="h-8 w-8 text-blue-600" />
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">{integration.name}</h3>
                    <p className="text-sm text-gray-500">{integration.provider}</p>
                  </div>
                </div>
                {integration.is_premium && (
                  <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-purple-100 text-purple-800">
                    Premium
                  </span>
                )}
              </div>
              
              <p className="text-gray-600 mb-4">{integration.description}</p>
              
              <div className="space-y-3 mb-4">
                <div>
                  <h4 className="text-sm font-medium text-gray-900 mb-1">Features</h4>
                  <ul className="text-sm text-gray-600 space-y-1">
                    {integration.features.slice(0, 3).map((feature, index) => (
                      <li key={index} className="flex items-center space-x-2">
                        <Check className="h-3 w-3 text-green-600 flex-shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                    {integration.features.length > 3 && (
                      <li className="text-xs text-gray-500">+{integration.features.length - 3} more features</li>
                    )}
                  </ul>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Setup:</span>
                  <span className={`font-medium ${
                    integration.setup_complexity === 'easy' ? 'text-green-600' :
                    integration.setup_complexity === 'medium' ? 'text-yellow-600' :
                    'text-red-600'
                  }`}>
                    {integration.setup_complexity}
                  </span>
                </div>
                
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-500">Pricing:</span>
                  <span className="font-medium">{integration.pricing}</span>
                </div>
              </div>
              
              <div className="flex space-x-3">
                <button className="flex-1 flex items-center justify-center space-x-2 px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                  <Plus className="h-4 w-4" />
                  <span>Connect</span>
                </button>
                <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                  <ExternalLink className="h-4 w-4" />
                  <span>Docs</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const LogsTab = () => (
    <div className="space-y-6">
      <div className="bg-white border rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">Sync Logs</h3>
        </div>
        <div className="divide-y divide-gray-200">
          {syncLogs.map((log) => {
            const integration = integrations.find(i => i.id === log.integration_id);
            const StatusIcon = log.status === 'success' ? CheckCircle :
                              log.status === 'error' ? XCircle : AlertCircle;
            
            return (
              <div key={log.id} className="p-6">
                <div className="flex items-start space-x-4">
                  <StatusIcon className={`h-5 w-5 mt-0.5 ${
                    log.status === 'success' ? 'text-green-600' :
                    log.status === 'error' ? 'text-red-600' :
                    'text-yellow-600'
                  }`} />
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-1">
                      <span className="font-medium text-gray-900">{integration?.name}</span>
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                        log.status === 'success' ? 'bg-green-100 text-green-800' :
                        log.status === 'error' ? 'bg-red-100 text-red-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {log.status.toUpperCase()}
                      </span>
                      <span className="text-sm text-gray-500">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-gray-600 mb-2">{log.message}</p>
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      <span>Records: {log.records_processed}</span>
                      <span>Duration: {log.duration}ms</span>
                    </div>
                    {log.error_details && (
                      <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded">
                        <p className="text-sm text-red-700">{log.error_details}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const tabs = [
    { id: 'connected', name: 'Connected', icon: Plug },
    { id: 'available', name: 'Available', icon: Plus },
    { id: 'logs', name: 'Sync Logs', icon: Activity }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Integration Hub</h2>
          <p className="text-gray-600 mt-1">
            Manage third-party integrations and API connections
          </p>
        </div>
        <div className="flex space-x-3">
          <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Settings className="h-4 w-4 mr-2" />
            API Settings
          </button>
          <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
            <Plus className="h-4 w-4 mr-2" />
            Add Integration
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search integrations..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Filter className="h-4 w-4 text-gray-400" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-2 text-sm"
          >
            {categories.map(category => (
              <option key={category.value} value={category.value}>{category.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-gray-200">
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
                {tab.id === 'connected' && (
                  <span className="bg-blue-100 text-blue-600 text-xs font-medium px-2 py-1 rounded-full">
                    {integrations.filter(i => i.status === 'connected').length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'connected' && <ConnectedTab />}
        {activeTab === 'available' && <AvailableTab />}
        {activeTab === 'logs' && <LogsTab />}
      </div>
    </div>
  );
};

export { IntegrationHub };
export default IntegrationHub;