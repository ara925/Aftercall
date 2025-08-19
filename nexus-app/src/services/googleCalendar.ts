// Browser-compatible Google Calendar integration using Google Identity Services (GIS)

interface GoogleCalendarConfig {
  clientId: string;
  apiKey: string;
  redirectUri: string;
  clientSecret?: string;
}

interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: {
    dateTime: string;
    timeZone?: string;
  };
  end: {
    dateTime: string;
    timeZone?: string;
  };
  attendees?: Array<{
    email: string;
    displayName?: string;
  }>;
}

// Google API discovery documents
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';
const SCOPES = 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events';

// Google Identity Services (GIS) types
declare global {
  interface Window {
    google: {
      accounts: {
        id: {
          initialize: (config: any) => void;
          prompt: (callback?: (notification: any) => void) => void;
          renderButton: (parent: HTMLElement, options: any) => void;
          disableAutoSelect: () => void;
          storeCredential: (credential: any, callback?: () => void) => void;
          cancel: () => void;
        };
        oauth2: {
          initTokenClient: (config: any) => any;
          hasGrantedAllScopes: (tokenResponse: any, ...scopes: string[]) => boolean;
          hasGrantedAnyScope: (tokenResponse: any, ...scopes: string[]) => boolean;
          revoke: (accessToken: string, callback?: () => void) => void;
        };
      };
    };
  }
}

class GoogleCalendarService {
  private config: GoogleCalendarConfig;
  private gapiInitialized: boolean = false;
  private gisInitialized: boolean = false;
  private tokenClient: any = null;
  private accessToken: string | null = null;

  constructor(config: GoogleCalendarConfig) {
    this.config = config;
  }

  /**
   * Ensure access token is available and set for gapi client
   */
  private async ensureAccessToken(): Promise<void> {
    if (!this.accessToken) {
      const storedToken = localStorage.getItem('google_access_token');
      if (storedToken) {
        this.accessToken = storedToken;
      } else {
        throw new Error('No access token available. Please sign in first.');
      }
    }
    
    // Set the access token for gapi client
    const gapi = (window as any).gapi;
    if (gapi?.client) {
      gapi.client.setToken({ access_token: this.accessToken });
    }
  }

  /**
   * Load and initialize Google API (gapi) and Google Identity Services (GIS)
   */
  private async loadGapi(): Promise<void> {
    if (this.gapiInitialized && this.gisInitialized) return;

    // Load gapi script if not already loaded
    if (typeof window !== 'undefined' && !(window as any).gapi) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Google API script'));
        document.head.appendChild(script);
      });
    }

    // Load Google Identity Services script if not already loaded
    if (typeof window !== 'undefined' && !window.google?.accounts) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Google Identity Services script'));
        document.head.appendChild(script);
      });
    }

    const gapi = (window as any).gapi;
    if (!gapi) {
      throw new Error('Google API (gapi) not available');
    }

    if (!window.google?.accounts) {
      throw new Error('Google Identity Services not available');
    }

    // Initialize gapi client only (no auth2)
    if (!this.gapiInitialized) {
      await new Promise<void>((resolve) => {
        gapi.load('client', resolve);
      });

      // Initialize the API client
      // Only include apiKey if provided to avoid 403s caused by invalid/mismatched API keys
      const initParams: any = { discoveryDocs: [DISCOVERY_DOC] };
      if (this.config.apiKey) {
        initParams.apiKey = this.config.apiKey;
      }
      await gapi.client.init(initParams);

      this.gapiInitialized = true;
    }

    // Initialize Google Identity Services OAuth2 token client
    if (!this.gisInitialized) {
      this.tokenClient = window.google?.accounts?.oauth2?.initTokenClient({
        client_id: this.config.clientId,
        scope: SCOPES,
        callback: (tokenResponse: any) => {
          this.accessToken = tokenResponse.access_token;
          // Store tokens in localStorage
          const tokens = {
            access_token: tokenResponse.access_token,
            expires_in: tokenResponse.expires_in || 3600,
            token_type: 'Bearer',
            scope: tokenResponse.scope
          };
          localStorage.setItem('google_tokens', JSON.stringify(tokens));
          localStorage.setItem('google_access_token', tokenResponse.access_token);
        },
        error_callback: (error: any) => {
          // Handle popup errors like popup_failed_to_open
          console.error('Google OAuth error:', error);
          if (error.type === 'popup_failed_to_open' || error.type === 'popup_closed') {
            // Fallback to redirect flow
            this.handlePopupFallback();
          }
        }
      });

      this.gisInitialized = true;
    }

    // Set access token from localStorage if available
    const storedToken = localStorage.getItem('google_access_token');
    if (storedToken && !this.accessToken) {
      this.accessToken = storedToken;
      // Set the access token for gapi client
      gapi.client.setToken({ access_token: storedToken });
    }
  }

  // Add a public preload method so scripts initialize during app startup, not during the click
  public async preload(): Promise<void> {
    try {
      await this.loadGapi();
    } catch (e) {
      // Avoid throwing during background preload
      console.warn('Google Calendar preload failed:', e);
    }
  }

  /**
   * Generate OAuth 2.0 authorization URL (for redirect flow)
   * Note: With GIS, popup flow is preferred over redirect flow
   */
  async getAuthUrl(): Promise<string> {
    // For GIS, we recommend using the popup flow (signIn method) instead
    // But if redirect flow is needed, we can still generate the URL
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${encodeURIComponent(this.config.clientId)}&` +
      `redirect_uri=${encodeURIComponent(this.config.redirectUri)}&` +
      `scope=${encodeURIComponent(SCOPES)}&` +
      `response_type=code&` +
      `access_type=offline&` +
      `include_granted_scopes=true&` +
      `prompt=consent`;
    
    return authUrl;
  }

  /**
   * Handle OAuth redirect and extract authorization code
   */
  async handleAuthRedirect(): Promise<string | null> {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');
    
    if (code) {
      // Clear the URL parameters
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    
    return code;
  }

  /**
   * Get current access token from storage or instance
   */
  async getAccessToken(): Promise<any> {
    try {
      // Return current access token if available
      if (this.accessToken) {
        return {
          access_token: this.accessToken,
          token_type: 'Bearer'
        };
      }
      
      // Check localStorage for stored tokens
      const storedTokens = this.getStoredTokens();
      if (storedTokens && storedTokens.access_token) {
        this.accessToken = storedTokens.access_token;
        return storedTokens;
      }
      
      // No valid token found
      throw new Error('No valid access token found. Please sign in first.');
    } catch (error) {
      console.error('Error getting access token:', error);
      throw new Error('Failed to get access token');
    }
  }

  /**
   * Exchange authorization code for access token using OAuth endpoint
   */
  async getAccessTokenFromCode(code: string): Promise<any> {
    try {
      // Prefer using backend to exchange code securely
      const backendBase = (import.meta as any).env?.VITE_BACKEND_URL || window.location.origin.replace(/:\d+$/, ':3001');
      const url = `${backendBase}/api/auth/google/token`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code })
      });

      if (!response.ok) {
        const errorData = await response.text();
        throw new Error(`Failed to exchange code: ${errorData}`);
      }

      const tokens = await response.json();

      // Store tokens
      await this.setTokens(tokens);

      return tokens;
    } catch (error) {
      console.error('Error exchanging authorization code:', error);
      throw error;
    }
  }

  /**
   * Handle popup fallback by redirecting to OAuth URL
   */
  async handlePopupFallback(): Promise<void> {
    try {
      console.log('Popup failed, falling back to redirect flow');
      const authUrl = await this.getAuthUrl();
      window.location.href = authUrl;
    } catch (error) {
      console.error('Error in popup fallback:', error);
      throw new Error('Failed to initiate redirect flow');
    }
  }

  /**
   * Sign in using Google Identity Services OAuth2 flow
   */
  async signIn(): Promise<any> {
    // IMPORTANT: Do not await any async work here to preserve the user gesture for popup
    if (!this.gapiInitialized || !this.gisInitialized || !this.tokenClient) {
      // Try to initialize synchronously if scripts are already loaded
      if (typeof window !== 'undefined' && (window as any).gapi && window.google?.accounts) {
        try {
          // Scripts are loaded, just need to initialize synchronously
          const gapi = (window as any).gapi;
          
          if (!this.gapiInitialized) {
            // Initialize gapi client synchronously if possible
            gapi.load('client', () => {
              const initParams: any = { discoveryDocs: [DISCOVERY_DOC] };
              if (this.config.apiKey) {
                initParams.apiKey = this.config.apiKey;
              }
              gapi.client.init(initParams).then(() => {
                this.gapiInitialized = true;
              });
            });
          }
          
          if (!this.gisInitialized) {
            this.tokenClient = window.google?.accounts?.oauth2?.initTokenClient({
              client_id: this.config.clientId,
              scope: SCOPES,
              callback: (tokenResponse: any) => {
                this.accessToken = tokenResponse.access_token;
                const tokens = {
                  access_token: tokenResponse.access_token,
                  expires_in: tokenResponse.expires_in || 3600,
                  token_type: 'Bearer',
                  scope: tokenResponse.scope
                };
                localStorage.setItem('google_tokens', JSON.stringify(tokens));
                localStorage.setItem('google_access_token', tokenResponse.access_token);
              },
              error_callback: (error: any) => {
                console.error('Google OAuth error (sync init):', error);
                if (error.type === 'popup_failed_to_open' || error.type === 'popup_closed') {
                  this.handlePopupFallback();
                }
              }
            });
            this.gisInitialized = true;
          }
        } catch (initError) {
          console.warn('Failed to initialize Google services synchronously:', initError);
        }
      }
      
      // If still not ready, give a more user-friendly message
      if (!this.tokenClient) {
        throw new Error('Google services are still loading. Please wait a moment and try again.');
      }
    }
     
    try {
      if (!this.tokenClient) {
        throw new Error('Token client not initialized');
      }
 
      // Request access token using the token client with timeout handling
      return new Promise((resolve, reject) => {
        let resolved = false;
        
        // Set up timeout to prevent infinite loading
        const timeout = setTimeout(() => {
          if (!resolved) {
            resolved = true;
            reject(new Error('OAuth popup timed out after 60 seconds. Please try again.'));
          }
        }, 60000); // 60 second timeout
 
        // Update the callback for this specific request
        this.tokenClient.callback = (tokenResponse: any) => {
          if (resolved) return; // Prevent multiple callbacks
          resolved = true;
          clearTimeout(timeout);
 
          if (tokenResponse.error) {
            const msg = tokenResponse.error_description || tokenResponse.error || 'Unknown error';
            reject(new Error(msg));
            return;
          }
 
          try {
            this.accessToken = tokenResponse.access_token;
            
            // Set the access token for gapi client
            const gapi = (window as any).gapi;
            gapi.client.setToken({ access_token: tokenResponse.access_token });
            
            const tokens = {
              access_token: tokenResponse.access_token,
              expires_in: tokenResponse.expires_in || 3600,
              token_type: 'Bearer',
              scope: tokenResponse.scope
            };
            
            // Store tokens in localStorage
            localStorage.setItem('google_tokens', JSON.stringify(tokens));
            localStorage.setItem('google_access_token', tokens.access_token);
            
            resolve(tokens);
          } catch (callbackError) {
            reject(new Error(`Failed to process OAuth response: ${callbackError}`));
          }
        };
 
        try {
          // Request access token (must be within user gesture)
          this.tokenClient.requestAccessToken({ prompt: 'consent' });
        } catch (requestError) {
          if (!resolved) {
            resolved = true;
            clearTimeout(timeout);
            reject(new Error(`Failed to request access token: ${requestError}`));
          }
        }
      });
    } catch (error) {
      console.error('Error signing in:', error);
      // Preserve original error details instead of masking them
      if (error instanceof Error) throw error;
      throw new Error(typeof error === 'string' ? error : JSON.stringify(error));
    }
  }

  /**
   * Set stored tokens
   */
  async setTokens(tokens: any): Promise<void> {
    localStorage.setItem('google_tokens', JSON.stringify(tokens));
    localStorage.setItem('google_access_token', tokens.access_token);
    if (tokens.refresh_token) {
      localStorage.setItem('google_refresh_token', tokens.refresh_token);
    }
  }

  /**
   * Get stored tokens
   */
  getStoredTokens(): any {
    try {
      const tokens = localStorage.getItem('google_tokens');
      return tokens ? JSON.parse(tokens) : null;
    } catch {
      return null;
    }
  }

  /**
   * Refresh access token using GIS
   */
  async refreshAccessToken(): Promise<any> {
    await this.loadGapi();
    
    try {
      if (!this.tokenClient) {
        throw new Error('Token client not initialized');
      }

      // Check if we have a valid token
      const storedTokens = this.getStoredTokens();
      if (!storedTokens) {
        throw new Error('No stored tokens found');
      }

      // Request a new access token
      return new Promise((resolve, reject) => {
        this.tokenClient.callback = (tokenResponse: any) => {
          if (tokenResponse.error) {
            const msg = tokenResponse.error_description || tokenResponse.error || 'Unknown error';
            reject(new Error(msg));
            return;
          }

          this.accessToken = tokenResponse.access_token;
          
          // Set the access token for gapi client
          const gapi = (window as any).gapi;
          gapi.client.setToken({ access_token: tokenResponse.access_token });
          
          const tokens = {
            access_token: tokenResponse.access_token,
            expires_in: tokenResponse.expires_in || 3600,
            token_type: 'Bearer',
            scope: tokenResponse.scope
          };
          
          this.setTokens(tokens);
          resolve(tokens);
        };

        // Request access token without prompt if possible
        this.tokenClient.requestAccessToken({ prompt: '' });
      });
    } catch (error) {
      console.error('Error refreshing access token:', error);
      throw new Error('Failed to refresh access token');
    }
  }

  /**
   * Get user's calendar list
   */
  async getCalendars(): Promise<any[]> {
    await this.loadGapi();
    await this.ensureAccessToken();
    
    try {
      const response = await (window as any).gapi.client.calendar.calendarList.list();
      return response.result.items || [];
    } catch (error: any) {
      console.error('Error fetching calendars:', error);
      const details = (error?.result?.error?.message) || error?.message || (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      throw new Error(`Failed to fetch calendars${details ? `: ${details}` : ''}`);
    }
  }

  /**
   * Get events from a specific calendar
   */
  async getEvents(calendarId: string = 'primary', timeMin?: string, timeMax?: string): Promise<CalendarEvent[]> {
    await this.loadGapi();
    await this.ensureAccessToken();
    
    try {
      const response = await (window as any).gapi.client.calendar.events.list({
        calendarId,
        timeMin: timeMin || new Date().toISOString(),
        timeMax,
        maxResults: 50,
        singleEvents: true,
        orderBy: 'startTime'
      });
      
      return response.result.items || [];
    } catch (error: any) {
      console.error('Error fetching events:', error);
      const details = (error?.result?.error?.message) || error?.message || (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      throw new Error(`Failed to fetch events${details ? `: ${details}` : ''}`);
    }
  }

  /**
   * Create a new calendar event
   */
  async createEvent(calendarId: string = 'primary', event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    await this.loadGapi();
    await this.ensureAccessToken();
    
    try {
      const response = await (window as any).gapi.client.calendar.events.insert({
        calendarId,
        resource: event
      });
      
      return response.result;
    } catch (error: any) {
      console.error('Error creating event:', error);
      const details = (error?.result?.error?.message) || error?.message || (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      throw new Error(`Failed to create event${details ? `: ${details}` : ''}`);
    }
  }

  /**
   * Update an existing calendar event
   */
  async updateEvent(calendarId: string = 'primary', eventId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    await this.loadGapi();
    await this.ensureAccessToken();
    
    try {
      const response = await (window as any).gapi.client.calendar.events.update({
        calendarId,
        eventId,
        resource: event
      });
      
      return response.result;
    } catch (error: any) {
      console.error('Error updating event:', error);
      const details = (error?.result?.error?.message) || error?.message || (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      throw new Error(`Failed to update event${details ? `: ${details}` : ''}`);
    }
  }

  /**
   * Delete a calendar event
   */
  async deleteEvent(calendarId: string = 'primary', eventId: string): Promise<void> {
    await this.loadGapi();
    await this.ensureAccessToken();
    
    try {
      await (window as any).gapi.client.calendar.events.delete({
        calendarId,
        eventId
      });
    } catch (error: any) {
      console.error('Error deleting event:', error);
      const details = (error?.result?.error?.message) || error?.message || (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      throw new Error(`Failed to delete event${details ? `: ${details}` : ''}`);
    }
  }

  /**
   * Get user profile information
   */
  async getUserProfile(): Promise<any> {
    await this.loadGapi();
    await this.ensureAccessToken();
    
    try {
      const response = await (window as any).gapi.client.calendar.calendarList.get({
        calendarId: 'primary'
      });
      return response.result;
    } catch (error: any) {
      console.error('Error fetching user profile:', error);
      const details = (error?.result?.error?.message) || error?.message || (() => { try { return JSON.stringify(error); } catch { return String(error); } })();
      throw new Error(`Failed to fetch user profile${details ? `: ${details}` : ''}`);
    }
  }

  /**
   * Check if the service is authenticated
   */
  isAuthenticated(): boolean {
    try {
      // Check if we have a valid access token
      if (this.accessToken) {
        return true;
      }
      
      // Check localStorage for tokens
      const accessToken = localStorage.getItem('google_access_token');
      const tokens = localStorage.getItem('google_tokens');
      
      if (accessToken) {
        this.accessToken = accessToken;
        return true;
      }
      
      if (tokens) {
        const parsedTokens = JSON.parse(tokens);
        if (parsedTokens.access_token) {
          this.accessToken = parsedTokens.access_token;
          return true;
        }
      }
      
      return false;
    } catch {
      return false;
    }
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
   * Sign out and disconnect using GIS
   */
  async disconnect(): Promise<void> {
    try {
      // Revoke the access token if available
      if (this.accessToken && window.google?.accounts?.oauth2) {
        window.google.accounts.oauth2.revoke(this.accessToken, () => {
          console.log('Access token revoked successfully');
        });
      }
      
      // Clear the access token from gapi client
      if (typeof window !== 'undefined' && (window as any).gapi?.client) {
        (window as any).gapi.client.setToken(null);
      }
      
      // Clear stored tokens from localStorage
      localStorage.removeItem('google_tokens');
      localStorage.removeItem('google_access_token');
      localStorage.removeItem('google_refresh_token');
      
      // Clear instance variables
      this.accessToken = null;
      
      console.log('Google Calendar disconnected successfully');
    } catch (error) {
      console.error('Error disconnecting:', error);
      throw new Error('Failed to disconnect');
    }
  }
}

// Create singleton instance
let googleCalendarService: GoogleCalendarService | null = null;

export const initializeGoogleCalendar = (config: GoogleCalendarConfig): GoogleCalendarService => {
  googleCalendarService = new GoogleCalendarService(config);
  return googleCalendarService;
};

export const getGoogleCalendarService = (): GoogleCalendarService => {
  if (!googleCalendarService) {
    throw new Error('Google Calendar service not initialized. Call initializeGoogleCalendar first.');
  }
  return googleCalendarService;
};

export { GoogleCalendarService };
export type { GoogleCalendarConfig, CalendarEvent };