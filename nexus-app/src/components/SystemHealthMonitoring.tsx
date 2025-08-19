import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Server, 
  Database, 
  Cpu, 
  HardDrive, 
  Wifi, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Clock, 
  TrendingUp, 
  TrendingDown, 
  RefreshCw, 
  Settings, 
  Bell, 
  BarChart3, 
  LineChart, 
  PieChart, 
  Monitor, 
  Zap, 
  Shield, 
  Globe, 
  Users, 
  Calendar, 
  FileText,
  Download,
  Filter,
  Search,
  MoreHorizontal,
  Eye,
  AlertCircle,
  Info
} from 'lucide-react';

interface SystemHealthProps {
  user: any;
  organization: any;
}

interface HealthMetric {
  id: string;
  name: string;
  category: 'system' | 'database' | 'network' | 'application' | 'security';
  value: number;
  unit: string;
  status: 'healthy' | 'warning' | 'critical';
  threshold_warning: number;
  threshold_critical: number;
  description: string;
  last_updated: string;
  trend: 'up' | 'down' | 'stable';
  history: Array<{
    timestamp: string;
    value: number;
  }>;
}

interface SystemAlert {
  id: string;
  type: 'info' | 'warning' | 'error' | 'critical';
  title: string;
  message: string;
  component: string;
  timestamp: string;
  acknowledged: boolean;
  resolved: boolean;
  severity: number;
  actions?: Array<{
    label: string;
    action: string;
  }>;
}

interface ServiceStatus {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'degraded' | 'maintenance';
  uptime: number;
  response_time: number;
  last_check: string;
  endpoint: string;
  dependencies: string[];
  version: string;
  health_check_url?: string;
}

interface PerformanceMetric {
  id: string;
  name: string;
  current_value: number;
  average_value: number;
  peak_value: number;
  unit: string;
  timeframe: '1h' | '24h' | '7d' | '30d';
  data_points: Array<{
    timestamp: string;
    value: number;
  }>;
}

const SystemHealthMonitoring: React.FC<SystemHealthProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(false);
  const [healthMetrics, setHealthMetrics] = useState<HealthMetric[]>([]);
  const [systemAlerts, setSystemAlerts] = useState<SystemAlert[]>([]);
  const [serviceStatuses, setServiceStatuses] = useState<ServiceStatus[]>([]);
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetric[]>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30); // seconds
  const [selectedTimeframe, setSelectedTimeframe] = useState<'1h' | '24h' | '7d' | '30d'>('24h');
  const [alertFilter, setAlertFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Mock data for demonstration
  useEffect(() => {
    loadSystemHealth();
    
    if (autoRefresh) {
      const interval = setInterval(loadSystemHealth, refreshInterval * 1000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval, selectedTimeframe]);

  const loadSystemHealth = async () => {
    setLoading(true);
    try {
      // Mock health metrics
      const mockMetrics: HealthMetric[] = [
        {
          id: 'cpu-usage',
          name: 'CPU Usage',
          category: 'system',
          value: 45.2,
          unit: '%',
          status: 'healthy',
          threshold_warning: 70,
          threshold_critical: 90,
          description: 'Average CPU utilization across all servers',
          last_updated: new Date().toISOString(),
          trend: 'stable',
          history: generateMockHistory(45.2, 24)
        },
        {
          id: 'memory-usage',
          name: 'Memory Usage',
          category: 'system',
          value: 68.7,
          unit: '%',
          status: 'warning',
          threshold_warning: 65,
          threshold_critical: 85,
          description: 'Memory utilization across application servers',
          last_updated: new Date().toISOString(),
          trend: 'up',
          history: generateMockHistory(68.7, 24)
        },
        {
          id: 'disk-usage',
          name: 'Disk Usage',
          category: 'system',
          value: 34.1,
          unit: '%',
          status: 'healthy',
          threshold_warning: 80,
          threshold_critical: 95,
          description: 'Storage utilization across all volumes',
          last_updated: new Date().toISOString(),
          trend: 'stable',
          history: generateMockHistory(34.1, 24)
        },
        {
          id: 'db-connections',
          name: 'Database Connections',
          category: 'database',
          value: 127,
          unit: 'connections',
          status: 'healthy',
          threshold_warning: 200,
          threshold_critical: 300,
          description: 'Active database connections',
          last_updated: new Date().toISOString(),
          trend: 'down',
          history: generateMockHistory(127, 24)
        },
        {
          id: 'db-query-time',
          name: 'Avg Query Time',
          category: 'database',
          value: 245,
          unit: 'ms',
          status: 'warning',
          threshold_warning: 200,
          threshold_critical: 500,
          description: 'Average database query response time',
          last_updated: new Date().toISOString(),
          trend: 'up',
          history: generateMockHistory(245, 24)
        },
        {
          id: 'api-response-time',
          name: 'API Response Time',
          category: 'network',
          value: 156,
          unit: 'ms',
          status: 'healthy',
          threshold_warning: 300,
          threshold_critical: 1000,
          description: 'Average API endpoint response time',
          last_updated: new Date().toISOString(),
          trend: 'stable',
          history: generateMockHistory(156, 24)
        },
        {
          id: 'error-rate',
          name: 'Error Rate',
          category: 'application',
          value: 0.8,
          unit: '%',
          status: 'healthy',
          threshold_warning: 2,
          threshold_critical: 5,
          description: 'Application error rate over last hour',
          last_updated: new Date().toISOString(),
          trend: 'down',
          history: generateMockHistory(0.8, 24)
        },
        {
          id: 'active-users',
          name: 'Active Users',
          category: 'application',
          value: 1247,
          unit: 'users',
          status: 'healthy',
          threshold_warning: 2000,
          threshold_critical: 3000,
          description: 'Currently active users in the system',
          last_updated: new Date().toISOString(),
          trend: 'up',
          history: generateMockHistory(1247, 24)
        },
        {
          id: 'security-events',
          name: 'Security Events',
          category: 'security',
          value: 3,
          unit: 'events/hour',
          status: 'warning',
          threshold_warning: 2,
          threshold_critical: 10,
          description: 'Security events detected in the last hour',
          last_updated: new Date().toISOString(),
          trend: 'up',
          history: generateMockHistory(3, 24)
        }
      ];

      // Mock system alerts
      const mockAlerts: SystemAlert[] = [
        {
          id: 'alert-1',
          type: 'warning',
          title: 'High Memory Usage',
          message: 'Memory usage has exceeded 65% threshold on application servers',
          component: 'Application Server Pool',
          timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
          acknowledged: false,
          resolved: false,
          severity: 3,
          actions: [
            { label: 'Scale Up', action: 'scale_up' },
            { label: 'Restart Services', action: 'restart_services' }
          ]
        },
        {
          id: 'alert-2',
          type: 'warning',
          title: 'Slow Database Queries',
          message: 'Average query response time has increased to 245ms',
          component: 'Database Cluster',
          timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
          acknowledged: true,
          resolved: false,
          severity: 2,
          actions: [
            { label: 'Optimize Queries', action: 'optimize_queries' },
            { label: 'Check Indexes', action: 'check_indexes' }
          ]
        },
        {
          id: 'alert-3',
          type: 'error',
          title: 'Security Events Detected',
          message: 'Multiple failed login attempts detected from suspicious IPs',
          component: 'Authentication Service',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          acknowledged: false,
          resolved: false,
          severity: 4,
          actions: [
            { label: 'Block IPs', action: 'block_ips' },
            { label: 'Review Logs', action: 'review_logs' }
          ]
        },
        {
          id: 'alert-4',
          type: 'info',
          title: 'Scheduled Maintenance',
          message: 'Database maintenance window scheduled for tonight at 2:00 AM',
          component: 'Database Cluster',
          timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
          acknowledged: true,
          resolved: false,
          severity: 1
        },
        {
          id: 'alert-5',
          type: 'critical',
          title: 'Service Degradation',
          message: 'Email service is experiencing intermittent failures',
          component: 'Email Service',
          timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
          acknowledged: false,
          resolved: false,
          severity: 5,
          actions: [
            { label: 'Restart Service', action: 'restart_email_service' },
            { label: 'Switch to Backup', action: 'switch_backup' }
          ]
        }
      ];

      // Mock service statuses
      const mockServices: ServiceStatus[] = [
        {
          id: 'web-app',
          name: 'Web Application',
          status: 'online',
          uptime: 99.8,
          response_time: 145,
          last_check: new Date().toISOString(),
          endpoint: 'https://app.nexus.com',
          dependencies: ['database', 'auth-service'],
          version: '2.1.4'
        },
        {
          id: 'api-gateway',
          name: 'API Gateway',
          status: 'online',
          uptime: 99.9,
          response_time: 89,
          last_check: new Date().toISOString(),
          endpoint: 'https://api.nexus.com',
          dependencies: ['auth-service'],
          version: '1.8.2'
        },
        {
          id: 'auth-service',
          name: 'Authentication Service',
          status: 'online',
          uptime: 99.7,
          response_time: 67,
          last_check: new Date().toISOString(),
          endpoint: 'https://auth.nexus.com',
          dependencies: ['database'],
          version: '3.2.1'
        },
        {
          id: 'database',
          name: 'Database Cluster',
          status: 'online',
          uptime: 99.95,
          response_time: 12,
          last_check: new Date().toISOString(),
          endpoint: 'internal://db-cluster',
          dependencies: [],
          version: 'PostgreSQL 14.9'
        },
        {
          id: 'email-service',
          name: 'Email Service',
          status: 'degraded',
          uptime: 97.2,
          response_time: 2340,
          last_check: new Date().toISOString(),
          endpoint: 'https://email.nexus.com',
          dependencies: [],
          version: '1.4.7'
        },
        {
          id: 'file-storage',
          name: 'File Storage',
          status: 'online',
          uptime: 99.6,
          response_time: 234,
          last_check: new Date().toISOString(),
          endpoint: 'https://files.nexus.com',
          dependencies: [],
          version: '2.0.3'
        },
        {
          id: 'analytics',
          name: 'Analytics Service',
          status: 'maintenance',
          uptime: 98.8,
          response_time: 0,
          last_check: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          endpoint: 'https://analytics.nexus.com',
          dependencies: ['database'],
          version: '1.9.1'
        }
      ];

      // Mock performance metrics
      const mockPerformance: PerformanceMetric[] = [
        {
          id: 'requests-per-minute',
          name: 'Requests per Minute',
          current_value: 1247,
          average_value: 1156,
          peak_value: 2340,
          unit: 'req/min',
          timeframe: selectedTimeframe,
          data_points: generateMockTimeSeries(1247, selectedTimeframe)
        },
        {
          id: 'concurrent-users',
          name: 'Concurrent Users',
          current_value: 456,
          average_value: 423,
          peak_value: 789,
          unit: 'users',
          timeframe: selectedTimeframe,
          data_points: generateMockTimeSeries(456, selectedTimeframe)
        },
        {
          id: 'data-transfer',
          name: 'Data Transfer',
          current_value: 234.5,
          average_value: 198.7,
          peak_value: 567.2,
          unit: 'MB/min',
          timeframe: selectedTimeframe,
          data_points: generateMockTimeSeries(234.5, selectedTimeframe)
        },
        {
          id: 'cache-hit-rate',
          name: 'Cache Hit Rate',
          current_value: 87.3,
          average_value: 84.6,
          peak_value: 94.2,
          unit: '%',
          timeframe: selectedTimeframe,
          data_points: generateMockTimeSeries(87.3, selectedTimeframe)
        }
      ];

      setHealthMetrics(mockMetrics);
      setSystemAlerts(mockAlerts);
      setServiceStatuses(mockServices);
      setPerformanceMetrics(mockPerformance);
    } catch (error) {
      console.error('Error loading system health:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateMockHistory = (baseValue: number, hours: number) => {
    const history = [];
    for (let i = hours; i >= 0; i--) {
      const timestamp = new Date(Date.now() - i * 60 * 60 * 1000).toISOString();
      const variation = (Math.random() - 0.5) * 0.2 * baseValue;
      const value = Math.max(0, baseValue + variation);
      history.push({ timestamp, value });
    }
    return history;
  };

  const generateMockTimeSeries = (baseValue: number, timeframe: string) => {
    const points = timeframe === '1h' ? 60 : timeframe === '24h' ? 24 : timeframe === '7d' ? 7 : 30;
    const interval = timeframe === '1h' ? 60 * 1000 : timeframe === '24h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    
    const data = [];
    for (let i = points; i >= 0; i--) {
      const timestamp = new Date(Date.now() - i * interval).toISOString();
      const variation = (Math.random() - 0.5) * 0.3 * baseValue;
      const value = Math.max(0, baseValue + variation);
      data.push({ timestamp, value });
    }
    return data;
  };

  const acknowledgeAlert = async (alertId: string) => {
    setSystemAlerts(prev => prev.map(alert => 
      alert.id === alertId ? { ...alert, acknowledged: true } : alert
    ));
  };

  const resolveAlert = async (alertId: string) => {
    setSystemAlerts(prev => prev.map(alert => 
      alert.id === alertId ? { ...alert, resolved: true } : alert
    ));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy':
      case 'online':
        return 'text-green-600';
      case 'warning':
      case 'degraded':
        return 'text-yellow-600';
      case 'critical':
      case 'offline':
        return 'text-red-600';
      case 'maintenance':
        return 'text-blue-600';
      default:
        return 'text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
      case 'online':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'warning':
      case 'degraded':
        return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
      case 'critical':
      case 'offline':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'maintenance':
        return <Settings className="h-5 w-5 text-blue-600" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-600" />;
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case 'info':
        return <Info className="h-5 w-5 text-blue-600" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-600" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'critical':
        return <AlertCircle className="h-5 w-5 text-red-600" />;
      default:
        return <Info className="h-5 w-5 text-gray-600" />;
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-red-600" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-green-600" />;
      case 'stable':
      default:
        return <Activity className="h-4 w-4 text-gray-600" />;
    }
  };

  const formatUptime = (uptime: number) => {
    return `${uptime.toFixed(2)}%`;
  };

  const formatTimeAgo = (dateString: string) => {
    const now = new Date();
    const date = new Date(dateString);
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMins / 60);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    return `${diffHours}h ago`;
  };

  const filteredAlerts = systemAlerts.filter(alert => {
    const matchesFilter = alertFilter === 'all' || alert.type === alertFilter;
    const matchesSearch = alert.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         alert.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         alert.component.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch && !alert.resolved;
  });

  const OverviewTab = () => {
    const healthyCount = healthMetrics.filter(m => m.status === 'healthy').length;
    const warningCount = healthMetrics.filter(m => m.status === 'warning').length;
    const criticalCount = healthMetrics.filter(m => m.status === 'critical').length;
    
    const onlineServices = serviceStatuses.filter(s => s.status === 'online').length;
    const totalServices = serviceStatuses.length;
    
    const unacknowledgedAlerts = systemAlerts.filter(a => !a.acknowledged && !a.resolved).length;
    
    return (
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">System Health</p>
                <p className="text-2xl font-bold text-gray-900">
                  {((healthyCount / healthMetrics.length) * 100).toFixed(0)}%
                </p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <Activity className="h-6 w-6 text-green-600" />
              </div>
            </div>
            <div className="mt-4 flex space-x-2 text-sm">
              <span className="text-green-600">{healthyCount} Healthy</span>
              <span className="text-yellow-600">{warningCount} Warning</span>
              <span className="text-red-600">{criticalCount} Critical</span>
            </div>
          </div>
          
          <div className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Service Uptime</p>
                <p className="text-2xl font-bold text-gray-900">
                  {((onlineServices / totalServices) * 100).toFixed(0)}%
                </p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <Server className="h-6 w-6 text-blue-600" />
              </div>
            </div>
            <div className="mt-4 text-sm text-gray-600">
              {onlineServices} of {totalServices} services online
            </div>
          </div>
          
          <div className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Alerts</p>
                <p className="text-2xl font-bold text-gray-900">{unacknowledgedAlerts}</p>
              </div>
              <div className="p-3 bg-yellow-100 rounded-full">
                <Bell className="h-6 w-6 text-yellow-600" />
              </div>
            </div>
            <div className="mt-4 text-sm text-gray-600">
              Require attention
            </div>
          </div>
          
          <div className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Response Time</p>
                <p className="text-2xl font-bold text-gray-900">156ms</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-full">
                <Zap className="h-6 w-6 text-purple-600" />
              </div>
            </div>
            <div className="mt-4 text-sm text-green-600">
              ↓ 12ms from yesterday
            </div>
          </div>
        </div>
        
        {/* Key Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">System Metrics</h3>
            <div className="space-y-4">
              {healthMetrics.filter(m => m.category === 'system').map(metric => (
                <div key={metric.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {getStatusIcon(metric.status)}
                    <div>
                      <p className="text-sm font-medium text-gray-900">{metric.name}</p>
                      <p className="text-xs text-gray-500">{metric.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`text-sm font-medium ${getStatusColor(metric.status)}`}>
                      {metric.value}{metric.unit}
                    </span>
                    {getTrendIcon(metric.trend)}
                  </div>
                </div>
              ))}
            </div>
          </div>
          
          <div className="bg-white border rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Service Status</h3>
            <div className="space-y-4">
              {serviceStatuses.slice(0, 5).map(service => (
                <div key={service.id} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {getStatusIcon(service.status)}
                    <div>
                      <p className="text-sm font-medium text-gray-900">{service.name}</p>
                      <p className="text-xs text-gray-500">v{service.version}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      {formatUptime(service.uptime)}
                    </p>
                    <p className="text-xs text-gray-500">
                      {service.response_time}ms
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        
        {/* Recent Alerts */}
        <div className="bg-white border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">Recent Alerts</h3>
            <button className="text-sm text-blue-600 hover:text-blue-800">
              View All
            </button>
          </div>
          <div className="space-y-3">
            {systemAlerts.slice(0, 5).map(alert => (
              <div key={alert.id} className={`p-3 rounded-lg border-l-4 ${
                alert.type === 'critical' ? 'border-red-500 bg-red-50' :
                alert.type === 'error' ? 'border-red-400 bg-red-50' :
                alert.type === 'warning' ? 'border-yellow-400 bg-yellow-50' :
                'border-blue-400 bg-blue-50'
              }`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3">
                    {getAlertIcon(alert.type)}
                    <div>
                      <p className="text-sm font-medium text-gray-900">{alert.title}</p>
                      <p className="text-sm text-gray-600">{alert.message}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {alert.component} • {formatTimeAgo(alert.timestamp)}
                      </p>
                    </div>
                  </div>
                  {!alert.acknowledged && (
                    <button
                      onClick={() => acknowledgeAlert(alert.id)}
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      Acknowledge
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const MetricsTab = () => (
    <div className="space-y-6">
      {/* Timeframe Selector */}
      <div className="bg-white border rounded-lg p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-gray-900">System Metrics</h3>
          <div className="flex items-center space-x-4">
            <select
              value={selectedTimeframe}
              onChange={(e) => setSelectedTimeframe(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="1h">Last Hour</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
            <button
              onClick={loadSystemHealth}
              className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </button>
          </div>
        </div>
      </div>
      
      {/* Metrics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {healthMetrics.map(metric => (
          <div key={metric.id} className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-lg font-medium text-gray-900">{metric.name}</h4>
                <p className="text-sm text-gray-600">{metric.description}</p>
              </div>
              <div className="text-right">
                <p className={`text-2xl font-bold ${getStatusColor(metric.status)}`}>
                  {metric.value}{metric.unit}
                </p>
                <div className="flex items-center justify-end space-x-1 mt-1">
                  {getTrendIcon(metric.trend)}
                  <span className="text-sm text-gray-500 capitalize">{metric.trend}</span>
                </div>
              </div>
            </div>
            
            {/* Simple chart placeholder */}
            <div className="h-32 bg-gray-50 rounded-lg flex items-center justify-center">
              <LineChart className="h-8 w-8 text-gray-400" />
              <span className="ml-2 text-sm text-gray-500">Chart visualization</span>
            </div>
            
            <div className="mt-4 flex justify-between text-sm text-gray-600">
              <span>Warning: {metric.threshold_warning}{metric.unit}</span>
              <span>Critical: {metric.threshold_critical}{metric.unit}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const ServicesTab = () => (
    <div className="space-y-6">
      <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Service
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Uptime
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Response Time
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Version
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Last Check
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {serviceStatuses.map((service) => (
              <tr key={service.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{service.name}</div>
                    <div className="text-sm text-gray-500">{service.endpoint}</div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(service.status)}
                    <span className={`text-sm font-medium capitalize ${getStatusColor(service.status)}`}>
                      {service.status}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {formatUptime(service.uptime)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {service.response_time}ms
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {service.version}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {formatTimeAgo(service.last_check)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex space-x-2">
                    <button className="text-blue-600 hover:text-blue-900">
                      <Eye className="h-4 w-4" />
                    </button>
                    <button className="text-gray-600 hover:text-gray-900">
                      <RefreshCw className="h-4 w-4" />
                    </button>
                    <button className="text-gray-600 hover:text-gray-900">
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const AlertsTab = () => (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="Search alerts..."
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Type
            </label>
            <select
              value={alertFilter}
              onChange={(e) => setAlertFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="all">All Types</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="error">Error</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          
          <div className="flex items-end">
            <button
              onClick={() => {
                setSearchTerm('');
                setAlertFilter('all');
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-4">
        {filteredAlerts.map(alert => (
          <div key={alert.id} className={`bg-white border rounded-lg p-6 border-l-4 ${
            alert.type === 'critical' ? 'border-l-red-500' :
            alert.type === 'error' ? 'border-l-red-400' :
            alert.type === 'warning' ? 'border-l-yellow-400' :
            'border-l-blue-400'
          }`}>
            <div className="flex items-start justify-between">
              <div className="flex items-start space-x-4">
                {getAlertIcon(alert.type)}
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <h4 className="text-lg font-medium text-gray-900">{alert.title}</h4>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      alert.type === 'critical' ? 'bg-red-100 text-red-800' :
                      alert.type === 'error' ? 'bg-red-100 text-red-800' :
                      alert.type === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-blue-100 text-blue-800'
                    }`}>
                      {alert.type.toUpperCase()}
                    </span>
                    {alert.acknowledged && (
                      <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                        ACKNOWLEDGED
                      </span>
                    )}
                  </div>
                  <p className="text-gray-600 mb-2">{alert.message}</p>
                  <div className="flex items-center space-x-4 text-sm text-gray-500">
                    <span>{alert.component}</span>
                    <span>•</span>
                    <span>{formatTimeAgo(alert.timestamp)}</span>
                    <span>•</span>
                    <span>Severity: {alert.severity}/5</span>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                {!alert.acknowledged && (
                  <button
                    onClick={() => acknowledgeAlert(alert.id)}
                    className="px-3 py-1 text-sm font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100"
                  >
                    Acknowledge
                  </button>
                )}
                <button
                  onClick={() => resolveAlert(alert.id)}
                  className="px-3 py-1 text-sm font-medium text-green-600 bg-green-50 rounded-md hover:bg-green-100"
                >
                  Resolve
                </button>
              </div>
            </div>
            
            {alert.actions && alert.actions.length > 0 && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <p className="text-sm font-medium text-gray-700 mb-2">Suggested Actions:</p>
                <div className="flex space-x-2">
                  {alert.actions.map((action, index) => (
                    <button
                      key={index}
                      className="px-3 py-1 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                    >
                      {action.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const PerformanceTab = () => (
    <div className="space-y-6">
      {/* Timeframe Selector */}
      <div className="bg-white border rounded-lg p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-medium text-gray-900">Performance Metrics</h3>
          <div className="flex items-center space-x-4">
            <select
              value={selectedTimeframe}
              onChange={(e) => setSelectedTimeframe(e.target.value as any)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="1h">Last Hour</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
            <button className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
              <Download className="h-4 w-4 mr-2" />
              Export
            </button>
          </div>
        </div>
      </div>
      
      {/* Performance Metrics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {performanceMetrics.map(metric => (
          <div key={metric.id} className="bg-white border rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-lg font-medium text-gray-900">{metric.name}</h4>
              <div className="text-right">
                <p className="text-2xl font-bold text-gray-900">
                  {metric.current_value.toLocaleString()}
                </p>
                <p className="text-sm text-gray-500">{metric.unit}</p>
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-4 mb-4">
              <div className="text-center">
                <p className="text-sm text-gray-500">Current</p>
                <p className="text-lg font-medium text-gray-900">
                  {metric.current_value.toLocaleString()}
                </p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-500">Average</p>
                <p className="text-lg font-medium text-gray-900">
                  {metric.average_value.toLocaleString()}
                </p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-500">Peak</p>
                <p className="text-lg font-medium text-gray-900">
                  {metric.peak_value.toLocaleString()}
                </p>
              </div>
            </div>
            
            {/* Chart placeholder */}
            <div className="h-32 bg-gray-50 rounded-lg flex items-center justify-center">
              <BarChart3 className="h-8 w-8 text-gray-400" />
              <span className="ml-2 text-sm text-gray-500">Performance chart</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const tabs = [
    { id: 'overview', name: 'Overview', icon: Monitor },
    { id: 'metrics', name: 'Metrics', icon: BarChart3 },
    { id: 'services', name: 'Services', icon: Server },
    { id: 'alerts', name: 'Alerts', icon: Bell },
    { id: 'performance', name: 'Performance', icon: TrendingUp },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">System Health Monitoring</h1>
          <p className="text-gray-600 mt-2">
            Real-time monitoring of system performance, services, and alerts
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <label className="text-sm font-medium text-gray-700">Auto-refresh:</label>
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-gray-300"
            />
            {autoRefresh && (
              <select
                value={refreshInterval}
                onChange={(e) => setRefreshInterval(Number(e.target.value))}
                className="px-2 py-1 border border-gray-300 rounded text-sm"
              >
                <option value={10}>10s</option>
                <option value={30}>30s</option>
                <option value={60}>1m</option>
                <option value={300}>5m</option>
              </select>
            )}
          </div>
          
          <button
            onClick={loadSystemHealth}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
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
                {tab.id === 'alerts' && filteredAlerts.length > 0 && (
                  <span className="ml-1 bg-red-100 text-red-800 text-xs font-medium px-2 py-0.5 rounded-full">
                    {filteredAlerts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'overview' && <OverviewTab />}
        {activeTab === 'metrics' && <MetricsTab />}
        {activeTab === 'services' && <ServicesTab />}
        {activeTab === 'alerts' && <AlertsTab />}
        {activeTab === 'performance' && <PerformanceTab />}
      </div>
    </div>
  );
};

export default SystemHealthMonitoring;
export { SystemHealthMonitoring };