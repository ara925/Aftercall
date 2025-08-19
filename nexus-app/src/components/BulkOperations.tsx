import React, { useState, useRef, useCallback } from 'react';
import { 
  Upload, 
  Download, 
  Users, 
  Calendar, 
  FileText, 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  RefreshCw, 
  Trash2, 
  Edit, 
  Eye, 
  Filter, 
  Search, 
  MoreHorizontal,
  UserPlus,
  CalendarPlus,
  FileSpreadsheet,
  Database,
  Settings,
  Play,
  Pause,
  Square
} from 'lucide-react';
import type { User, Meeting, Task } from '../types';

interface BulkOperationsProps {
  user: any;
  organization: any;
}

interface BulkJob {
  id: string;
  type: 'user_import' | 'meeting_import' | 'task_import' | 'user_update' | 'meeting_update' | 'meeting_delete' | 'user_delete';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'paused';
  title: string;
  description: string;
  total_items: number;
  processed_items: number;
  successful_items: number;
  failed_items: number;
  errors: Array<{
    row: number;
    field: string;
    message: string;
    data: any;
  }>;
  file_name?: string;
  file_size?: number;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  created_by: string;
  preview_data?: any[];
  validation_errors?: Array<{
    row: number;
    errors: string[];
  }>;
}

interface ImportTemplate {
  id: string;
  name: string;
  type: 'users' | 'meetings' | 'tasks';
  description: string;
  required_fields: string[];
  optional_fields: string[];
  field_mappings: Record<string, string>;
  validation_rules: Record<string, any>;
  sample_data: Record<string, any>;
}

const BulkOperations: React.FC<BulkOperationsProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('import');
  const [loading, setLoading] = useState(false);
  const [bulkJobs, setBulkJobs] = useState<BulkJob[]>([]);
  const [importTemplates, setImportTemplates] = useState<ImportTemplate[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [importType, setImportType] = useState<'users' | 'meetings' | 'tasks'>('users');
  const [fieldMappings, setFieldMappings] = useState<Record<string, string>>({});
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [validationErrors, setValidationErrors] = useState<Array<{ row: number; errors: string[] }>>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [showFieldMapping, setShowFieldMapping] = useState(false);
  const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mock data for demonstration
  React.useEffect(() => {
    loadBulkData();
  }, [organization]);

  const loadBulkData = async () => {
    setLoading(true);
    try {
      // Mock bulk jobs
      const mockJobs: BulkJob[] = [
        {
          id: 'job-1',
          type: 'user_import',
          status: 'completed',
          title: 'Employee Onboarding - Q1 2024',
          description: 'Import new employees from HR system',
          total_items: 150,
          processed_items: 150,
          successful_items: 147,
          failed_items: 3,
          errors: [
            { row: 23, field: 'email', message: 'Invalid email format', data: { email: 'invalid-email' } },
            { row: 67, field: 'department', message: 'Department not found', data: { department: 'Unknown Dept' } },
            { row: 89, field: 'role', message: 'Invalid role specified', data: { role: 'SuperUser' } }
          ],
          file_name: 'employees_q1_2024.csv',
          file_size: 45000,
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          started_at: new Date(Date.now() - 1.8 * 60 * 60 * 1000).toISOString(),
          completed_at: new Date(Date.now() - 1.5 * 60 * 60 * 1000).toISOString(),
          created_by: user?.id || 'user-1'
        },
        {
          id: 'job-2',
          type: 'meeting_import',
          status: 'processing',
          title: 'Meeting Migration from Legacy System',
          description: 'Migrating historical meeting data',
          total_items: 500,
          processed_items: 320,
          successful_items: 315,
          failed_items: 5,
          errors: [
            { row: 45, field: 'start_time', message: 'Invalid date format', data: { start_time: '2024-13-45' } },
            { row: 78, field: 'participants', message: 'User not found', data: { participants: 'unknown@company.com' } }
          ],
          file_name: 'legacy_meetings.xlsx',
          file_size: 125000,
          created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
          started_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
          created_by: user?.id || 'user-1'
        },
        {
          id: 'job-3',
          type: 'user_update',
          status: 'failed',
          title: 'Department Restructure Update',
          description: 'Update user departments after reorganization',
          total_items: 75,
          processed_items: 25,
          successful_items: 20,
          failed_items: 5,
          errors: [
            { row: 12, field: 'new_department', message: 'Department does not exist', data: { new_department: 'AI Research' } },
            { row: 18, field: 'manager_id', message: 'Manager not found', data: { manager_id: 'mgr-999' } }
          ],
          file_name: 'department_updates.csv',
          file_size: 8500,
          created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          started_at: new Date(Date.now() - 2.8 * 60 * 60 * 1000).toISOString(),
          created_by: user?.id || 'user-1'
        },
        {
          id: 'job-4',
          type: 'meeting_delete',
          status: 'paused',
          title: 'Cleanup Old Test Meetings',
          description: 'Remove test meetings from development phase',
          total_items: 200,
          processed_items: 50,
          successful_items: 50,
          failed_items: 0,
          errors: [],
          created_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
          started_at: new Date(Date.now() - 5.5 * 60 * 60 * 1000).toISOString(),
          created_by: user?.id || 'user-1'
        }
      ];

      // Mock import templates
      const mockTemplates: ImportTemplate[] = [
        {
          id: 'template-users-1',
          name: 'Standard User Import',
          type: 'users',
          description: 'Standard template for importing users with basic information',
          required_fields: ['email', 'name', 'role'],
          optional_fields: ['department', 'manager_email', 'phone', 'start_date', 'location'],
          field_mappings: {
            'email': 'email',
            'name': 'full_name',
            'role': 'user_role',
            'department': 'dept_name',
            'manager_email': 'manager_email',
            'phone': 'phone_number',
            'start_date': 'employment_start_date',
            'location': 'office_location'
          },
          validation_rules: {
            email: { type: 'email', required: true },
            name: { type: 'string', required: true, min_length: 2 },
            role: { type: 'enum', required: true, values: ['admin', 'manager', 'user'] },
            department: { type: 'string', required: false },
            phone: { type: 'phone', required: false }
          },
          sample_data: {
            email: 'john.doe@company.com',
            name: 'John Doe',
            role: 'user',
            department: 'Engineering',
            manager_email: 'jane.smith@company.com',
            phone: '+1-555-0123',
            start_date: '2024-01-15',
            location: 'New York'
          }
        },
        {
          id: 'template-meetings-1',
          name: 'Meeting Import Template',
          type: 'meetings',
          description: 'Template for importing meeting data with participants and details',
          required_fields: ['title', 'start_time', 'end_time', 'organizer_email'],
          optional_fields: ['description', 'location', 'participants', 'meeting_type', 'recording_url'],
          field_mappings: {
            'title': 'meeting_title',
            'start_time': 'start_datetime',
            'end_time': 'end_datetime',
            'organizer_email': 'organizer',
            'description': 'meeting_description',
            'location': 'meeting_location',
            'participants': 'attendee_emails',
            'meeting_type': 'type',
            'recording_url': 'recording_link'
          },
          validation_rules: {
            title: { type: 'string', required: true, min_length: 3 },
            start_time: { type: 'datetime', required: true },
            end_time: { type: 'datetime', required: true },
            organizer_email: { type: 'email', required: true },
            participants: { type: 'email_list', required: false }
          },
          sample_data: {
            title: 'Weekly Team Standup',
            start_time: '2024-01-15T09:00:00Z',
            end_time: '2024-01-15T09:30:00Z',
            organizer_email: 'team.lead@company.com',
            description: 'Weekly team synchronization meeting',
            location: 'Conference Room A',
            participants: 'john@company.com,jane@company.com,bob@company.com',
            meeting_type: 'standup',
            recording_url: 'https://recordings.company.com/meeting-123'
          }
        },
        {
          id: 'template-tasks-1',
          name: 'Task Import Template',
          type: 'tasks',
          description: 'Template for importing tasks and action items',
          required_fields: ['title', 'assigned_to_email', 'status'],
          optional_fields: ['description', 'due_date', 'priority', 'meeting_id', 'tags'],
          field_mappings: {
            'title': 'task_title',
            'assigned_to_email': 'assignee',
            'status': 'task_status',
            'description': 'task_description',
            'due_date': 'deadline',
            'priority': 'task_priority',
            'meeting_id': 'related_meeting',
            'tags': 'task_tags'
          },
          validation_rules: {
            title: { type: 'string', required: true, min_length: 3 },
            assigned_to_email: { type: 'email', required: true },
            status: { type: 'enum', required: true, values: ['pending', 'in_progress', 'completed', 'cancelled'] },
            priority: { type: 'enum', required: false, values: ['low', 'medium', 'high', 'urgent'] },
            due_date: { type: 'date', required: false }
          },
          sample_data: {
            title: 'Update project documentation',
            assigned_to_email: 'developer@company.com',
            status: 'pending',
            description: 'Update the API documentation with new endpoints',
            due_date: '2024-01-30',
            priority: 'medium',
            meeting_id: 'meeting-123',
            tags: 'documentation,api,urgent'
          }
        }
      ];

      setBulkJobs(mockJobs);
      setImportTemplates(mockTemplates);
    } catch (error) {
      console.error('Error loading bulk data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      parseFilePreview(file);
    }
  }, []);

  const parseFilePreview = async (file: File) => {
    try {
      const text = await file.text();
      let data: any[] = [];
      
      if (file.name.endsWith('.csv')) {
        const lines = text.split('\n').filter(line => line.trim());
        const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
        
        data = lines.slice(1, 6).map((line, index) => {
          const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
          const row: any = { _row: index + 2 };
          headers.forEach((header, i) => {
            row[header] = values[i] || '';
          });
          return row;
        });
      } else if (file.name.endsWith('.json')) {
        const jsonData = JSON.parse(text);
        data = Array.isArray(jsonData) ? jsonData.slice(0, 5) : [jsonData];
        data = data.map((item, index) => ({ ...item, _row: index + 1 }));
      }
      
      setPreviewData(data);
      setShowPreview(true);
      
      // Auto-detect field mappings if template is selected
      if (selectedTemplate) {
        const template = importTemplates.find(t => t.id === selectedTemplate);
        if (template && data.length > 0) {
          const fileHeaders = Object.keys(data[0]).filter(key => key !== '_row');
          const mappings: Record<string, string> = {};
          
          Object.keys(template.field_mappings).forEach(templateField => {
            const possibleMatches = fileHeaders.filter(header => 
              header.toLowerCase().includes(templateField.toLowerCase()) ||
              templateField.toLowerCase().includes(header.toLowerCase())
            );
            if (possibleMatches.length > 0) {
              mappings[templateField] = possibleMatches[0];
            }
          });
          
          setFieldMappings(mappings);
        }
      }
    } catch (error) {
      console.error('Error parsing file:', error);
      alert('Error parsing file. Please check the file format.');
    }
  };

  const validateData = () => {
    if (!selectedTemplate || previewData.length === 0) return;
    
    const template = importTemplates.find(t => t.id === selectedTemplate);
    if (!template) return;
    
    const errors: Array<{ row: number; errors: string[] }> = [];
    
    previewData.forEach((row, index) => {
      const rowErrors: string[] = [];
      
      // Check required fields
      template.required_fields.forEach(field => {
        const mappedField = fieldMappings[field];
        if (!mappedField || !row[mappedField] || row[mappedField].toString().trim() === '') {
          rowErrors.push(`Required field '${field}' is missing or empty`);
        }
      });
      
      // Validate field formats
      Object.keys(template.validation_rules).forEach(field => {
        const rule = template.validation_rules[field];
        const mappedField = fieldMappings[field];
        const value = mappedField ? row[mappedField] : null;
        
        if (value && value.toString().trim() !== '') {
          if (rule.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            rowErrors.push(`Invalid email format for '${field}'`);
          }
          if (rule.type === 'enum' && rule.values && !rule.values.includes(value.toLowerCase())) {
            rowErrors.push(`Invalid value for '${field}'. Must be one of: ${rule.values.join(', ')}`);
          }
          if (rule.min_length && value.toString().length < rule.min_length) {
            rowErrors.push(`'${field}' must be at least ${rule.min_length} characters`);
          }
        }
      });
      
      if (rowErrors.length > 0) {
        errors.push({ row: row._row || index + 1, errors: rowErrors });
      }
    });
    
    setValidationErrors(errors);
  };

  const startImport = async () => {
    if (!selectedFile || !selectedTemplate || Object.keys(fieldMappings).length === 0) {
      alert('Please select a file, template, and configure field mappings.');
      return;
    }
    
    try {
      const template = importTemplates.find(t => t.id === selectedTemplate);
      if (!template) return;
      
      const newJob: BulkJob = {
        id: `job-${Date.now()}`,
        type: `${importType}_import` as BulkJob['type'],
        status: 'pending',
        title: `Import ${importType} from ${selectedFile.name}`,
        description: `Bulk import using template: ${template.name}`,
        total_items: previewData.length * 10, // Simulate larger dataset
        processed_items: 0,
        successful_items: 0,
        failed_items: 0,
        errors: [],
        file_name: selectedFile.name,
        file_size: selectedFile.size,
        created_at: new Date().toISOString(),
        created_by: user?.id || 'user-1',
        preview_data: previewData,
        validation_errors: validationErrors
      };
      
      setBulkJobs([newJob, ...bulkJobs]);
      
      // Reset form
      setSelectedFile(null);
      setSelectedTemplate('');
      setFieldMappings({});
      setPreviewData([]);
      setValidationErrors([]);
      setShowPreview(false);
      setShowFieldMapping(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      // Simulate processing
      setTimeout(() => {
        setBulkJobs(prev => prev.map(job => 
          job.id === newJob.id 
            ? { ...job, status: 'processing' as const, started_at: new Date().toISOString() }
            : job
        ));
      }, 1000);
      
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setBulkJobs(prev => {
          const job = prev.find(j => j.id === newJob.id);
          if (!job || job.status !== 'processing') {
            clearInterval(progressInterval);
            return prev;
          }
          
          const newProcessed = Math.min(job.processed_items + Math.floor(Math.random() * 10) + 5, job.total_items);
          const newSuccessful = Math.floor(newProcessed * 0.95);
          const newFailed = newProcessed - newSuccessful;
          
          return prev.map(j => 
            j.id === newJob.id 
              ? { 
                  ...j, 
                  processed_items: newProcessed,
                  successful_items: newSuccessful,
                  failed_items: newFailed
                }
              : j
          );
        });
      }, 2000);
      
      // Complete the job
      setTimeout(() => {
        clearInterval(progressInterval);
        setBulkJobs(prev => prev.map(job => 
          job.id === newJob.id 
            ? { 
                ...job, 
                status: 'completed' as const,
                completed_at: new Date().toISOString(),
                processed_items: job.total_items,
                successful_items: Math.floor(job.total_items * 0.95),
                failed_items: Math.floor(job.total_items * 0.05)
              }
            : job
        ));
      }, 15000);
    } catch (error) {
      console.error('Error starting import:', error);
    }
  };

  const pauseJob = async (jobId: string) => {
    setBulkJobs(prev => prev.map(job => 
      job.id === jobId && job.status === 'processing'
        ? { ...job, status: 'paused' as const }
        : job
    ));
  };

  const resumeJob = async (jobId: string) => {
    setBulkJobs(prev => prev.map(job => 
      job.id === jobId && job.status === 'paused'
        ? { ...job, status: 'processing' as const }
        : job
    ));
  };

  const cancelJob = async (jobId: string) => {
    setBulkJobs(prev => prev.map(job => 
      job.id === jobId && (job.status === 'processing' || job.status === 'paused')
        ? { ...job, status: 'failed' as const }
        : job
    ));
  };

  const deleteJob = async (jobId: string) => {
    setBulkJobs(prev => prev.filter(job => job.id !== jobId));
  };

  const downloadTemplate = (template: ImportTemplate) => {
    const headers = [...template.required_fields, ...template.optional_fields];
    const sampleRow = headers.map(field => template.sample_data[field] || '');
    
    const csvContent = [headers.join(','), sampleRow.join(',')].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.name.toLowerCase().replace(/\s+/g, '_')}_template.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getStatusIcon = (status: BulkJob['status']) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'processing':
        return <RefreshCw className="h-5 w-5 text-blue-600 animate-spin" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-red-600" />;
      case 'paused':
        return <Pause className="h-5 w-5 text-yellow-600" />;
      case 'pending':
        return <AlertTriangle className="h-5 w-5 text-gray-600" />;
      default:
        return <AlertTriangle className="h-5 w-5 text-gray-600" />;
    }
  };

  const getTypeIcon = (type: BulkJob['type']) => {
    switch (type) {
      case 'user_import':
      case 'user_update':
      case 'user_delete':
        return <Users className="h-5 w-5 text-blue-600" />;
      case 'meeting_import':
      case 'meeting_update':
      case 'meeting_delete':
        return <Calendar className="h-5 w-5 text-green-600" />;
      case 'task_import':
        return <FileText className="h-5 w-5 text-purple-600" />;
      default:
        return <Database className="h-5 w-5 text-gray-600" />;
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

  const filteredJobs = bulkJobs.filter(job => {
    const matchesSearch = job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         job.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || job.status === statusFilter;
    const matchesType = typeFilter === 'all' || job.type.includes(typeFilter);
    
    return matchesSearch && matchesStatus && matchesType;
  });

  const ImportTab = () => (
    <div className="space-y-6">
      <div className="bg-white border rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-6">Import Data</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Configuration */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Import Type
              </label>
              <select
                value={importType}
                onChange={(e) => {
                  setImportType(e.target.value as 'users' | 'meetings' | 'tasks');
                  setSelectedTemplate('');
                  setFieldMappings({});
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                <option value="users">Users</option>
                <option value="meetings">Meetings</option>
                <option value="tasks">Tasks</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Import Template
              </label>
              <div className="flex space-x-2">
                <select
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
                >
                  <option value="">Select a template...</option>
                  {importTemplates
                    .filter(t => t.type === importType)
                    .map(template => (
                      <option key={template.id} value={template.id}>
                        {template.name}
                      </option>
                    ))
                  }
                </select>
                {selectedTemplate && (
                  <button
                    onClick={() => {
                      const template = importTemplates.find(t => t.id === selectedTemplate);
                      if (template) downloadTemplate(template);
                    }}
                    className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
              </div>
              {selectedTemplate && (
                <div className="mt-2 p-3 bg-blue-50 rounded-md">
                  <p className="text-sm text-blue-800">
                    {importTemplates.find(t => t.id === selectedTemplate)?.description}
                  </p>
                </div>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select File
              </label>
              <div className="flex items-center space-x-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,.json"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center px-4 py-2 border-2 border-dashed border-gray-300 rounded-md text-sm font-medium text-gray-600 hover:border-gray-400 hover:text-gray-700"
                >
                  <Upload className="h-5 w-5 mr-2" />
                  {selectedFile ? selectedFile.name : 'Choose file...'}
                </button>
                {selectedFile && (
                  <span className="text-sm text-gray-500">
                    {formatFileSize(selectedFile.size)}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Supported formats: CSV, Excel (.xlsx, .xls), JSON
              </p>
            </div>
            
            {selectedFile && selectedTemplate && (
              <div className="flex space-x-2">
                <button
                  onClick={() => setShowFieldMapping(true)}
                  className="flex-1 inline-flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <Settings className="h-4 w-4 mr-2" />
                  Configure Fields
                </button>
                <button
                  onClick={validateData}
                  className="flex-1 inline-flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Validate Data
                </button>
              </div>
            )}
            
            {Object.keys(fieldMappings).length > 0 && (
              <button
                onClick={startImport}
                disabled={validationErrors.length > 0}
                className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="h-4 w-4 mr-2" />
                Start Import
              </button>
            )}
          </div>
          
          {/* Right Column - Preview */}
          <div>
            {showPreview && previewData.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-gray-900 mb-3">Data Preview</h4>
                <div className="border border-gray-200 rounded-md overflow-hidden">
                  <div className="max-h-64 overflow-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          {Object.keys(previewData[0]).filter(key => key !== '_row').map(header => (
                            <th key={header} className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                              {header}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {previewData.map((row, index) => (
                          <tr key={index}>
                            {Object.keys(row).filter(key => key !== '_row').map(key => (
                              <td key={key} className="px-3 py-2 whitespace-nowrap text-sm text-gray-900">
                                {row[key]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  Showing first 5 rows of {previewData.length} total rows
                </p>
              </div>
            )}
            
            {validationErrors.length > 0 && (
              <div className="mt-4">
                <h4 className="text-sm font-medium text-red-900 mb-3">Validation Errors</h4>
                <div className="bg-red-50 border border-red-200 rounded-md p-3 max-h-48 overflow-y-auto">
                  {validationErrors.map((error, index) => (
                    <div key={index} className="mb-2 last:mb-0">
                      <div className="text-sm font-medium text-red-800">Row {error.row}:</div>
                      <ul className="text-sm text-red-700 ml-4">
                        {error.errors.map((err, errIndex) => (
                          <li key={errIndex}>• {err}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Field Mapping Modal */}
      {showFieldMapping && selectedTemplate && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-6">Configure Field Mappings</h3>
            
            {(() => {
              const template = importTemplates.find(t => t.id === selectedTemplate);
              if (!template || previewData.length === 0) return null;
              
              const fileHeaders = Object.keys(previewData[0]).filter(key => key !== '_row');
              
              return (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-3">Required Fields</h4>
                      <div className="space-y-3">
                        {template.required_fields.map(field => (
                          <div key={field}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              {field} *
                            </label>
                            <select
                              value={fieldMappings[field] || ''}
                              onChange={(e) => setFieldMappings({ ...fieldMappings, [field]: e.target.value })}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            >
                              <option value="">Select file column...</option>
                              {fileHeaders.map(header => (
                                <option key={header} value={header}>{header}</option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-3">Optional Fields</h4>
                      <div className="space-y-3">
                        {template.optional_fields.map(field => (
                          <div key={field}>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              {field}
                            </label>
                            <select
                              value={fieldMappings[field] || ''}
                              onChange={(e) => setFieldMappings({ ...fieldMappings, [field]: e.target.value })}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            >
                              <option value="">Select file column...</option>
                              {fileHeaders.map(header => (
                                <option key={header} value={header}>{header}</option>
                              ))}
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-end space-x-3 mt-8">
                    <button
                      onClick={() => setShowFieldMapping(false)}
                      className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        setShowFieldMapping(false);
                        validateData();
                      }}
                      className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
                    >
                      Save Mappings
                    </button>
                  </div>
                </div>
              );
            })()
            }
          </div>
        </div>
      )}
    </div>
  );

  const JobsTab = () => (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white border rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
                placeholder="Search jobs..."
              />
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="paused">Paused</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Type
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="all">All Types</option>
              <option value="user">User Operations</option>
              <option value="meeting">Meeting Operations</option>
              <option value="task">Task Operations</option>
            </select>
          </div>
          
          <div className="flex items-end">
            <button
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('all');
                setTypeFilter('all');
              }}
              className="w-full px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Jobs List */}
      <div className="bg-white shadow-sm border rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Job
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Progress
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Results
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredJobs.map((job) => {
              const progressPercent = job.total_items > 0 ? (job.processed_items / job.total_items) * 100 : 0;
              
              return (
                <tr key={job.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">{job.title}</div>
                      <div className="text-sm text-gray-500">{job.description}</div>
                      {job.file_name && (
                        <div className="text-xs text-gray-400 mt-1">
                          {job.file_name} ({job.file_size ? formatFileSize(job.file_size) : 'Unknown size'})
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      {getTypeIcon(job.type)}
                      <span className="text-sm text-gray-900 capitalize">
                        {job.type.replace('_', ' ')}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(job.status)}
                      <span className="text-sm text-gray-900 capitalize">{job.status}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="w-full">
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>{job.processed_items} / {job.total_items}</span>
                        <span>{progressPercent.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className={`h-2 rounded-full transition-all duration-300 ${
                            job.status === 'completed' ? 'bg-green-600' :
                            job.status === 'failed' ? 'bg-red-600' :
                            job.status === 'processing' ? 'bg-blue-600' :
                            'bg-gray-400'
                          }`}
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      <div className="text-green-600">✓ {job.successful_items}</div>
                      {job.failed_items > 0 && (
                        <div className="text-red-600">✗ {job.failed_items}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {formatTimeAgo(job.created_at)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex space-x-2">
                      {job.status === 'processing' && (
                        <button
                          onClick={() => pauseJob(job.id)}
                          className="text-yellow-600 hover:text-yellow-900"
                        >
                          <Pause className="h-4 w-4" />
                        </button>
                      )}
                      {job.status === 'paused' && (
                        <button
                          onClick={() => resumeJob(job.id)}
                          className="text-green-600 hover:text-green-900"
                        >
                          <Play className="h-4 w-4" />
                        </button>
                      )}
                      {(job.status === 'processing' || job.status === 'paused') && (
                        <button
                          onClick={() => cancelJob(job.id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          <Square className="h-4 w-4" />
                        </button>
                      )}
                      {job.errors.length > 0 && (
                        <button className="text-blue-600 hover:text-blue-900">
                          <Eye className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => deleteJob(job.id)}
                        className="text-red-600 hover:text-red-900"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  const TemplatesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Import Templates</h3>
        <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
          <UserPlus className="h-4 w-4 mr-2" />
          Create Template
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {importTemplates.map((template) => (
          <div key={template.id} className="bg-white border rounded-lg p-6 shadow-sm">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-center space-x-2">
                {template.type === 'users' && <Users className="h-5 w-5 text-blue-600" />}
                {template.type === 'meetings' && <Calendar className="h-5 w-5 text-green-600" />}
                {template.type === 'tasks' && <FileText className="h-5 w-5 text-purple-600" />}
                <h4 className="text-lg font-medium text-gray-900">{template.name}</h4>
              </div>
            </div>
            
            <p className="text-sm text-gray-600 mb-4">{template.description}</p>
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Type:</span>
                <span className="text-gray-900 capitalize">{template.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Required Fields:</span>
                <span className="text-gray-900">{template.required_fields.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Optional Fields:</span>
                <span className="text-gray-900">{template.optional_fields.length}</span>
              </div>
            </div>
            
            <div className="flex space-x-2 mt-6">
              <button
                onClick={() => downloadTemplate(template)}
                className="flex-1 inline-flex items-center justify-center px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                <Download className="h-4 w-4 mr-2" />
                Download
              </button>
              <button className="px-3 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
                <Edit className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const tabs = [
    { id: 'import', name: 'Import Data', icon: Upload },
    { id: 'jobs', name: 'Bulk Jobs', icon: Database },
    { id: 'templates', name: 'Templates', icon: FileSpreadsheet },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Bulk Operations</h1>
        <p className="text-gray-600 mt-2">
          Import, update, and manage data in bulk with validation and progress tracking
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
        {activeTab === 'import' && <ImportTab />}
        {activeTab === 'jobs' && <JobsTab />}
        {activeTab === 'templates' && <TemplatesTab />}
      </div>
    </div>
  );
};

export default BulkOperations;