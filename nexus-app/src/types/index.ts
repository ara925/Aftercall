// Meeting related types
export interface Meeting {
  id: string;
  title: string;
  description?: string;
  date: string;
  time: string;
  participants: string[];
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  transcript?: string;
  transcript_segments?: TranscriptSegment[];
  recording_url?: string;
  recording_path?: string;
  ai_processed?: boolean;
  public_link_token?: string | null;
  is_public?: boolean;
  expires_at?: string | null;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface TranscriptSegment {
  timestamp: string;
  speaker: string;
  text: string;
}

// Task related types
export interface Task {
  id: string;
  meeting_id: string;
  title: string;
  description?: string;
  assignee?: string;
  due_date?: string;
  status: 'pending' | 'in_progress' | 'completed' | 'overdue';
  priority: 'low' | 'medium' | 'high';
  ai_generated?: boolean;
  source_transcript?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

// Upload related types
export interface UploadProgress {
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  error?: string;
}

// Integration related types
export interface Integration {
  id: string;
  name: string;
  type: 'calendar' | 'task-management' | 'communication' | 'storage';
  status: 'connected' | 'disconnected' | 'error';
  config: Record<string, any>;
}

// User related types
export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: 'admin' | 'user';
  createdAt: Date;
}

// Enterprise User Profile
export interface UserProfile {
  id: string;
  organization_id: string;
  department_id?: string;
  role_id?: string;
  first_name?: string;
  last_name?: string;
  display_name?: string;
  avatar_url?: string;
  phone?: string;
  timezone: string;
  language: string;
  job_title?: string;
  employee_id?: string;
  hire_date?: string;
  status: 'active' | 'inactive' | 'suspended';
  last_login_at?: string;
  mfa_enabled: boolean;
  mfa_secret?: string;
  backup_codes?: string[];
  preferences: Record<string, any>;
  created_at: string;
  updated_at: string;
}

// Organization types
export interface Organization {
  id: string;
  name: string;
  slug: string;
  domain?: string;
  logo_url?: string;
  settings: Record<string, any>;
  subscription_plan: 'free' | 'pro' | 'enterprise';
  subscription_status: 'active' | 'suspended' | 'cancelled';
  max_users: number;
  max_storage_gb: number;
  created_at: string;
  updated_at: string;
}

// Department types
export interface Department {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  parent_department_id?: string;
  manager_id?: string;
  created_at: string;
  updated_at: string;
}

// Role and Permission types
export interface Role {
  id: string;
  organization_id?: string;
  name: string;
  description?: string;
  permissions: string[];
  is_system_role: boolean;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  resource: string;
  action: string;
  conditions?: Record<string, any>;
}

// Session Management
export interface UserSession {
  id: string;
  user_id: string;
  session_token: string;
  device_info?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  expires_at: string;
  last_activity: string;
  is_active: boolean;
  created_at: string;
}

// MFA types
export interface MFASetup {
  secret: string;
  qr_code: string;
  backup_codes: string[];
}

export interface MFAVerification {
  token: string;
  backup_code?: string;
}

// Audit and Security
export interface AuditLog {
  id: string;
  organization_id: string;
  user_id?: string;
  action: string;
  resource_type?: string;
  resource_id?: string;
  details?: Record<string, any>;
  ip_address?: string;
  user_agent?: string;
  created_at: string;
}



// Analytics types
export interface AnalyticsEvent {
  id: string;
  organization_id: string;
  user_id?: string;
  event_type: string;
  event_name: string;
  properties: Record<string, any>;
  session_id?: string;
  created_at: string;
}

export interface MeetingAnalytics {
  id: string;
  meeting_id: string;
  organization_id: string;
  duration_minutes?: number;
  participant_count?: number;
  engagement_score?: number;
  effectiveness_score?: number;
  action_items_count?: number;
  follow_up_rate?: number;
  cost_estimate?: number;
  roi_score?: number;
  created_at: string;
}

// System Configuration
export interface SystemConfiguration {
  id: string;
  organization_id: string;
  category: string;
  key: string;
  value: any;
  description?: string;
  is_encrypted: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

// Data Retention
export interface DataRetentionPolicy {
  id: string;
  organization_id: string;
  resource_type: string;
  retention_days: number;
  auto_delete: boolean;
  archive_before_delete: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

// Workflow Automation
export interface WorkflowTemplate {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  trigger_type: string;
  trigger_config: Record<string, any>;
  actions: WorkflowAction[];
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface WorkflowAction {
  type: string;
  config: Record<string, any>;
  order: number;
}

// Custom Fields
export interface CustomField {
  id: string;
  organization_id: string;
  entity_type: string;
  field_name: string;
  field_type: 'text' | 'number' | 'date' | 'boolean' | 'select' | 'multi_select';
  field_options: Record<string, any>;
  is_required: boolean;
  display_order: number;
  created_by?: string;
  created_at: string;
}

export interface CustomFieldValue {
  id: string;
  custom_field_id: string;
  entity_id: string;
  value: any;
  created_at: string;
  updated_at: string;
}

// API Response types
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Form types
export interface CreateMeetingForm {
  title: string;
  description?: string;
  date: Date;
  startTime: string;
  endTime: string;
  participants: string[];
}

export interface UploadRecordingForm {
  meetingTitle: string;
  meetingDate: string;
  participants: string[];
  description: string;
}

// Chat related types
export interface ChatMessage {
  id: string;
  message: string;
  senderId: string;
  ts: number;
  reactions?: {
    [emoji: string]: {
      count: number;
      users: string[];
    };
  };
  threadId?: string;
  replyTo?: string;
  threadCount?: number;
  lastThreadReply?: number;
  mentions?: string[];
  edited?: boolean;
  editedAt?: number;
  deliveryStatus?: 'sending' | 'sent' | 'delivered' | 'read';
  readBy?: string[];
  readAt?: { [userId: string]: number };
  attachments?: MessageAttachment[];
}

export interface MessageAttachment {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  url: string;
  uploadedAt: Date;
  uploadedBy: string;
}

// AI Automation related types
export interface AIPreferences {
  autoTranscribe: boolean;
  autoAssignTasks: boolean;
}

export interface JobDescription {
  email: string;
  role: string;
}

export interface AIProcessingOptions {
  jobDescriptions?: Record<string, string>;
  autoAssign?: boolean;
}

export interface AIProcessingResult {
  transcript: string;
  segments: TranscriptSegment[];
  tasks: Task[];
}
