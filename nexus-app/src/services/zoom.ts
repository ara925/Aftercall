interface ZoomConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  accountId?: string;
}

interface ZoomMeeting {
  id: string;
  uuid: string;
  topic: string;
  type: number;
  start_time: string;
  duration: number;
  timezone: string;
  agenda?: string;
  join_url: string;
  start_url: string;
  password?: string;
  host_id: string;
  host_email: string;
  status: string;
}

interface ZoomUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  type: number;
  role_name: string;
  pmi: number;
  use_pmi: boolean;
  timezone: string;
  verified: number;
  dept: string;
  created_at: string;
  last_login_time: string;
  last_client_version: string;
  pic_url: string;
  host_key: string;
  jid: string;
  group_ids: string[];
  im_group_ids: string[];
  account_id: string;
  language: string;
  phone_country: string;
  phone_number: string;
  status: string;
}

interface ZoomWebinar {
  id: string;
  uuid: string;
  topic: string;
  type: number;
  start_time: string;
  duration: number;
  timezone: string;
  agenda?: string;
  join_url: string;
  registration_url?: string;
  password?: string;
  host_id: string;
  host_email: string;
  status: string;
}

interface ZoomRecording {
  id: string;
  meeting_id: string;
  recording_start: string;
  recording_end: string;
  file_type: string;
  file_size: number;
  play_url: string;
  download_url: string;
  status: string;
  recording_type: string;
}

class ZoomService {
  private config: ZoomConfig;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;

  constructor(config: ZoomConfig) {
    this.config = config;
  }

  /**
   * Generate OAuth 2.0 authorization URL for Zoom
   */
  getAuthUrl(scopes: string[] = []): string {
    const defaultScopes = [
      'meeting:write',
      'meeting:read',
      'user:read',
      'webinar:write',
      'webinar:read',
      'recording:read'
    ];

    const allScopes = [...defaultScopes, ...scopes];
    const scopeString = allScopes.join(' ');

    const authUrl = `https://zoom.us/oauth/authorize?` +
      `response_type=code&` +
      `client_id=${this.config.clientId}&` +
      `redirect_uri=${encodeURIComponent(this.config.redirectUri)}&` +
      `scope=${encodeURIComponent(scopeString)}`;

    return authUrl;
  }

  /**
   * Exchange authorization code for access token
   */
  async getAccessToken(code: string): Promise<any> {
    try {
      const credentials = btoa(`${this.config.clientId}:${this.config.clientSecret}`);
      
      const response = await fetch('https://zoom.us/oauth/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: code,
          redirect_uri: this.config.redirectUri
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const tokens = await response.json();
      this.setTokens(tokens);
      return tokens;
    } catch (error) {
      console.error('Error getting access token:', error);
      throw new Error('Failed to get access token');
    }
  }

  /**
   * Set access and refresh tokens
   */
  setTokens(tokens: any): void {
    this.accessToken = tokens.access_token;
    this.refreshToken = tokens.refresh_token;
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(): Promise<any> {
    if (!this.refreshToken) {
      throw new Error('No refresh token available');
    }

    try {
      const credentials = btoa(`${this.config.clientId}:${this.config.clientSecret}`);
      
      const response = await fetch('https://zoom.us/oauth/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: this.refreshToken
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const tokens = await response.json();
      this.setTokens(tokens);
      return tokens;
    } catch (error) {
      console.error('Error refreshing access token:', error);
      throw new Error('Failed to refresh access token');
    }
  }

  /**
   * Make authenticated API request
   */
  private async makeApiRequest(endpoint: string, options: RequestInit = {}): Promise<any> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    const url = `https://api.zoom.us/v2${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers
      }
    });

    if (!response.ok) {
      if (response.status === 401) {
        // Token might be expired, try to refresh
        try {
          await this.refreshAccessToken();
          // Retry the request with new token
          return this.makeApiRequest(endpoint, options);
        } catch (refreshError) {
          throw new Error('Authentication failed and token refresh failed');
        }
      }
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Get user profile information
   */
  async getUserProfile(): Promise<ZoomUser> {
    try {
      const user = await this.makeApiRequest('/users/me');
      return user;
    } catch (error) {
      console.error('Error fetching user profile:', error);
      throw new Error('Failed to fetch user profile');
    }
  }

  /**
   * Get list of meetings for the authenticated user
   */
  async getMeetings(type: 'scheduled' | 'live' | 'upcoming' = 'scheduled'): Promise<ZoomMeeting[]> {
    try {
      const response = await this.makeApiRequest(`/users/me/meetings?type=${type}`);
      return response.meetings || [];
    } catch (error) {
      console.error('Error fetching meetings:', error);
      throw new Error('Failed to fetch meetings');
    }
  }

  /**
   * Create a new Zoom meeting
   */
  async createMeeting(meetingData: Partial<ZoomMeeting>): Promise<ZoomMeeting> {
    try {
      const meeting = await this.makeApiRequest('/users/me/meetings', {
        method: 'POST',
        body: JSON.stringify({
          topic: meetingData.topic,
          type: meetingData.type || 2, // Scheduled meeting
          start_time: meetingData.start_time,
          duration: meetingData.duration || 60,
          timezone: meetingData.timezone || 'UTC',
          agenda: meetingData.agenda,
          settings: {
            host_video: true,
            participant_video: true,
            join_before_host: false,
            mute_upon_entry: true,
            watermark: false,
            use_pmi: false,
            approval_type: 0,
            audio: 'both',
            auto_recording: 'none'
          }
        })
      });
      
      return meeting;
    } catch (error) {
      console.error('Error creating meeting:', error);
      throw new Error('Failed to create meeting');
    }
  }

  /**
   * Update an existing meeting
   */
  async updateMeeting(meetingId: string, meetingData: Partial<ZoomMeeting>): Promise<void> {
    try {
      await this.makeApiRequest(`/meetings/${meetingId}`, {
        method: 'PATCH',
        body: JSON.stringify(meetingData)
      });
    } catch (error) {
      console.error('Error updating meeting:', error);
      throw new Error('Failed to update meeting');
    }
  }

  /**
   * Delete a meeting
   */
  async deleteMeeting(meetingId: string): Promise<void> {
    try {
      await this.makeApiRequest(`/meetings/${meetingId}`, {
        method: 'DELETE'
      });
    } catch (error) {
      console.error('Error deleting meeting:', error);
      throw new Error('Failed to delete meeting');
    }
  }

  /**
   * Get meeting details
   */
  async getMeeting(meetingId: string): Promise<ZoomMeeting> {
    try {
      const meeting = await this.makeApiRequest(`/meetings/${meetingId}`);
      return meeting;
    } catch (error) {
      console.error('Error fetching meeting details:', error);
      throw new Error('Failed to fetch meeting details');
    }
  }

  /**
   * Get recordings for a meeting
   */
  async getMeetingRecordings(meetingId: string): Promise<ZoomRecording[]> {
    try {
      const response = await this.makeApiRequest(`/meetings/${meetingId}/recordings`);
      return response.recording_files || [];
    } catch (error) {
      console.error('Error fetching meeting recordings:', error);
      throw new Error('Failed to fetch meeting recordings');
    }
  }

  /**
   * Get all recordings for the user
   */
  async getUserRecordings(from: string, to: string): Promise<any> {
    try {
      const response = await this.makeApiRequest(`/users/me/recordings?from=${from}&to=${to}`);
      return response;
    } catch (error) {
      console.error('Error fetching user recordings:', error);
      throw new Error('Failed to fetch user recordings');
    }
  }

  /**
   * Create a webinar
   */
  async createWebinar(webinarData: Partial<ZoomWebinar>): Promise<ZoomWebinar> {
    try {
      const webinar = await this.makeApiRequest('/users/me/webinars', {
        method: 'POST',
        body: JSON.stringify({
          topic: webinarData.topic,
          type: webinarData.type || 5, // Webinar
          start_time: webinarData.start_time,
          duration: webinarData.duration || 60,
          timezone: webinarData.timezone || 'UTC',
          agenda: webinarData.agenda,
          settings: {
            host_video: true,
            panelists_video: true,
            practice_session: false,
            hd_video: false,
            approval_type: 0,
            registration_type: 1,
            audio: 'both',
            auto_recording: 'none'
          }
        })
      });
      
      return webinar;
    } catch (error) {
      console.error('Error creating webinar:', error);
      throw new Error('Failed to create webinar');
    }
  }

  /**
   * Check if the service is authenticated
   */
  isAuthenticated(): boolean {
    return !!this.accessToken;
  }

  /**
   * Test authentication by making a simple API call
   */
  async testAuth(): Promise<boolean> {
    try {
      await this.getUserProfile();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Revoke access token and disconnect
   */
  async disconnect(): Promise<void> {
    if (this.accessToken) {
      try {
        const credentials = btoa(`${this.config.clientId}:${this.config.clientSecret}`);
        
        await fetch('https://zoom.us/oauth/revoke', {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${credentials}`,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: new URLSearchParams({
            token: this.accessToken
          })
        });
      } catch (error) {
        console.error('Error revoking token:', error);
      }
    }
    
    this.accessToken = null;
    this.refreshToken = null;
  }
}

// Create singleton instance
let zoomService: ZoomService | null = null;

export const initializeZoom = (config: ZoomConfig): ZoomService => {
  zoomService = new ZoomService(config);
  return zoomService;
};

export const getZoomService = (): ZoomService => {
  if (!zoomService) {
    throw new Error('Zoom service not initialized. Call initializeZoom first.');
  }
  return zoomService;
};

export { ZoomService };
export type { ZoomConfig, ZoomMeeting, ZoomUser, ZoomWebinar, ZoomRecording };