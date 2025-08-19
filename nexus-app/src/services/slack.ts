// Dynamic import for Slack Web API to avoid bundling issues
let WebClient: any = null;

const loadSlackAPI = async () => {
  if (!WebClient && typeof window === 'undefined') {
    // Only load Slack Web API in Node.js environment
    const slackWebApi = await import('@slack/web-api');
    WebClient = slackWebApi.WebClient;
  }
  return WebClient;
};

interface SlackConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface SlackChannel {
  id: string;
  name: string;
  is_private: boolean;
  is_member: boolean;
  topic?: {
    value: string;
  };
  purpose?: {
    value: string;
  };
}

interface SlackMessage {
  ts: string;
  text: string;
  user: string;
  channel: string;
  timestamp: string;
}

interface SlackUser {
  id: string;
  name: string;
  real_name: string;
  email?: string;
  profile: {
    display_name: string;
    real_name: string;
    email?: string;
    image_72: string;
  };
}

interface SlackWorkspace {
  id: string;
  name: string;
  domain: string;
  url: string;
}

class SlackService {
  private config: SlackConfig;
  private client: any = null;
  private accessToken: string | null = null;
  private initialized: boolean = false;

  constructor(config: SlackConfig) {
    this.config = config;
  }

  private async initialize() {
    if (this.initialized) return;
    
    const SlackWebClient = await loadSlackAPI();
    if (!SlackWebClient) {
      throw new Error('Slack Web API not available in browser environment');
    }
    
    this.initialized = true;
    return SlackWebClient;
  }

  /**
   * Generate OAuth 2.0 authorization URL for Slack
   */
  getAuthUrl(scopes: string[] = []): string {
    const defaultScopes = [
      'channels:read',
      'channels:write',
      'chat:write',
      'users:read',
      'users:read.email',
      'team:read',
      'incoming-webhook'
    ];

    const allScopes = [...defaultScopes, ...scopes];
    const scopeString = allScopes.join(',');

    const authUrl = `https://slack.com/oauth/v2/authorize?` +
      `client_id=${this.config.clientId}&` +
      `scope=${encodeURIComponent(scopeString)}&` +
      `redirect_uri=${encodeURIComponent(this.config.redirectUri)}&` +
      `response_type=code`;

    return authUrl;
  }

  /**
   * Exchange authorization code for access token
   */
  async getAccessToken(code: string): Promise<any> {
    try {
      const response = await fetch('https://slack.com/api/oauth.v2.access', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${btoa(`${this.config.clientId}:${this.config.clientSecret}`)}`
        },
        body: new URLSearchParams({
          code: code,
          redirect_uri: this.config.redirectUri
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (!data.ok) {
        throw new Error(`Slack API error: ${data.error}`);
      }

      this.setTokens(data);
      return data;
    } catch (error) {
      console.error('Error getting access token:', error);
      throw new Error('Failed to get access token');
    }
  }

  /**
   * Set access token and initialize Slack client
   */
  async setTokens(tokenData: any): Promise<void> {
    const SlackWebClient = await this.initialize();
    this.accessToken = tokenData.access_token || tokenData.authed_user?.access_token;
    if (this.accessToken && SlackWebClient) {
      this.client = new SlackWebClient(this.accessToken);
    }
  }

  /**
   * Get workspace information
   */
  async getWorkspaceInfo(): Promise<SlackWorkspace> {
    await this.initialize();
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await this.client.team.info();
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }

      return response.team as SlackWorkspace;
    } catch (error) {
      console.error('Error fetching workspace info:', error);
      throw new Error('Failed to fetch workspace info');
    }
  }

  /**
   * Get user profile information
   */
  async getUserProfile(): Promise<SlackUser> {
    await this.initialize();
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await this.client.users.profile.get({});
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }

      const userInfo = await this.client.auth.test();
      
      return {
        id: userInfo.user_id as string,
        name: userInfo.user as string,
        real_name: response.profile?.real_name as string,
        email: response.profile?.email,
        profile: response.profile as any
      };
    } catch (error) {
      console.error('Error fetching user profile:', error);
      throw new Error('Failed to fetch user profile');
    }
  }

  /**
   * Get list of channels
   */
  async getChannels(includePrivate: boolean = false): Promise<SlackChannel[]> {
    await this.initialize();
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await this.client.conversations.list({
        types: includePrivate ? 'public_channel,private_channel' : 'public_channel',
        exclude_archived: true
      });
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }

      return response.channels as SlackChannel[];
    } catch (error) {
      console.error('Error fetching channels:', error);
      throw new Error('Failed to fetch channels');
    }
  }

  /**
   * Send message to a channel
   */
  async sendMessage(channel: string, text: string, blocks?: any[]): Promise<SlackMessage> {
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const messageData: any = {
        channel: channel,
        text: text
      };

      if (blocks) {
        messageData.blocks = blocks;
      }

      const response = await this.client.chat.postMessage(messageData);
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }

      return {
        ts: response.ts as string,
        text: text,
        user: response.message?.user as string,
        channel: channel,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error sending message:', error);
      throw new Error('Failed to send message');
    }
  }

  /**
   * Get messages from a channel
   */
  async getChannelHistory(channel: string, limit: number = 50): Promise<SlackMessage[]> {
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await this.client.conversations.history({
        channel: channel,
        limit: limit
      });
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }

      return (response.messages || []).map((msg: any) => ({
        ts: msg.ts,
        text: msg.text,
        user: msg.user,
        channel: channel,
        timestamp: new Date(parseFloat(msg.ts) * 1000).toISOString()
      }));
    } catch (error) {
      console.error('Error fetching channel history:', error);
      throw new Error('Failed to fetch channel history');
    }
  }

  /**
   * Create a new channel
   */
  async createChannel(name: string, isPrivate: boolean = false): Promise<SlackChannel> {
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await this.client.conversations.create({
        name: name,
        is_private: isPrivate
      });
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }

      return response.channel as SlackChannel;
    } catch (error) {
      console.error('Error creating channel:', error);
      throw new Error('Failed to create channel');
    }
  }

  /**
   * Invite users to a channel
   */
  async inviteToChannel(channel: string, users: string[]): Promise<void> {
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }

    try {
      const response = await this.client.conversations.invite({
        channel: channel,
        users: users.join(',')
      });
      
      if (!response.ok) {
        throw new Error(`Slack API error: ${response.error}`);
      }
    } catch (error) {
      console.error('Error inviting users to channel:', error);
      throw new Error('Failed to invite users to channel');
    }
  }

  /**
   * Set up incoming webhook for a channel
   */
  async setupWebhook(): Promise<string> {
    // Note: This requires the incoming-webhook scope and is typically set up during OAuth
    // The webhook URL is returned in the OAuth response
    throw new Error('Webhook setup requires OAuth flow with incoming-webhook scope');
  }

  /**
   * Send message via webhook
   */
  async sendWebhookMessage(webhookUrl: string, message: any): Promise<void> {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(message)
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('Error sending webhook message:', error);
      throw new Error('Failed to send webhook message');
    }
  }

  /**
   * Check if the service is authenticated
   */
  isAuthenticated(): boolean {
    return !!(this.client && this.accessToken);
  }

  /**
   * Test authentication
   */
  async testAuth(): Promise<boolean> {
    if (!this.client) {
      return false;
    }

    try {
      const response = await this.client.auth.test();
      return response.ok === true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Revoke access token and disconnect
   */
  async disconnect(): Promise<void> {
    if (this.client && this.accessToken) {
      try {
        await this.client.auth.revoke();
      } catch (error) {
        console.error('Error revoking token:', error);
      }
    }
    
    this.client = null;
    this.accessToken = null;
  }
}

// Create singleton instance
let slackService: SlackService | null = null;

export const initializeSlack = (config: SlackConfig): SlackService => {
  slackService = new SlackService(config);
  return slackService;
};

export const getSlackService = (): SlackService => {
  if (!slackService) {
    throw new Error('Slack service not initialized. Call initializeSlack first.');
  }
  return slackService;
};

export { SlackService };
export type { SlackConfig, SlackChannel, SlackMessage, SlackUser, SlackWorkspace };