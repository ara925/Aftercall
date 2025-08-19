// Note: Using fetch API instead of Microsoft Graph SDK for broader compatibility
// import { Client } from '@microsoft/microsoft-graph-client';
// import { AuthenticationProvider } from '@microsoft/microsoft-graph-client';

interface TeamsConfig {
  clientId: string;
  clientSecret: string;
  tenantId: string;
  redirectUri: string;
}

interface TeamsMeeting {
  id: string;
  subject: string;
  startDateTime: string;
  endDateTime: string;
  joinWebUrl?: string;
  organizer?: {
    emailAddress: {
      address: string;
      name: string;
    };
  };
  attendees?: Array<{
    emailAddress: {
      address: string;
      name: string;
    };
    type: string;
  }>;
}

interface TeamsChannel {
  id: string;
  displayName: string;
  description?: string;
  webUrl: string;
}

interface TeamsMessage {
  id: string;
  body: {
    content: string;
    contentType: string;
  };
  from: {
    user: {
      displayName: string;
      id: string;
    };
  };
  createdDateTime: string;
}

class MicrosoftTeamsService {
  private config: TeamsConfig;
  private accessToken: string | null = null;

  constructor(config: TeamsConfig) {
    this.config = config;
  }

  /**
   * Generate OAuth 2.0 authorization URL for Microsoft Graph
   */
  getAuthUrl(): string {
    const scopes = [
      'https://graph.microsoft.com/User.Read',
      'https://graph.microsoft.com/Calendars.ReadWrite',
      'https://graph.microsoft.com/OnlineMeetings.ReadWrite',
      'https://graph.microsoft.com/Team.ReadBasic.All',
      'https://graph.microsoft.com/Channel.ReadBasic.All',
      'https://graph.microsoft.com/ChannelMessage.Read.All'
    ].join(' ');

    const authUrl = `https://login.microsoftonline.com/${this.config.tenantId}/oauth2/v2.0/authorize?` +
      `client_id=${this.config.clientId}&` +
      `response_type=code&` +
      `redirect_uri=${encodeURIComponent(this.config.redirectUri)}&` +
      `scope=${encodeURIComponent(scopes)}&` +
      `response_mode=query`;

    return authUrl;
  }

  /**
   * Exchange authorization code for access token
   */
  async getAccessToken(code: string): Promise<any> {
    try {
      const tokenUrl = `https://login.microsoftonline.com/${this.config.tenantId}/oauth2/v2.0/token`;
      
      const body = new URLSearchParams({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        code: code,
        redirect_uri: this.config.redirectUri,
        grant_type: 'authorization_code'
      });

      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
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
   * Set access token and refresh token
   */
  setTokens(tokens: any): void {
    this.accessToken = tokens.access_token;
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<any> {
    try {
      const tokenUrl = `https://login.microsoftonline.com/${this.config.tenantId}/oauth2/v2.0/token`;
      
      const body = new URLSearchParams({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      });

      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: body.toString()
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
   * Get user profile information
   */
  async getUserProfile(): Promise<any> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await fetch('https://graph.microsoft.com/v1.0/me', {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error fetching user profile:', error);
      throw new Error('Failed to fetch user profile');
    }
  }

  /**
   * Get user's calendar events
   */
  async getCalendarEvents(startTime?: string, endTime?: string): Promise<TeamsMeeting[]> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      let url = 'https://graph.microsoft.com/v1.0/me/events';
      
      if (startTime && endTime) {
        const filter = `start/dateTime ge '${startTime}' and end/dateTime le '${endTime}'`;
        url += `?$filter=${encodeURIComponent(filter)}`;
      }
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.value || [];
    } catch (error) {
      console.error('Error fetching calendar events:', error);
      throw new Error('Failed to fetch calendar events');
    }
  }

  /**
   * Create a Teams meeting
   */
  async createMeeting(meeting: Partial<TeamsMeeting>): Promise<TeamsMeeting> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const onlineMeeting = {
        subject: meeting.subject,
        startDateTime: meeting.startDateTime,
        endDateTime: meeting.endDateTime
      };

      const response = await fetch('https://graph.microsoft.com/v1.0/me/onlineMeetings', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(onlineMeeting)
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error creating meeting:', error);
      throw new Error('Failed to create meeting');
    }
  }

  /**
   * Get user's Teams
   */
  async getTeams(): Promise<any[]> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await fetch('https://graph.microsoft.com/v1.0/me/joinedTeams', {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.value || [];
    } catch (error) {
      console.error('Error fetching teams:', error);
      throw new Error('Failed to fetch teams');
    }
  }

  /**
   * Get channels for a specific team
   */
  async getTeamChannels(teamId: string): Promise<TeamsChannel[]> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await fetch(`https://graph.microsoft.com/v1.0/teams/${teamId}/channels`, {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.value || [];
    } catch (error) {
      console.error('Error fetching team channels:', error);
      throw new Error('Failed to fetch team channels');
    }
  }

  /**
   * Send message to a Teams channel
   */
  async sendChannelMessage(teamId: string, channelId: string, message: string): Promise<TeamsMessage> {
    if (!this.accessToken) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const messageBody = {
        body: {
          content: message,
          contentType: 'text'
        }
      };

      const response = await fetch(`https://graph.microsoft.com/v1.0/teams/${teamId}/channels/${channelId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(messageBody)
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('Error sending message:', error);
      throw new Error('Failed to send message');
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
   * Disconnect and clear tokens
   */
  async disconnect(): Promise<void> {
    this.accessToken = null;
  }
}

// Create singleton instance
let microsoftTeamsService: MicrosoftTeamsService | null = null;

export const initializeMicrosoftTeams = (config: TeamsConfig): MicrosoftTeamsService => {
  microsoftTeamsService = new MicrosoftTeamsService(config);
  return microsoftTeamsService;
};

export const getMicrosoftTeamsService = (): MicrosoftTeamsService => {
  if (!microsoftTeamsService) {
    throw new Error('Microsoft Teams service not initialized. Call initializeMicrosoftTeams first.');
  }
  return microsoftTeamsService;
};

export { MicrosoftTeamsService };
export type { TeamsConfig, TeamsMeeting, TeamsChannel, TeamsMessage };