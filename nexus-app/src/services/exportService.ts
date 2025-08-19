import { supabase } from '../utils/supabase';
import type { Meeting, Task, User, AnalyticsEvent, AuditLog } from '../types';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';

export interface ExportJob {
  id: string;
  type: 'meetings' | 'tasks' | 'users' | 'analytics' | 'audit_logs' | 'custom';
  format: 'csv' | 'pdf' | 'excel' | 'json';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  title: string;
  description: string;
  filters: Record<string, any>;
  file_size?: number;
  download_url?: string;
  created_at: string;
  completed_at?: string;
  expires_at?: string;
  created_by: string;
  organization_id: string;
}

export interface ExportTemplate {
  id: string;
  name: string;
  description: string;
  data_type: string;
  format: string;
  fields: string[];
  filters: Record<string, any>;
  organization_id: string;
  created_by: string;
  schedule?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'monthly';
    time: string;
    recipients: string[];
  };
}

export interface ExportConfig {
  fields: string[];
  filters: Record<string, any>;
  dateRange?: {
    start: string;
    end: string;
  };
  limit?: number;
  includeHeaders?: boolean;
}

class ExportService {
  private jobs = new Map<string, ExportJob>();
  private templates = new Map<string, ExportTemplate>();

  // Job Management
  async createExportJob(
    type: ExportJob['type'],
    format: ExportJob['format'],
    config: ExportConfig,
    organizationId: string,
    userId: string,
    title?: string,
    description?: string
  ): Promise<string> {
    const jobId = `export_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const job: ExportJob = {
      id: jobId,
      type,
      format,
      status: 'pending',
      title: title || `${type.charAt(0).toUpperCase() + type.slice(1)} Export`,
      description: description || `Export of ${type} data`,
      filters: {
        ...config.filters,
        fields: config.fields,
        dateRange: config.dateRange
      },
      created_at: new Date().toISOString(),
      created_by: userId,
      organization_id: organizationId
    };

    this.jobs.set(jobId, job);

    // Store in database
    try {
      const { error } = await supabase
        .from('export_jobs')
        .insert({
          id: jobId,
          type,
          format,
          status: 'pending',
          title: job.title,
          description: job.description,
          filters: job.filters,
          created_by: userId,
          organization_id: organizationId,
          created_at: job.created_at
        });

      if (error) {
        console.error('Error storing export job:', error);
      }
    } catch (error) {
      console.error('Database error:', error);
    }

    // Start processing asynchronously
    this.processExportJob(jobId);
    
    return jobId;
  }

  async getExportJobs(organizationId: string, userId?: string): Promise<ExportJob[]> {
    try {
      let query = supabase
        .from('export_jobs')
        .select('*')
        .eq('organization_id', organizationId)
        .order('created_at', { ascending: false });

      if (userId) {
        query = query.eq('created_by', userId);
      }

      const { data, error } = await query;
      
      if (error) {
        console.error('Error fetching export jobs:', error);
        return Array.from(this.jobs.values()).filter(job => 
          job.organization_id === organizationId && 
          (!userId || job.created_by === userId)
        );
      }

      return data || [];
    } catch (error) {
      console.error('Database error:', error);
      return Array.from(this.jobs.values()).filter(job => 
        job.organization_id === organizationId && 
        (!userId || job.created_by === userId)
      );
    }
  }

  async getExportJob(jobId: string): Promise<ExportJob | null> {
    const localJob = this.jobs.get(jobId);
    if (localJob) return localJob;

    try {
      const { data, error } = await supabase
        .from('export_jobs')
        .select('*')
        .eq('id', jobId)
        .single();

      if (error || !data) return null;
      return data as ExportJob;
    } catch (error) {
      console.error('Error fetching export job:', error);
      return null;
    }
  }

  async deleteExportJob(jobId: string): Promise<void> {
    this.jobs.delete(jobId);
    
    try {
      const { error } = await supabase
        .from('export_jobs')
        .delete()
        .eq('id', jobId);

      if (error) {
        console.error('Error deleting export job:', error);
      }
    } catch (error) {
      console.error('Database error:', error);
    }
  }

  // Data Export Functions
  private async processExportJob(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId) || await this.getExportJob(jobId);
    if (!job) return;

    try {
      // Update status to processing
      await this.updateJobStatus(jobId, 'processing');

      // Fetch data based on type
      const data = await this.fetchDataForExport(job);
      
      // Generate file based on format
      const fileInfo = await this.generateExportFile(data, job);
      
      // Update job with completion info
      await this.updateJobStatus(jobId, 'completed', {
        file_size: fileInfo.size,
        download_url: fileInfo.url,
        completed_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
      });
    } catch (error) {
      console.error('Error processing export job:', error);
      await this.updateJobStatus(jobId, 'failed');
    }
  }

  private async fetchDataForExport(job: ExportJob): Promise<any[]> {
    const { type, filters, organization_id } = job;
    const { fields, dateRange, limit = 10000 } = filters;

    try {
      let query = supabase.from(this.getTableName(type));
      
      // Select specific fields if provided
      if (fields && fields.length > 0) {
        query = query.select(fields.join(','));
      } else {
        query = query.select('*');
      }
      
      // Filter by organization
      query = query.eq('organization_id', organization_id);
      
      // Apply date range filter
      if (dateRange && dateRange.start && dateRange.end) {
        const dateField = this.getDateField(type);
        query = query
          .gte(dateField, dateRange.start)
          .lte(dateField, dateRange.end);
      }
      
      // Apply additional filters
      Object.entries(filters).forEach(([key, value]) => {
        if (key !== 'fields' && key !== 'dateRange' && value !== undefined) {
          if (Array.isArray(value)) {
            query = query.in(key, value);
          } else {
            query = query.eq(key, value);
          }
        }
      });
      
      // Apply limit
      query = query.limit(limit);
      
      const { data, error } = await query;
      
      if (error) {
        console.error('Error fetching data for export:', error);
        return [];
      }
      
      return data || [];
    } catch (error) {
      console.error('Database error during export:', error);
      return [];
    }
  }

  private async generateExportFile(data: any[], job: ExportJob): Promise<{ size: number; url: string }> {
    const { format, title } = job;
    const filename = `${title.toLowerCase().replace(/\s+/g, '_')}_${Date.now()}.${format}`;
    
    let content: string;
    let mimeType: string;
    
    switch (format) {
      case 'csv':
        content = this.generateCSV(data);
        mimeType = 'text/csv';
        break;
      case 'json':
        content = JSON.stringify(data, null, 2);
        mimeType = 'application/json';
        break;
      case 'excel':
        content = this.generateExcel(data);
        mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        break;
      case 'pdf':
        content = await this.generatePDF(data, job.title);
        mimeType = 'application/pdf';
        break;
      default:
        throw new Error(`Unsupported format: ${format}`);
    }
    
    // In a real implementation, you would upload to cloud storage
    // For now, we'll simulate the file creation
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    return {
      size: blob.size,
      url: `/exports/${filename}` // This would be the actual cloud storage URL
    };
  }

  private generateCSV(data: any[]): string {
    if (data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','),
      ...data.map(row => 
        headers.map(header => {
          const value = row[header];
          if (value === null || value === undefined) return '';
          if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
            return `"${value.replace(/"/g, '""')}"`;
          }
          return String(value);
        }).join(',')
      )
    ].join('\n');
    
    return csvContent;
  }

  private generateExcel(data: any[]): string {
    // Use xlsx library for proper Excel generation
    try {
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
      return XLSX.write(workbook, { type: 'binary', bookType: 'xlsx' });
    } catch (error) {
      console.error('Error generating Excel file:', error);
      // Fallback to CSV
      return this.generateCSV(data);
    }
  }

  private async generatePDF(data: any[], title: string): Promise<string> {
    // Use jsPDF for proper PDF generation
    try {
      const doc = new jsPDF();
      
      // Add title
      doc.setFontSize(16);
      doc.text(title, 20, 20);
      
      // Add data table
      if (data.length > 0) {
        const headers = Object.keys(data[0]);
        const rows = data.map(item => headers.map(header => String(item[header] || '')));
        
        // Simple table layout
        let yPosition = 40;
        doc.setFontSize(10);
        
        // Headers
        headers.forEach((header, index) => {
          doc.text(header, 20 + (index * 30), yPosition);
        });
        
        yPosition += 10;
        
        // Data rows (limit to prevent overflow)
        rows.slice(0, 20).forEach((row, rowIndex) => {
          row.forEach((cell, cellIndex) => {
            const cellText = String(cell).substring(0, 15); // Truncate long text
            doc.text(cellText, 20 + (cellIndex * 30), yPosition + (rowIndex * 8));
          });
        });
        
        if (rows.length > 20) {
          doc.text(`... and ${rows.length - 20} more rows`, 20, yPosition + (20 * 8) + 10);
        }
      }
      
      return doc.output('datauristring');
    } catch (error) {
      console.error('Error generating PDF:', error);
      // Fallback to text content
      const content = `${title}\n${'='.repeat(title.length)}\n\n${JSON.stringify(data, null, 2)}`;
      return content;
    }
  }

  private async updateJobStatus(
    jobId: string, 
    status: ExportJob['status'], 
    updates: Partial<ExportJob> = {}
  ): Promise<void> {
    const job = this.jobs.get(jobId);
    if (job) {
      Object.assign(job, { status, ...updates });
    }

    try {
      const { error } = await supabase
        .from('export_jobs')
        .update({ status, ...updates })
        .eq('id', jobId);

      if (error) {
        console.error('Error updating job status:', error);
      }
    } catch (error) {
      console.error('Database error:', error);
    }
  }

  private getTableName(type: ExportJob['type']): string {
    const tableMap = {
      meetings: 'meetings',
      tasks: 'tasks',
      users: 'profiles',
      analytics: 'analytics_events',
      audit_logs: 'audit_logs',
      custom: 'custom_data'
    };
    return tableMap[type] || type;
  }

  private getDateField(type: ExportJob['type']): string {
    const dateFieldMap = {
      meetings: 'start_time',
      tasks: 'created_at',
      users: 'created_at',
      analytics: 'created_at',
      audit_logs: 'created_at',
      custom: 'created_at'
    };
    return dateFieldMap[type] || 'created_at';
  }

  // Template Management
  async createTemplate(template: Omit<ExportTemplate, 'id'>): Promise<string> {
    const templateId = `template_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newTemplate: ExportTemplate = {
      id: templateId,
      ...template
    };

    this.templates.set(templateId, newTemplate);

    try {
      const { error } = await supabase
        .from('export_templates')
        .insert(newTemplate);

      if (error) {
        console.error('Error storing export template:', error);
      }
    } catch (error) {
      console.error('Database error:', error);
    }

    return templateId;
  }

  async getTemplates(organizationId: string): Promise<ExportTemplate[]> {
    try {
      const { data, error } = await supabase
        .from('export_templates')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name');

      if (error) {
        console.error('Error fetching templates:', error);
        return Array.from(this.templates.values()).filter(t => t.organization_id === organizationId);
      }

      return data || [];
    } catch (error) {
      console.error('Database error:', error);
      return Array.from(this.templates.values()).filter(t => t.organization_id === organizationId);
    }
  }

  async runTemplate(templateId: string, userId: string): Promise<string> {
    const template = this.templates.get(templateId) || await this.getTemplate(templateId);
    if (!template) {
      throw new Error('Template not found');
    }

    return this.createExportJob(
      template.data_type as ExportJob['type'],
      template.format as ExportJob['format'],
      {
        fields: template.fields,
        filters: template.filters
      },
      template.organization_id,
      userId,
      template.name,
      template.description
    );
  }

  private async getTemplate(templateId: string): Promise<ExportTemplate | null> {
    try {
      const { data, error } = await supabase
        .from('export_templates')
        .select('*')
        .eq('id', templateId)
        .single();

      if (error || !data) return null;
      return data as ExportTemplate;
    } catch (error) {
      console.error('Error fetching template:', error);
      return null;
    }
  }

  // Utility Methods
  async downloadExport(jobId: string): Promise<void> {
    const job = await this.getExportJob(jobId);
    if (!job || !job.download_url) {
      throw new Error('Export not available for download');
    }

    // In a real implementation, this would handle the actual file download
    // For now, we'll simulate it
    console.log(`Downloading export: ${job.download_url}`);
    
    // Create a temporary download link
    const link = document.createElement('a');
    link.href = job.download_url;
    link.download = `${job.title}.${job.format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  getAvailableFields(dataType: string): string[] {
    const fieldMap = {
      meetings: [
        'id', 'title', 'description', 'start_time', 'end_time', 'duration',
        'participants', 'recording_url', 'transcript', 'summary', 'action_items',
        'created_by', 'created_at', 'updated_at', 'status', 'meeting_type'
      ],
      tasks: [
        'id', 'title', 'description', 'status', 'priority', 'due_date',
        'assigned_to', 'created_by', 'meeting_id', 'completed_at',
        'created_at', 'updated_at', 'tags', 'estimated_hours'
      ],
      users: [
        'id', 'email', 'name', 'role', 'department', 'last_login',
        'created_at', 'updated_at', 'is_active', 'preferences',
        'total_meetings', 'total_tasks'
      ],
      analytics: [
        'id', 'event_type', 'user_id', 'session_id', 'timestamp',
        'properties', 'page_url', 'user_agent', 'ip_address',
        'duration', 'created_at'
      ],
      audit_logs: [
        'id', 'user_id', 'action', 'resource_type', 'resource_id',
        'details', 'ip_address', 'user_agent', 'created_at'
      ]
    };
    
    return fieldMap[dataType as keyof typeof fieldMap] || [];
  }
}

export const exportService = new ExportService();
export type { ExportConfig };