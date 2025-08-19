import React, { useState, useEffect } from 'react';
import { 
  Download, 
  FileText, 
  Table, 
  Calendar, 
  Filter, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertCircle, 
  RefreshCw, 
  Eye, 
  Trash2, 
  Settings,
  Users,
  BarChart3,
  Database,
  FileSpreadsheet,
  FileImage,
  Plus,
  Play
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTenant } from '../contexts/TenantContext';
import { exportService } from '../services/exportService';
import type { ExportJob, ExportTemplate, ExportConfig } from '../services/exportService';

interface DataExportProps {
  className?: string;
}

const DataExport: React.FC<DataExportProps> = ({ className }) => {
  const { user } = useAuth();
  const { currentOrganization } = useTenant();
  const [activeTab, setActiveTab] = useState('export');
  const [loading, setLoading] = useState(false);
  const [exportJobs, setExportJobs] = useState<ExportJob[]>([]);
  const [exportTemplates, setExportTemplates] = useState<ExportTemplate[]>([]);
  const [showCreateExport, setShowCreateExport] = useState(false);
  const [showCreateTemplate, setShowCreateTemplate] = useState(false);
  const [selectedDataType, setSelectedDataType] = useState('meetings');
  const [selectedFormat, setSelectedFormat] = useState<'csv' | 'pdf' | 'excel' | 'json'>('csv');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState({
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0]
  });
  const [filters, setFilters] = useState<Record<string, any>>({});
  const [additionalFilters, setAdditionalFilters] = useState<Record<string, any>>({});
  const [newTemplate, setNewTemplate] = useState({
    name: '',
    description: '',
    data_type: 'meetings',
    format: 'csv' as const,
    fields: [] as string[],
    filters: {},
    schedule: {
      enabled: false,
      frequency: 'weekly' as const,
      time: '09:00',
      recipients: []
    }
  });



  useEffect(() => {
    loadExportData();
  }, [currentOrganization]);

  useEffect(() => {
    if (selectedDataType) {
      const availableFields = exportService.getAvailableFields(selectedDataType);
      setSelectedFields(availableFields.slice(0, 5));
    }
  }, [selectedDataType]);

  const loadExportData = async () => {
    if (!currentOrganization?.id || !user?.id) return;
    
    setLoading(true);
    try {
      // Load export jobs
      const jobs = await exportService.getExportJobs(currentOrganization.id, user.id);
      setExportJobs(jobs);
      
      // Load export templates
      const templates = await exportService.getTemplates(currentOrganization.id);
      setExportTemplates(templates);
      
      // Set available fields for selected data type
      if (selectedFields.length === 0) {
        const availableFields = exportService.getAvailableFields(selectedDataType);
        setSelectedFields(availableFields.slice(0, 5)); // Default to first 5 fields
      }
    } catch (error) {
      console.error('Error loading export data:', error);
      // Fallback to mock data if service fails
      const mockJobs: ExportJob[] = [
        {
          id: 'export-1',
          type: 'meetings',
          format: 'csv',
          status: 'completed',
          title: 'Monthly Meeting Report',
          description: 'All meetings from the past month',
          filters: { date_range: '2024-01-01 to 2024-01-31' },
          file_size: 2.5 * 1024 * 1024, // 2.5 MB
          download_url: '/exports/meetings-january-2024.csv',
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          completed_at: new Date(Date.now() - 1.5 * 60 * 60 * 1000).toISOString(),
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          created_by: user?.id || 'user-1'
        }
      ];
      setExportJobs(mockJobs);
    } finally {
      setLoading(false);
    }
  };

  const createExport = async () => {
    if (!selectedDataType || selectedFields.length === 0 || !currentOrganization?.id || !user?.id) return;
    
    try {
      const config: ExportConfig = {
        fields: selectedFields,
        filters: additionalFilters,
        dateRange: dateRange.start && dateRange.end ? dateRange : undefined,
        includeHeaders: true
      };
      
      const jobId = await exportService.createExportJob(
        selectedDataType as ExportJob['type'],
        selectedFormat,
        config,
        currentOrganization.id,
        user.id,
        `${selectedDataType.charAt(0).toUpperCase() + selectedDataType.slice(1)} Export`,
        `Export of ${selectedDataType} data`
      );
      
      // Refresh the jobs list
      await loadExportData();
      
      // Reset form
      setSelectedFields([]);
      setDateRange({ start: '', end: '' });
      setAdditionalFilters({});
      setShowCreateExport(false);
    } catch (error) {
      console.error('Error creating export:', error);
    }
  };

  const createTemplate = async () => {
    if (!newTemplate.name.trim() || !newTemplate.data_type || !organization?.id || !user?.id) return;
    
    try {
      await exportService.createTemplate({
        name: newTemplate.name,
        description: newTemplate.description,
        data_type: newTemplate.data_type,
        format: newTemplate.format,
        fields: newTemplate.fields,
        filters: newTemplate.filters,
        schedule: newTemplate.schedule,
        organization_id: currentOrganization.id,
        created_by: user.id
      });
      
      await loadExportData();
      setNewTemplate({
        name: '',
        description: '',
        data_type: 'meetings',
        format: 'csv',
        fields: [],
        filters: {},
        schedule: {
          enabled: false,
          frequency: 'weekly',
          time: '09:00',
          recipients: []
        }
      });
      setShowCreateTemplate(false);
    } catch (error) {
      console.error('Error creating template:', error);
    }
  };

  const downloadExport = async (job: ExportJob) => {
    if (!job.download_url) return;
    
    try {
      await exportService.downloadExport(job.id);
    } catch (error) {
      console.error('Error downloading export:', error);
    }
  };

  const deleteExport = async (jobId: string) => {
    try {
      await exportService.deleteExportJob(jobId);
      await loadExportData();
    } catch (error) {
      console.error('Error deleting export:', error);
    }
  };

  const runTemplate = async (template: ExportTemplate) => {
    if (!user?.id) return;
    
    try {
      await exportService.runTemplate(template.id, user.id);
      await loadExportData();
    } catch (error) {
      console.error('Error running template:', error);
    }
  };

  const getStatusIcon = (status: ExportJob['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'processing':
        return <RefreshCw className="h-5 w-5 text-blue-600 animate-spin" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'pending':
        return <Clock className="h-5 w-5 text-gray-600" />;
      default:
        return <Clock className="h-5 w-5 text-gray-600" />;
    }
  };

  const getFormatIcon = (format: string) => {
    switch (format) {
      case 'csv':
        return <Table className="h-5 w-5 text-green-600" />;
      case 'excel':
        return <FileSpreadsheet className="h-5 w-5 text-green-600" />;
      case 'pdf':
        return <FileText className="h-5 w-5 text-red-600" />;
      case 'json':
        return <Database className="h-5 w-5 text-blue-600" />;
      default:
        return <FileText className="h-5 w-5 text-gray-600" />;
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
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

  const ExportTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Data Exports</h3>
        <button
          onClick={() => setShowCreateExport(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
        >
          <Download className="h-4 w-4 mr-2" />
          Create Export
        </button>
      </div>

      <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Export
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type & Format
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Size
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Expires
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {exportJobs.map((job) => (
              <tr key={job.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div>
                    <div className="text-sm font-medium text-gray-900">{job.title}</div>
                    <div className="text-sm text-gray-500">{job.description}</div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center space-x-2">
                    {getFormatIcon(job.format)}
                    <div>
                      <div className="text-sm font-medium text-gray-900">{job.type}</div>
                      <div className="text-sm text-gray-500">{job.format.toUpperCase()}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(job.status)}
                    <span className="text-sm text-gray-900 capitalize">{job.status}</span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {job.file_size ? formatFileSize(job.file_size) : '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {formatTimeAgo(job.created_at)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {job.expires_at ? formatTimeAgo(job.expires_at) : '-'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex space-x-2">
                    {job.status === 'completed' && job.download_url && (
                      <button
                        onClick={() => downloadExport(job)}
                        className="text-blue-600 hover:text-blue-900"
                      >
                        Download
                      </button>
                    )}
                    <button
                      onClick={() => deleteExport(job.id)}
                      className="text-red-600 hover:text-red-900"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Export Modal */}
      {showCreateExport && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-6">Create Data Export</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Data Type
                  </label>
                  <select
                    value={selectedDataType}
                    onChange={(e) => setSelectedDataType(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    <option value="meetings">Meetings</option>
                    <option value="tasks">Tasks</option>
                    <option value="users">Users</option>
                    <option value="analytics">Analytics</option>
                    <option value="audit_logs">Audit Logs</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Export Format
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['csv', 'excel', 'pdf', 'json'] as const).map((format) => (
                      <button
                        key={format}
                        onClick={() => setSelectedFormat(format)}
                        className={`flex items-center justify-center px-3 py-2 border rounded-md text-sm font-medium ${
                          selectedFormat === format
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                        }`}
                      >
                        {getFormatIcon(format)}
                        <span className="ml-2">{format.toUpperCase()}</span>
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date Range
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={dateRange.start}
                      onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                    />
                    <input
                      type="date"
                      value={dateRange.end}
                      onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                    />
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fields to Export
                </label>
                <div className="border border-gray-300 rounded-md p-3 max-h-64 overflow-y-auto">
                  <div className="space-y-2">
                    {exportService.getAvailableFields(selectedDataType)?.map((field) => (
                      <label key={field} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={selectedFields.includes(field)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedFields([...selectedFields, field]);
                            } else {
                              setSelectedFields(selectedFields.filter(f => f !== field));
                            }
                          }}
                          className="mr-2"
                        />
                        <span className="text-sm text-gray-700">
                          {field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                
                <div className="mt-4 flex justify-between">
                  <button
                    onClick={() => setSelectedFields(exportService.getAvailableFields(selectedDataType) || [])}
                    className="text-sm text-blue-600 hover:text-blue-800"
                  >
                    Select All
                  </button>
                  <button
                    onClick={() => setSelectedFields([])}
                    className="text-sm text-gray-600 hover:text-gray-800"
                  >
                    Clear All
                  </button>
                </div>
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-8">
              <button
                onClick={() => setShowCreateExport(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={createExport}
                disabled={!selectedDataType || selectedFields.length === 0}
                className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
              >
                Create Export
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const TemplatesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Export Templates</h3>
        <button
          onClick={() => setShowCreateTemplate(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
        >
          <Settings className="h-4 w-4 mr-2" />
          Create Template
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {exportTemplates.map((template) => (
          <div key={template.id} className="bg-white border rounded-lg p-6 shadow-sm">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-2">
                {getFormatIcon(template.format)}
                <h4 className="text-lg font-medium text-gray-900">{template.name}</h4>
              </div>
              {template.schedule?.enabled && (
                <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                  Scheduled
                </span>
              )}
            </div>
            
            <p className="text-sm text-gray-600 mb-4">{template.description}</p>
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Data Type:</span>
                <span className="text-gray-900 capitalize">{template.data_type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Format:</span>
                <span className="text-gray-900">{template.format.toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Fields:</span>
                <span className="text-gray-900">{template.fields.length}</span>
              </div>
              {template.schedule?.enabled && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Schedule:</span>
                  <span className="text-gray-900 capitalize">{template.schedule.frequency}</span>
                </div>
              )}
            </div>
            
            <div className="flex space-x-2 mt-6">
              <button
                onClick={() => runTemplate(template)}
                className="flex-1 inline-flex items-center justify-center px-3 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
              >
                <Download className="h-4 w-4 mr-2" />
                Run Now
              </button>
              <button className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Template Modal */}
      {showCreateTemplate && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-6">Create Export Template</h3>
            
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Template Name
                  </label>
                  <input
                    type="text"
                    value={newTemplate.name}
                    onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="Enter template name"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Data Type
                  </label>
                  <select
                    value={newTemplate.data_type}
                    onChange={(e) => setNewTemplate({ ...newTemplate, data_type: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  >
                    <option value="meetings">Meetings</option>
                    <option value="tasks">Tasks</option>
                    <option value="users">Users</option>
                    <option value="analytics">Analytics</option>
                    <option value="audit_logs">Audit Logs</option>
                  </select>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <textarea
                  value={newTemplate.description}
                  onChange={(e) => setNewTemplate({ ...newTemplate, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  rows={3}
                  placeholder="Describe what this template exports..."
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Export Format
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['csv', 'excel', 'pdf', 'json'] as const).map((format) => (
                    <button
                      key={format}
                      onClick={() => setNewTemplate({ ...newTemplate, format })}
                      className={`flex items-center justify-center px-3 py-2 border rounded-md text-sm font-medium ${
                        newTemplate.format === format
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {getFormatIcon(format)}
                      <span className="ml-2">{format.toUpperCase()}</span>
                    </button>
                  ))}
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Fields to Include
                </label>
                <div className="border border-gray-300 rounded-md p-3 max-h-48 overflow-y-auto">
                  <div className="space-y-2">
                    {exportService.getAvailableFields(newTemplate.data_type)?.map((field) => (
                      <label key={field} className="flex items-center">
                        <input
                          type="checkbox"
                          checked={newTemplate.fields.includes(field)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewTemplate({ 
                                ...newTemplate, 
                                fields: [...newTemplate.fields, field] 
                              });
                            } else {
                              setNewTemplate({ 
                                ...newTemplate, 
                                fields: newTemplate.fields.filter(f => f !== field) 
                              });
                            }
                          }}
                          className="mr-2"
                        />
                        <span className="text-sm text-gray-700">
                          {field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="text-sm font-medium text-gray-700">
                    Scheduled Export
                  </label>
                  <button
                    onClick={() => setNewTemplate({ 
                      ...newTemplate, 
                      schedule: { 
                        ...newTemplate.schedule, 
                        enabled: !newTemplate.schedule.enabled 
                      } 
                    })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      newTemplate.schedule.enabled ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        newTemplate.schedule.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                
                {newTemplate.schedule.enabled && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-4 border-l-2 border-blue-200">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Frequency
                      </label>
                      <select
                        value={newTemplate.schedule.frequency}
                        onChange={(e) => setNewTemplate({ 
                          ...newTemplate, 
                          schedule: { 
                            ...newTemplate.schedule, 
                            frequency: e.target.value as 'daily' | 'weekly' | 'monthly' 
                          } 
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Time
                      </label>
                      <input
                        type="time"
                        value={newTemplate.schedule.time}
                        onChange={(e) => setNewTemplate({ 
                          ...newTemplate, 
                          schedule: { 
                            ...newTemplate.schedule, 
                            time: e.target.value 
                          } 
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-8">
              <button
                onClick={() => setShowCreateTemplate(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={createTemplate}
                disabled={!newTemplate.name.trim() || newTemplate.fields.length === 0}
                className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
              >
                Create Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const tabs = [
    { id: 'export', name: 'Exports', icon: Download },
    { id: 'templates', name: 'Templates', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Data Export</h1>
        <p className="text-gray-600 mt-2">
          Export your data in various formats for analysis and reporting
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
        {activeTab === 'export' && <ExportTab />}
        {activeTab === 'templates' && <TemplatesTab />}
      </div>
    </div>
  );
};

export default DataExport;