import type { UserSession } from '../types';
import { enterpriseAuth } from './enterpriseAuth';

interface TokenData {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
  token_type: string;
  scope?: string;
}

interface SessionConfig {
  maxSessionDuration: number; // in milliseconds
  idleTimeout: number; // in milliseconds
  refreshThreshold: number; // refresh when token expires in this many milliseconds
  maxConcurrentSessions: number;
  requireMfaRenewal: boolean;
}

class TokenManager {
  private static instance: TokenManager;
  private tokens: Map<string, TokenData> = new Map();
  private sessionConfig: SessionConfig;
  private idleTimer: NodeJS.Timeout | null = null;
  private refreshTimer: NodeJS.Timeout | null = null;
  private lastActivity: number = Date.now();
  private isActive: boolean = true;
  private sessionWarningShown: boolean = false;

  private constructor() {
    this.sessionConfig = {
      maxSessionDuration: 8 * 60 * 60 * 1000, // 8 hours
      idleTimeout: 30 * 60 * 1000, // 30 minutes
      refreshThreshold: 5 * 60 * 1000, // 5 minutes
      maxConcurrentSessions: 3,
      requireMfaRenewal: false
    };

    this.initializeActivityTracking();
    this.initializeTokenRefresh();
    this.loadStoredTokens();
  }

  public static getInstance(): TokenManager {
    if (!TokenManager.instance) {
      TokenManager.instance = new TokenManager();
    }
    return TokenManager.instance;
  }

  /**
   * Initialize activity tracking for idle timeout
   */
  private initializeActivityTracking(): void {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    const resetIdleTimer = () => {
      this.lastActivity = Date.now();
      this.resetIdleTimeout();
    };

    events.forEach(event => {
      document.addEventListener(event, resetIdleTimer, true);
    });

    // Start idle timeout
    this.resetIdleTimeout();
  }

  /**
   * Reset idle timeout
   */
  private resetIdleTimeout(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
    }

    this.idleTimer = setTimeout(() => {
      this.handleIdleTimeout();
    }, this.sessionConfig.idleTimeout);
  }

  /**
   * Handle idle timeout
   */
  private handleIdleTimeout(): void {
    const timeSinceActivity = Date.now() - this.lastActivity;
    
    if (timeSinceActivity >= this.sessionConfig.idleTimeout) {
      this.showIdleWarning();
      
      // Give user 2 minutes to respond before auto-logout
      setTimeout(() => {
        if (Date.now() - this.lastActivity >= this.sessionConfig.idleTimeout + 2 * 60 * 1000) {
          this.handleSessionExpiry('idle');
        }
      }, 2 * 60 * 1000);
    }
  }

  /**
   * Show idle warning to user
   */
  private showIdleWarning(): void {
    if (this.sessionWarningShown) return;
    
    this.sessionWarningShown = true;
    
    const warning = document.createElement('div');
    warning.id = 'session-warning';
    warning.className = 'fixed top-4 right-4 bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded shadow-lg z-50';
    warning.innerHTML = `
      <div class="flex items-center">
        <svg class="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
          <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
        </svg>
        <div>
          <p class="font-medium">Session Timeout Warning</p>
          <p class="text-sm">Your session will expire in 2 minutes due to inactivity.</p>
          <button id="extend-session" class="mt-2 bg-yellow-600 text-white px-3 py-1 rounded text-sm hover:bg-yellow-700">
            Extend Session
          </button>
        </div>
        <button id="close-warning" class="ml-4 text-yellow-600 hover:text-yellow-800">
          <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd"></path>
          </svg>
        </button>
      </div>
    `;

    document.body.appendChild(warning);

    // Handle extend session
    document.getElementById('extend-session')?.addEventListener('click', () => {
      this.extendSession();
      this.removeWarning();
    });

    // Handle close warning
    document.getElementById('close-warning')?.addEventListener('click', () => {
      this.removeWarning();
    });
  }

  /**
   * Remove session warning
   */
  private removeWarning(): void {
    const warning = document.getElementById('session-warning');
    if (warning) {
      warning.remove();
      this.sessionWarningShown = false;
    }
  }

  /**
   * Extend current session
   */
  private extendSession(): void {
    this.lastActivity = Date.now();
    this.resetIdleTimeout();
    
    // Refresh tokens if needed
    this.refreshTokensIfNeeded();
  }

  /**
   * Initialize automatic token refresh
   */
  private initializeTokenRefresh(): void {
    this.refreshTimer = setInterval(() => {
      this.refreshTokensIfNeeded();
    }, 60000); // Check every minute
  }

  /**
   * Load stored tokens from secure storage
   */
  private loadStoredTokens(): void {
    try {
      const storedTokens = localStorage.getItem('secure_tokens');
      if (storedTokens) {
        const parsed = JSON.parse(storedTokens);
        Object.entries(parsed).forEach(([key, value]) => {
          this.tokens.set(key, value as TokenData);
        });
      }
    } catch (error) {
      console.error('Failed to load stored tokens:', error);
    }
  }

  /**
   * Store tokens securely
   */
  private storeTokens(): void {
    try {
      const tokenObj = Object.fromEntries(this.tokens);
      localStorage.setItem('secure_tokens', JSON.stringify(tokenObj));
    } catch (error) {
      console.error('Failed to store tokens:', error);
    }
  }

  /**
   * Set token for a service
   */
  public setToken(service: string, tokenData: TokenData): void {
    this.tokens.set(service, {
      ...tokenData,
      expires_at: Date.now() + (tokenData.expires_at || 3600) * 1000
    });
    this.storeTokens();
  }

  /**
   * Get token for a service
   */
  public getToken(service: string): TokenData | null {
    const token = this.tokens.get(service);
    if (!token) return null;

    // Check if token is expired
    if (Date.now() >= token.expires_at) {
      this.tokens.delete(service);
      this.storeTokens();
      return null;
    }

    return token;
  }

  /**
   * Check if token needs refresh
   */
  public needsRefresh(service: string): boolean {
    const token = this.tokens.get(service);
    if (!token) return false;

    return Date.now() >= (token.expires_at - this.sessionConfig.refreshThreshold);
  }

  /**
   * Refresh tokens if needed
   */
  private async refreshTokensIfNeeded(): Promise<void> {
    for (const [service, token] of this.tokens.entries()) {
      if (this.needsRefresh(service) && token.refresh_token) {
        try {
          await this.refreshToken(service);
        } catch (error) {
          console.error(`Failed to refresh token for ${service}:`, error);
          // Remove invalid token
          this.tokens.delete(service);
        }
      }
    }
    this.storeTokens();
  }

  /**
   * Refresh token for a specific service
   */
  public async refreshToken(service: string): Promise<TokenData | null> {
    const token = this.tokens.get(service);
    if (!token || !token.refresh_token) {
      throw new Error(`No refresh token available for ${service}`);
    }

    try {
      let newTokenData: any;

      switch (service) {
        case 'google':
          newTokenData = await this.refreshGoogleToken(token.refresh_token);
          break;
        case 'zoom':
          newTokenData = await this.refreshZoomToken(token.refresh_token);
          break;
        case 'microsoft':
          newTokenData = await this.refreshMicrosoftToken(token.refresh_token);
          break;
        default:
          throw new Error(`Unknown service: ${service}`);
      }

      const refreshedToken: TokenData = {
        access_token: newTokenData.access_token,
        refresh_token: newTokenData.refresh_token || token.refresh_token,
        expires_at: Date.now() + (newTokenData.expires_in || 3600) * 1000,
        token_type: newTokenData.token_type || 'Bearer',
        scope: newTokenData.scope
      };

      this.tokens.set(service, refreshedToken);
      this.storeTokens();
      return refreshedToken;
    } catch (error) {
      console.error(`Failed to refresh ${service} token:`, error);
      throw error;
    }
  }

  /**
   * Refresh Google token
   */
  private async refreshGoogleToken(refreshToken: string): Promise<any> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        client_id: (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '' || '',
        client_secret: (import.meta as any).env?.VITE_GOOGLE_CLIENT_SECRET || '' || '',
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      })
    });

    if (!response.ok) {
      throw new Error(`Google token refresh failed: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Refresh Zoom token
   */
  private async refreshZoomToken(refreshToken: string): Promise<any> {
    const credentials = btoa(`${(import.meta as any).env?.VITE_ZOOM_CLIENT_ID || ''}:${(import.meta as any).env?.VITE_ZOOM_CLIENT_SECRET || ''}`);
    
    const response = await fetch('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      })
    });

    if (!response.ok) {
      throw new Error(`Zoom token refresh failed: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Refresh Microsoft token
   */
  private async refreshMicrosoftToken(refreshToken: string): Promise<any> {
    const tenantId = (import.meta as any).env?.VITE_MICROSOFT_TENANT_ID || 'common' || 'common';
    const tokenUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;
    
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        client_id: (import.meta as any).env?.VITE_MICROSOFT_CLIENT_ID || '' || '',
        client_secret: (import.meta as any).env?.VITE_MICROSOFT_CLIENT_SECRET || '' || '',
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      })
    });

    if (!response.ok) {
      throw new Error(`Microsoft token refresh failed: ${response.status}`);
    }

    return response.json();
  }

  /**
   * Handle session expiry
   */
  private handleSessionExpiry(reason: 'idle' | 'timeout' | 'manual'): void {
    this.isActive = false;
    this.clearAllTokens();
    this.clearTimers();
    
    // Notify user and redirect to login
    this.showSessionExpiredMessage(reason);
    
    // Clear session from backend
    enterpriseAuth.revokeCurrentSession();
    
    // Redirect to login after a short delay
    setTimeout(() => {
      window.location.href = '/login';
    }, 3000);
  }

  /**
   * Show session expired message
   */
  private showSessionExpiredMessage(reason: string): void {
    const message = document.createElement('div');
    message.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
    message.innerHTML = `
      <div class="bg-white rounded-lg p-6 max-w-md mx-4">
        <div class="flex items-center mb-4">
          <svg class="w-6 h-6 text-red-600 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"></path>
          </svg>
          <h3 class="text-lg font-medium text-gray-900">Session Expired</h3>
        </div>
        <p class="text-gray-600 mb-4">
          Your session has expired due to ${reason === 'idle' ? 'inactivity' : reason}. 
          You will be redirected to the login page.
        </p>
        <div class="flex justify-end">
          <button onclick="window.location.href='/login'" class="bg-indigo-600 text-white px-4 py-2 rounded hover:bg-indigo-700">
            Go to Login
          </button>
        </div>
      </div>
    `;
    
    document.body.appendChild(message);
  }

  /**
   * Clear all tokens
   */
  public clearAllTokens(): void {
    this.tokens.clear();
    localStorage.removeItem('secure_tokens');
    localStorage.removeItem('google_tokens');
    localStorage.removeItem('google_access_token');
  }

  /**
   * Clear all timers
   */
  private clearTimers(): void {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  /**
   * Update session configuration
   */
  public updateSessionConfig(config: Partial<SessionConfig>): void {
    this.sessionConfig = { ...this.sessionConfig, ...config };
    
    // Reset timers with new configuration
    this.resetIdleTimeout();
  }

  /**
   * Get session configuration
   */
  public getSessionConfig(): SessionConfig {
    return { ...this.sessionConfig };
  }

  /**
   * Check if session is active
   */
  public isSessionActive(): boolean {
    return this.isActive;
  }

  /**
   * Get time until session expires
   */
  public getTimeUntilExpiry(): number {
    return Math.max(0, this.sessionConfig.idleTimeout - (Date.now() - this.lastActivity));
  }

  /**
   * Manually logout
   */
  public logout(): void {
    this.handleSessionExpiry('manual');
  }

  /**
   * Cleanup on page unload
   */
  public cleanup(): void {
    this.clearTimers();
  }
}

// Export singleton instance
export const tokenManager = TokenManager.getInstance();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  tokenManager.cleanup();
});

export default tokenManager;