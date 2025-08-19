import { supabase } from "../utils/supabase";
import type { 
  AnalyticsEvent, 
  MeetingAnalytics, 
  Meeting, 
  Task 
} from '../types';

export class AnalyticsService {
  // Event Tracking
  async trackEvent(
    eventType: string,
    eventName: string,
    properties: Record<string, any> = {},
    sessionId?: string
  ): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      await supabase.rpc('track_analytics_event', {
        p_organization_id: properties.organization_id,
        p_user_id: user?.id,
        p_event_type: eventType,
        p_event_name: eventName,
        p_properties: properties,
        p_session_id: sessionId
      });
    } catch (error) {
      console.error('Error tracking analytics event:', error);
    }
  }

  // Meeting Analytics
  async calculateMeetingAnalytics(meetingId: string): Promise<MeetingAnalytics | null> {
    try {
      // Get meeting data
      const { data: meeting, error: meetingError } = await supabase
        .from('meetings')
        .select('*')
        .eq('id', meetingId)
        .single();

      if (meetingError) throw meetingError;

      // Get related tasks
      const { data: tasks, error: tasksError } = await supabase
        .from('tasks')
        .select('*')
        .eq('meeting_id', meetingId);

      if (tasksError) throw tasksError;

      // Calculate metrics
      const analytics = await this.computeMeetingMetrics(meeting, tasks || []);

      // Store analytics
      const { data, error } = await supabase
        .from('meeting_analytics')
        .upsert({
          meeting_id: meetingId,
          organization_id: meeting.organization_id,
          ...analytics
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Error calculating meeting analytics:', error);
      return null;
    }
  }

  private async computeMeetingMetrics(
    meeting: Meeting, 
    tasks: Task[]
  ): Promise<Partial<MeetingAnalytics>> {
    const duration = meeting.duration || 0;
    const participantCount = meeting.participants?.length || 0;
    const actionItemsCount = tasks.length;
    
    // Calculate engagement score (0-100)
    let engagementScore = 50; // Base score
    if (meeting.transcript && meeting.transcript.length > 0) {
      engagementScore += 20; // Has transcript
    }
    if (actionItemsCount > 0) {
      engagementScore += 15; // Has action items
    }
    if (meeting.summary) {
      engagementScore += 15; // Has summary
    }
    
    // Calculate effectiveness score (0-100)
    let effectivenessScore = 30; // Base score
    if (actionItemsCount > 0) {
      effectivenessScore += 25; // Has action items
    }
    if (meeting.summary) {
      effectivenessScore += 20; // Has summary
    }
    if (duration > 0 && duration <= 60) {
      effectivenessScore += 15; // Optimal duration
    }
    if (participantCount >= 2 && participantCount <= 8) {
      effectivenessScore += 10; // Optimal participant count
    }
    
    // Calculate follow-up rate (percentage of completed tasks)
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const followUpRate = actionItemsCount > 0 ? (completedTasks / actionItemsCount) * 100 : 0;
    
    // Estimate cost (assuming $50/hour per participant)
    const costEstimate = (duration / 60) * participantCount * 50;
    
    // Calculate ROI score based on effectiveness vs cost
    const roiScore = costEstimate > 0 ? (effectivenessScore / (costEstimate / 100)) : effectivenessScore;
    
    return {
      duration_minutes: duration,
      participant_count: participantCount,
      engagement_score: Math.min(100, engagementScore),
      effectiveness_score: Math.min(100, effectivenessScore),
      action_items_count: actionItemsCount,
      follow_up_rate: followUpRate,
      cost_estimate: costEstimate,
      roi_score: Math.min(100, roiScore)
    };
  }

  // Dashboard Analytics
  async getDashboardAnalytics(
    organizationId: string,
    startDate: string,
    endDate: string
  ): Promise<any> {
    try {
      const [meetingsData, tasksData, eventsData] = await Promise.all([
        this.getMeetingAnalytics(organizationId, startDate, endDate),
        this.getTaskAnalytics(organizationId, startDate, endDate),
        this.getEventAnalytics(organizationId, startDate, endDate)
      ]);

      return {
        meetings: meetingsData,
        tasks: tasksData,
        events: eventsData,
        summary: {
          total_meetings: meetingsData.total_count,
          avg_effectiveness: meetingsData.avg_effectiveness_score,
          total_action_items: tasksData.total_count,
          completion_rate: tasksData.completion_rate,
          total_cost: meetingsData.total_cost,
          avg_roi: meetingsData.avg_roi_score
        }
      };
    } catch (error) {
      console.error('Error getting dashboard analytics:', error);
      return null;
    }
  }

  private async getMeetingAnalytics(
    organizationId: string,
    startDate: string,
    endDate: string
  ): Promise<any> {
    try {
      const { data, error } = await supabase
        .from('meeting_analytics')
        .select(`
          *,
          meetings!inner(created_at, title)
        `)
        .eq('organization_id', organizationId)
        .gte('meetings.created_at', startDate)
        .lte('meetings.created_at', endDate);

      if (error) throw error;

      const totalCount = data?.length || 0;
      const avgEffectiveness = totalCount > 0 
        ? data.reduce((sum, item) => sum + (item.effectiveness_score || 0), 0) / totalCount 
        : 0;
      const totalCost = data?.reduce((sum, item) => sum + (item.cost_estimate || 0), 0) || 0;
      const avgRoi = totalCount > 0 
        ? data.reduce((sum, item) => sum + (item.roi_score || 0), 0) / totalCount 
        : 0;

      return {
        total_count: totalCount,
        avg_effectiveness_score: Math.round(avgEffectiveness),
        total_cost: Math.round(totalCost),
        avg_roi_score: Math.round(avgRoi),
        data: data || []
      };
    } catch (error) {
      console.error('Error getting meeting analytics:', error);
      return { total_count: 0, avg_effectiveness_score: 0, total_cost: 0, avg_roi_score: 0, data: [] };
    }
  }

  private async getTaskAnalytics(
    organizationId: string,
    startDate: string,
    endDate: string
  ): Promise<any> {
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('organization_id', organizationId)
        .gte('created_at', startDate)
        .lte('created_at', endDate);

      if (error) throw error;

      const totalCount = data?.length || 0;
      const completedCount = data?.filter(task => task.status === 'completed').length || 0;
      const completionRate = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

      return {
        total_count: totalCount,
        completed_count: completedCount,
        completion_rate: Math.round(completionRate),
        data: data || []
      };
    } catch (error) {
      console.error('Error getting task analytics:', error);
      return { total_count: 0, completed_count: 0, completion_rate: 0, data: [] };
    }
  }

  private async getEventAnalytics(
    organizationId: string,
    startDate: string,
    endDate: string
  ): Promise<any> {
    try {
      const { data, error } = await supabase
        .from('analytics_events')
        .select('event_type, event_name, created_at')
        .eq('organization_id', organizationId)
        .gte('created_at', startDate)
        .lte('created_at', endDate);

      if (error) throw error;

      // Group events by type
      const eventsByType = (data || []).reduce((acc, event) => {
        acc[event.event_type] = (acc[event.event_type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return {
        total_events: data?.length || 0,
        events_by_type: eventsByType,
        data: data || []
      };
    } catch (error) {
      console.error('Error getting event analytics:', error);
      return { total_events: 0, events_by_type: {}, data: [] };
    }
  }

  // Productivity Insights
  async getProductivityInsights(
    organizationId: string,
    userId?: string,
    period: 'week' | 'month' | 'quarter' = 'month'
  ): Promise<any> {
    try {
      const endDate = new Date();
      const startDate = new Date();
      
      switch (period) {
        case 'week':
          startDate.setDate(endDate.getDate() - 7);
          break;
        case 'month':
          startDate.setMonth(endDate.getMonth() - 1);
          break;
        case 'quarter':
          startDate.setMonth(endDate.getMonth() - 3);
          break;
      }

      const analytics = await this.getDashboardAnalytics(
        organizationId,
        startDate.toISOString(),
        endDate.toISOString()
      );

      // Calculate productivity metrics
      const meetingsPerWeek = analytics.meetings.total_count / (period === 'week' ? 1 : period === 'month' ? 4 : 12);
      const tasksPerMeeting = analytics.meetings.total_count > 0 
        ? analytics.tasks.total_count / analytics.meetings.total_count 
        : 0;
      const timeInMeetings = analytics.meetings.data.reduce(
        (sum: number, meeting: any) => sum + (meeting.duration_minutes || 0), 0
      );
      const avgMeetingDuration = analytics.meetings.total_count > 0 
        ? timeInMeetings / analytics.meetings.total_count 
        : 0;

      return {
        period,
        metrics: {
          meetings_per_week: Math.round(meetingsPerWeek * 10) / 10,
          avg_meeting_duration: Math.round(avgMeetingDuration),
          tasks_per_meeting: Math.round(tasksPerMeeting * 10) / 10,
          task_completion_rate: analytics.tasks.completion_rate,
          avg_effectiveness_score: analytics.meetings.avg_effectiveness_score,
          total_time_in_meetings: Math.round(timeInMeetings),
          estimated_cost_savings: Math.round(analytics.meetings.avg_roi_score * 10)
        },
        trends: {
          // Add trend calculations here
        }
      };
    } catch (error) {
      console.error('Error getting productivity insights:', error);
      return null;
    }
  }

  // Resource Utilization
  async getResourceUtilization(
    organizationId: string,
    startDate: string,
    endDate: string
  ): Promise<any> {
    try {
      // Get organization limits
      const { data: org, error: orgError } = await supabase
        .from('organizations')
        .select('max_users, max_storage_gb')
        .eq('id', organizationId)
        .single();

      if (orgError) throw orgError;

      // Get current usage
      const { data: users, error: usersError } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('organization_id', organizationId)
        .eq('status', 'active');

      if (usersError) throw usersError;

      // Calculate storage usage (simplified)
      const { data: meetings, error: meetingsError } = await supabase
        .from('meetings')
        .select('recording_url')
        .eq('organization_id', organizationId)
        .not('recording_url', 'is', null);

      if (meetingsError) throw meetingsError;

      const currentUsers = users?.length || 0;
      const userUtilization = org.max_users > 0 ? (currentUsers / org.max_users) * 100 : 0;
      
      // Estimate storage usage (assuming 100MB per recording)
      const estimatedStorageGB = (meetings?.length || 0) * 0.1;
      const storageUtilization = org.max_storage_gb > 0 ? (estimatedStorageGB / org.max_storage_gb) * 100 : 0;

      return {
        users: {
          current: currentUsers,
          max: org.max_users,
          utilization_percent: Math.round(userUtilization)
        },
        storage: {
          current_gb: Math.round(estimatedStorageGB * 10) / 10,
          max_gb: org.max_storage_gb,
          utilization_percent: Math.round(storageUtilization)
        }
      };
    } catch (error) {
      console.error('Error getting resource utilization:', error);
      return null;
    }
  }

  // Custom Reports
  async generateCustomReport(
    organizationId: string,
    reportConfig: {
      type: 'meetings' | 'tasks' | 'users' | 'productivity';
      startDate: string;
      endDate: string;
      filters?: Record<string, any>;
      groupBy?: string;
      metrics?: string[];
    }
  ): Promise<any> {
    try {
      switch (reportConfig.type) {
        case 'meetings':
          return await this.generateMeetingsReport(organizationId, reportConfig);
        case 'tasks':
          return await this.generateTasksReport(organizationId, reportConfig);
        case 'users':
          return await this.generateUsersReport(organizationId, reportConfig);
        case 'productivity':
          return await this.generateProductivityReport(organizationId, reportConfig);
        default:
          throw new Error('Invalid report type');
      }
    } catch (error) {
      console.error('Error generating custom report:', error);
      return null;
    }
  }

  private async generateMeetingsReport(organizationId: string, config: any): Promise<any> {
    // Implementation for meetings report
    const analytics = await this.getMeetingAnalytics(
      organizationId,
      config.startDate,
      config.endDate
    );
    
    return {
      type: 'meetings',
      period: { start: config.startDate, end: config.endDate },
      data: analytics.data,
      summary: {
        total_meetings: analytics.total_count,
        avg_effectiveness: analytics.avg_effectiveness_score,
        total_cost: analytics.total_cost
      }
    };
  }

  private async generateTasksReport(organizationId: string, config: any): Promise<any> {
    // Implementation for tasks report
    const analytics = await this.getTaskAnalytics(
      organizationId,
      config.startDate,
      config.endDate
    );
    
    return {
      type: 'tasks',
      period: { start: config.startDate, end: config.endDate },
      data: analytics.data,
      summary: {
        total_tasks: analytics.total_count,
        completed_tasks: analytics.completed_count,
        completion_rate: analytics.completion_rate
      }
    };
  }

  private async generateUsersReport(organizationId: string, config: any): Promise<any> {
    // Implementation for users report
    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('organization_id', organizationId);

    if (error) throw error;

    return {
      type: 'users',
      period: { start: config.startDate, end: config.endDate },
      data: data || [],
      summary: {
        total_users: data?.length || 0,
        active_users: data?.filter(u => u.status === 'active').length || 0
      }
    };
  }

  private async generateProductivityReport(organizationId: string, config: any): Promise<any> {
    // Implementation for productivity report
    const insights = await this.getProductivityInsights(organizationId);
    
    return {
      type: 'productivity',
      period: { start: config.startDate, end: config.endDate },
      data: insights,
      summary: insights?.metrics || {}
    };
  }
}

export const analyticsService = new AnalyticsService();