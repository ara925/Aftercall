import React, { useState, useEffect } from 'react';
import { 
  Clock, 
  Shield, 
  Monitor, 
  Smartphone, 
  Laptop, 
  Globe, 
  AlertTriangle, 
  X, 
  RefreshCw, 
  LogOut, 
  Settings,
  Eye,
  EyeOff,
  MapPin,
  Calendar,
  Activity
} from 'lucide-react';
import type { UserSession } from '../types';
import { enterpriseAuth } from '../services/enterpriseAuth';

interface SessionManagerProps {
  user: any;
  currentSession?: UserSession;
  onSessionUpdate?: (session: UserSession) => void;
}

const SessionManager: React.FC<SessionManagerProps> = ({ 
  user, 
  currentSession, 
  onSessionUpdate 
}) => {
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState<string | null>(null);
  const [sessionSettings, setSessionSettings] = useState({
    timeout_minutes: 480, // 8 hours
    max_concurrent_sessions: 3,
    require_mfa_for_new_sessions: false,
    auto_logout_on_idle: true,
    idle_timeout_minutes: 30,
    track_location: true,
    notify_new_sessions: true
  });
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    loadUserSessions();
    // Set up session monitoring
    const interval = setInterval(checkSessionStatus, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [user]);

  const loadUserSessions = async () => {
    if (!user) return;
    
    setLoading(true);
    try {
      // In a real implementation, this would fetch from the API
      const mockSessions: UserSession[] = [
        {
          id: 'session-1',
          user_id: user.id,
          session_token: 'current-session-token',
          device_info: {
            type: 'desktop',
            os: 'Windows 11',
            browser: 'Chrome 120.0',
            ip_address: '192.168.1.100'
          },
          location: {
            country: 'United States',
            city: 'New York',
            timezone: 'America/New_York'
          },
          is_current: true,
          last_activity_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(), // 8 hours from now
          created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
          updated_at: new Date().toISOString()
        },
        {
          id: 'session-2',
          user_id: user.id,
          session_token: 'mobile-session-token',
          device_info: {
            type: 'mobile',
            os: 'iOS 17.2',
            browser: 'Safari Mobile',
            ip_address: '10.0.0.50'
          },
          location: {
            country: 'United States',
            city: 'New York',
            timezone: 'America/New_York'
          },
          is_current: false,
          last_activity_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(), // 30 minutes ago
          expires_at: new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString(), // 6 hours from now
          created_at: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
          updated_at: new Date(Date.now() - 30 * 60 * 1000).toISOString()
        },
        {
          id: 'session-3',
          user_id: user.id,
          session_token: 'laptop-session-token',
          device_info: {
            type: 'desktop',
            os: 'macOS 14.2',
            browser: 'Safari 17.2',
            ip_address: '192.168.1.101'
          },
          location: {
            country: 'United States',
            city: 'San Francisco',
            timezone: 'America/Los_Angeles'
          },
          is_current: false,
          last_activity_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
          expires_at: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(), // 4 hours from now
          created_at: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 hours ago
          updated_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
        }
      ];
      
      setSessions(mockSessions);
    } catch (error) {
      console.error('Error loading sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkSessionStatus = async () => {
    // Check for expired sessions and idle timeouts
    const now = new Date();
    const updatedSessions = sessions.map(session => {
      const lastActivity = new Date(session.last_activity_at);
      const idleTime = (now.getTime() - lastActivity.getTime()) / (1000 * 60); // minutes
      
      if (sessionSettings.auto_logout_on_idle && idleTime > sessionSettings.idle_timeout_minutes) {
        // Mark session as expired due to idle timeout
        return { ...session, expires_at: new Date().toISOString() };
      }
      
      return session;
    });
    
    setSessions(updatedSessions);
  };

  const revokeSession = async (sessionId: string) => {
    try {
      await enterpriseAuth.revokeSession(sessionId);
      setSessions(sessions.filter(s => s.id !== sessionId));
      setShowRevokeConfirm(null);
    } catch (error) {
      console.error('Error revoking session:', error);
    }
  };

  const revokeAllOtherSessions = async () => {
    try {
      const otherSessions = sessions.filter(s => !s.is_current);
      for (const session of otherSessions) {
        await enterpriseAuth.revokeSession(session.id);
      }
      setSessions(sessions.filter(s => s.is_current));
    } catch (error) {
      console.error('Error revoking sessions:', error);
    }
  };

  const updateSessionSettings = async () => {
    try {
      // In a real implementation, this would update user preferences
      console.log('Updating session settings:', sessionSettings);
      setShowSettings(false);
    } catch (error) {
      console.error('Error updating session settings:', error);
    }
  };

  const getDeviceIcon = (deviceType: string) => {
    switch (deviceType) {
      case 'mobile':
        return Smartphone;
      case 'tablet':
        return Smartphone;
      case 'desktop':
      default:
        return Monitor;
    }
  };

  const getSessionStatus = (session: UserSession) => {
    const now = new Date();
    const expiresAt = new Date(session.expires_at);
    const lastActivity = new Date(session.last_activity_at);
    const idleTime = (now.getTime() - lastActivity.getTime()) / (1000 * 60); // minutes
    
    if (expiresAt < now) {
      return { status: 'expired', color: 'red', text: 'Expired' };
    }
    
    if (sessionSettings.auto_logout_on_idle && idleTime > sessionSettings.idle_timeout_minutes) {
      return { status: 'idle', color: 'yellow', text: 'Idle Timeout' };
    }
    
    if (idleTime > 60) { // More than 1 hour idle
      return { status: 'inactive', color: 'gray', text: 'Inactive' };
    }
    
    return { status: 'active', color: 'green', text: 'Active' };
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

  const formatTimeRemaining = (expiresAt: string) => {
    const now = new Date();
    const expires = new Date(expiresAt);
    const diffMs = expires.getTime() - now.getTime();
    
    if (diffMs <= 0) return 'Expired';
    
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (diffHours > 0) {
      return `${diffHours}h ${diffMins}m remaining`;
    }
    return `${diffMins}m remaining`;
  };

  const activeSessions = sessions.filter(s => {
    const status = getSessionStatus(s);
    return status.status === 'active' || status.status === 'inactive';
  });

  const expiredSessions = sessions.filter(s => {
    const status = getSessionStatus(s);
    return status.status === 'expired' || status.status === 'idle';
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Session Management</h1>
          <p className="text-gray-600 mt-2">
            Monitor and manage your active sessions across all devices
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </button>
          <button
            onClick={revokeAllOtherSessions}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-red-600 hover:bg-red-700"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Revoke All Others
          </button>
        </div>
      </div>

      {/* Session Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Active Sessions</p>
              <p className="text-2xl font-bold text-green-600">{activeSessions.length}</p>
            </div>
            <Activity className="h-8 w-8 text-green-600" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Sessions</p>
              <p className="text-2xl font-bold text-blue-600">{sessions.length}</p>
            </div>
            <Monitor className="h-8 w-8 text-blue-600" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Session Timeout</p>
              <p className="text-2xl font-bold text-purple-600">{sessionSettings.timeout_minutes / 60}h</p>
            </div>
            <Clock className="h-8 w-8 text-purple-600" />
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Max Concurrent</p>
              <p className="text-2xl font-bold text-orange-600">{sessionSettings.max_concurrent_sessions}</p>
            </div>
            <Shield className="h-8 w-8 text-orange-600" />
          </div>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="bg-white rounded-lg shadow-sm border mb-8">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Active Sessions</h2>
          <p className="text-sm text-gray-600">Sessions that are currently active or recently used</p>
        </div>
        
        <div className="divide-y divide-gray-200">
          {activeSessions.length > 0 ? (
            activeSessions.map((session) => {
              const DeviceIcon = getDeviceIcon(session.device_info.type);
              const status = getSessionStatus(session);
              
              return (
                <div key={session.id} className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0">
                        <DeviceIcon className="h-8 w-8 text-gray-400" />
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-sm font-medium text-gray-900">
                            {session.device_info.os} • {session.device_info.browser}
                          </h3>
                          {session.is_current && (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              Current Session
                            </span>
                          )}
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            status.color === 'green' ? 'bg-green-100 text-green-800' :
                            status.color === 'yellow' ? 'bg-yellow-100 text-yellow-800' :
                            status.color === 'gray' ? 'bg-gray-100 text-gray-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {status.text}
                          </span>
                        </div>
                        
                        <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                          <div className="flex items-center space-x-1">
                            <Globe className="h-4 w-4" />
                            <span>{session.device_info.ip_address}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <MapPin className="h-4 w-4" />
                            <span>{session.location.city}, {session.location.country}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Clock className="h-4 w-4" />
                            <span>Last active {formatTimeAgo(session.last_activity_at)}</span>
                          </div>
                        </div>
                        
                        <div className="mt-2 text-sm text-gray-500">
                          <span>Created {formatTimeAgo(session.created_at)} • {formatTimeRemaining(session.expires_at)}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => loadUserSessions()}
                        className="p-2 text-gray-400 hover:text-gray-600 rounded-md"
                        title="Refresh"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </button>
                      
                      {!session.is_current && (
                        <button
                          onClick={() => setShowRevokeConfirm(session.id)}
                          className="p-2 text-gray-400 hover:text-red-600 rounded-md"
                          title="Revoke Session"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center">
              <Monitor className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No active sessions found</p>
            </div>
          )}
        </div>
      </div>

      {/* Expired/Idle Sessions */}
      {expiredSessions.length > 0 && (
        <div className="bg-white rounded-lg shadow-sm border mb-8">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-900">Expired Sessions</h2>
            <p className="text-sm text-gray-600">Sessions that have expired or timed out</p>
          </div>
          
          <div className="divide-y divide-gray-200">
            {expiredSessions.map((session) => {
              const DeviceIcon = getDeviceIcon(session.device_info.type);
              const status = getSessionStatus(session);
              
              return (
                <div key={session.id} className="p-6 opacity-60">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0">
                        <DeviceIcon className="h-8 w-8 text-gray-400" />
                      </div>
                      
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-sm font-medium text-gray-900">
                            {session.device_info.os} • {session.device_info.browser}
                          </h3>
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            status.color === 'red' ? 'bg-red-100 text-red-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {status.text}
                          </span>
                        </div>
                        
                        <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
                          <div className="flex items-center space-x-1">
                            <Globe className="h-4 w-4" />
                            <span>{session.device_info.ip_address}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <MapPin className="h-4 w-4" />
                            <span>{session.location.city}, {session.location.country}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Clock className="h-4 w-4" />
                            <span>Last active {formatTimeAgo(session.last_activity_at)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Session Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-medium text-gray-900">Session Settings</h3>
              <button
                onClick={() => setShowSettings(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Session Timeout (minutes)
                </label>
                <input
                  type="number"
                  value={sessionSettings.timeout_minutes}
                  onChange={(e) => setSessionSettings({ 
                    ...sessionSettings, 
                    timeout_minutes: parseInt(e.target.value) || 480 
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  min="30"
                  max="1440"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Sessions will automatically expire after this time
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Maximum Concurrent Sessions
                </label>
                <input
                  type="number"
                  value={sessionSettings.max_concurrent_sessions}
                  onChange={(e) => setSessionSettings({ 
                    ...sessionSettings, 
                    max_concurrent_sessions: parseInt(e.target.value) || 3 
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  min="1"
                  max="10"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Maximum number of active sessions allowed
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Idle Timeout (minutes)
                </label>
                <input
                  type="number"
                  value={sessionSettings.idle_timeout_minutes}
                  onChange={(e) => setSessionSettings({ 
                    ...sessionSettings, 
                    idle_timeout_minutes: parseInt(e.target.value) || 30 
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  min="5"
                  max="120"
                  disabled={!sessionSettings.auto_logout_on_idle}
                />
                <p className="text-sm text-gray-500 mt-1">
                  Automatically logout after this period of inactivity
                </p>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Require MFA for New Sessions
                    </label>
                    <p className="text-sm text-gray-500">
                      Require multi-factor authentication when signing in from new devices
                    </p>
                  </div>
                  <button
                    onClick={() => setSessionSettings({ 
                      ...sessionSettings, 
                      require_mfa_for_new_sessions: !sessionSettings.require_mfa_for_new_sessions 
                    })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      sessionSettings.require_mfa_for_new_sessions ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        sessionSettings.require_mfa_for_new_sessions ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Auto-logout on Idle
                    </label>
                    <p className="text-sm text-gray-500">
                      Automatically end sessions after period of inactivity
                    </p>
                  </div>
                  <button
                    onClick={() => setSessionSettings({ 
                      ...sessionSettings, 
                      auto_logout_on_idle: !sessionSettings.auto_logout_on_idle 
                    })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      sessionSettings.auto_logout_on_idle ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        sessionSettings.auto_logout_on_idle ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Track Location
                    </label>
                    <p className="text-sm text-gray-500">
                      Record approximate location for security monitoring
                    </p>
                  </div>
                  <button
                    onClick={() => setSessionSettings({ 
                      ...sessionSettings, 
                      track_location: !sessionSettings.track_location 
                    })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      sessionSettings.track_location ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        sessionSettings.track_location ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">
                      Notify New Sessions
                    </label>
                    <p className="text-sm text-gray-500">
                      Send email notifications for new device sign-ins
                    </p>
                  </div>
                  <button
                    onClick={() => setSessionSettings({ 
                      ...sessionSettings, 
                      notify_new_sessions: !sessionSettings.notify_new_sessions 
                    })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      sessionSettings.notify_new_sessions ? 'bg-blue-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        sessionSettings.notify_new_sessions ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
            
            <div className="flex justify-end space-x-3 mt-8">
              <button
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={updateSessionSettings}
                className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Confirmation Modal */}
      {showRevokeConfirm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="flex items-center mb-4">
              <AlertTriangle className="h-6 w-6 text-red-600 mr-3" />
              <h3 className="text-lg font-medium text-gray-900">Revoke Session</h3>
            </div>
            
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to revoke this session? The user will be logged out immediately and will need to sign in again.
            </p>
            
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setShowRevokeConfirm(null)}
                className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => revokeSession(showRevokeConfirm)}
                className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-red-600 hover:bg-red-700"
              >
                Revoke Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SessionManager;