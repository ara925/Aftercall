import { initializeGoogleCalendar, getGoogleCalendarService } from './googleCalendar';
import { initializeMicrosoftTeams, getMicrosoftTeamsService } from './microsoftTeams';
import { initializeSlack, getSlackService } from './slack';
import { initializeZoom, getZoomService } from './zoom';
import { initializeNotion, getNotionService } from './notion';
import type { Integration } from '../types';

export interface IntegrationConfig {
  google: {
    clientId: string;
    apiKey: string;
    redirectUri: string;
    clientSecret?: string;
  };
  microsoft: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    tenantId: string;
  };
  slack: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    signingSecret: string;
  };
  zoom: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
    accountId?: string;
  };
  notion: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
}

export type IntegrationType = 'google' | 'microsoft' | 'slack' | 'zoom' | 'notion';

class IntegrationManager {
  private config: IntegrationConfig;
  private initialized: Set<IntegrationType> = new Set();

  constructor(config: IntegrationConfig) {
    this.config = config;
  }

  /**
   * Initialize all integration services
   */
  initializeAll(): void {
    this.initializeGoogle();
    this.initializeMicrosoft();
    this.initializeSlack();
    this.initializeZoom();
    this.initializeNotion();
  }

  /**
   * Initialize Google Calendar service
   */
  initializeGoogle(): void {
    if (!this.initialized.has('google')) {
      initializeGoogleCalendar(this.config.google);
      // Proactively preload scripts so that user click opens popup immediately
      try {
        getGoogleCalendarService().preload();
      } catch {}
      this.initialized.add('google');
    }
  }

  /**
   * Initialize Microsoft Teams service
   */
  initializeMicrosoft(): void {
    if (!this.initialized.has('microsoft')) {
      initializeMicrosoftTeams(this.config.microsoft);
      this.initialized.add('microsoft');
    }
  }

  /**
   * Initialize Slack service
   */
  initializeSlack(): void {
    if (!this.initialized.has('slack')) {
      initializeSlack(this.config.slack);
      this.initialized.add('slack');
    }
  }

  /**
   * Initialize Zoom service
   */
  initializeZoom(): void {
    if (!this.initialized.has('zoom')) {
      initializeZoom(this.config.zoom);
      this.initialized.add('zoom');
    }
  }

  /**
   * Initialize Notion service
   */
  initializeNotion(): void {
    if (!this.initialized.has('notion')) {
      initializeNotion(this.config.notion);
      this.initialized.add('notion');
    }
  }

  /**
   * Get authorization URL for a specific integration
   */
  async getAuthUrl(type: IntegrationType, scopes?: string[]): Promise<string> {
    switch (type) {
      case 'google':
        this.initializeGoogle();
        return await getGoogleCalendarService().getAuthUrl();
      case 'microsoft':
        this.initializeMicrosoft();
        return getMicrosoftTeamsService().getAuthUrl();
      case 'slack':
        this.initializeSlack();
        return getSlackService().getAuthUrl(scopes);
      case 'zoom':
        this.initializeZoom();
        return getZoomService().getAuthUrl(scopes);
      case 'notion':
        this.initializeNotion();
        return getNotionService().getAuthUrl();
      default:
        throw new Error(`Unknown integration type: ${type}`);
    }
  }

  /**
   * Exchange authorization code for access token
   */
  async exchangeCodeForToken(type: IntegrationType, code: string): Promise<any> {
    switch (type) {
      case 'google':
        this.initializeGoogle();
        // If an authorization code is provided, attempt to exchange it
        if (code) {
          return await getGoogleCalendarService().getAccessTokenFromCode(code);
        }
        // Otherwise, return existing access token if available
        return await getGoogleCalendarService().getAccessToken();
      case 'microsoft':
        this.initializeMicrosoft();
        return await getMicrosoftTeamsService().getAccessToken(code);
      case 'slack':
        this.initializeSlack();
        return await getSlackService().getAccessToken(code);
      case 'zoom':
        this.initializeZoom();
        return await getZoomService().getAccessToken(code);
      case 'notion':
        this.initializeNotion();
        return await getNotionService().getAccessToken(code);
      default:
        throw new Error(`Unknown integration type: ${type}`);
    }
  }

  /**
   * Test authentication for a specific integration
   */
  async testAuth(type: IntegrationType): Promise<boolean> {
    try {
      switch (type) {
        case 'google':
          this.initializeGoogle();
          return await getGoogleCalendarService().testAuth();
        case 'microsoft':
          this.initializeMicrosoft();
          return await getMicrosoftTeamsService().testAuth();
        case 'slack':
          this.initializeSlack();
          return await getSlackService().testAuth();
        case 'zoom':
          this.initializeZoom();
          return await getZoomService().testAuth();
        case 'notion':
          this.initializeNotion();
          return await getNotionService().testAuth();
        default:
          return false;
      }
    } catch (error) {
      console.error(`Auth test failed for ${type}:`, error);
      return false;
    }
  }

  /**
   * Disconnect a specific integration
   */
  async disconnect(type: IntegrationType): Promise<void> {
    switch (type) {
      case 'google':
        this.initializeGoogle();
        await getGoogleCalendarService().disconnect();
        break;
      case 'microsoft':
        this.initializeMicrosoft();
        await getMicrosoftTeamsService().disconnect();
        break;
      case 'slack':
        this.initializeSlack();
        await getSlackService().disconnect();
        break;
      case 'zoom':
        this.initializeZoom();
        await getZoomService().disconnect();
        break;
      case 'notion':
        this.initializeNotion();
        getNotionService().disconnect();
        break;
      default:
        throw new Error(`Unknown integration type: ${type}`);
    }
  }

  /**
   * Get service instance for a specific integration
   */
  getService(type: IntegrationType): any {
    switch (type) {
      case 'google':
        this.initializeGoogle();
        return getGoogleCalendarService();
      case 'microsoft':
        this.initializeMicrosoft();
        return getMicrosoftTeamsService();
      case 'slack':
        this.initializeSlack();
        return getSlackService();
      case 'zoom':
        this.initializeZoom();
        return getZoomService();
      case 'notion':
        this.initializeNotion();
        return getNotionService();
      default:
        throw new Error(`Unknown integration type: ${type}`);
    }
  }

  /**
   * Check if a service is authenticated
   */
  async isAuthenticated(type: IntegrationType): Promise<boolean> {
    try {
      const service = this.getService(type);
      const result = service.isAuthenticated();
      // Handle both sync and async isAuthenticated methods
      return result instanceof Promise ? await result : result;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get integration status for all services
   */
  async getIntegrationStatuses(): Promise<Record<IntegrationType, 'connected' | 'disconnected' | 'error'>> {
    const statuses: Record<IntegrationType, 'connected' | 'disconnected' | 'error'> = {
      google: 'disconnected',
      microsoft: 'disconnected',
      slack: 'disconnected',
      zoom: 'disconnected',
      notion: 'disconnected'
    };

    for (const type of Object.keys(statuses) as IntegrationType[]) {
      try {
        statuses[type] = await this.isAuthenticated(type) ? 'connected' : 'disconnected';
      } catch (error) {
        statuses[type] = 'error';
      }
    }

    return statuses;
  }

  /**
   * Convert integration statuses to Integration objects for UI
   */
  async getIntegrationsForUI(): Promise<Integration[]> {
    const statuses = await this.getIntegrationStatuses();
    
    return [
      {
        id: 'google-calendar',
        name: 'Google Calendar',
        type: 'calendar',
        status: statuses.google,
        config: {}
      },
      {
        id: 'microsoft-teams',
        name: 'Microsoft Teams',
        type: 'communication',
        status: statuses.microsoft,
        config: {}
      },
      {
        id: 'slack',
        name: 'Slack',
        type: 'communication',
        status: statuses.slack,
        config: {}
      },
      {
        id: 'zoom',
        name: 'Zoom',
        type: 'communication',
        status: statuses.zoom,
        config: {}
      },
      {
        id: 'notion',
        name: 'Notion',
        type: 'storage',
        status: statuses.notion,
        config: {}
      }
    ];
  }
}

// Create singleton instance
let integrationManager: IntegrationManager | null = null;

export const initializeIntegrationManager = (config: IntegrationConfig): IntegrationManager => {
  integrationManager = new IntegrationManager(config);
  return integrationManager;
};

export const getIntegrationManager = (): IntegrationManager => {
  if (!integrationManager) {
    throw new Error('Integration manager not initialized. Call initializeIntegrationManager first.');
  }
  return integrationManager;
};

export { IntegrationManager };