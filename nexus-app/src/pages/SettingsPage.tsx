import React, { useState, useEffect } from 'react';
import { 
  UserCircleIcon,
  BellIcon,
  CogIcon,
  LinkIcon,
  ShieldCheckIcon,
  DevicePhoneMobileIcon,
  CheckIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';
import { auth } from '../utils/supabase';
import { getIntegrationManager, type IntegrationType } from '../services/integrationManager';
import type { Integration } from '../types';

const SettingsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState('profile');
  
  // Use the globally initialized integration manager
  useEffect(() => {
    const initManager = async () => {
      try {
        const manager = getIntegrationManager();
        setIntegrationManager(manager);
        
        // Load stored tokens and update integration statuses
        loadStoredTokens(manager);
        await updateIntegrationStatuses(manager);
      } catch (error) {
        console.error('Failed to get integration manager:', error);
      }
    };
    
    initManager();
  }, []);
  
  // Load AI preferences from localStorage
  useEffect(() => {
    const storedAiPrefs = localStorage.getItem('ai_prefs');
    if (storedAiPrefs) {
      try {
        setAiPrefs(JSON.parse(storedAiPrefs));
      } catch (error) {
        console.error('Failed to load AI preferences:', error);
      }
    }
    
    const storedJobDescriptions = localStorage.getItem('job_descriptions');
    if (storedJobDescriptions) {
      try {
        const parsed = JSON.parse(storedJobDescriptions);
        // Handle both array and object formats
        if (Array.isArray(parsed)) {
          const jobMap: Record<string, string> = {};
          parsed.forEach((item: any) => {
            if (item.email && item.role) {
              jobMap[item.email] = item.role;
            }
          });
          setJobDescriptions(jobMap);
        } else {
          setJobDescriptions(parsed);
        }
      } catch (error) {
        console.error('Failed to load job descriptions:', error);
      }
    }
  }, []);
  
  const loadStoredTokens = (manager: any) => {
    const integrationTypes: IntegrationType[] = ['google', 'microsoft', 'slack', 'zoom', 'notion'];
    
    integrationTypes.forEach(type => {
      const storedTokens = localStorage.getItem(`${type}_tokens`);
      if (storedTokens) {
        try {
          const tokens = JSON.parse(storedTokens);
          const service = manager.getService(type);
          service.setTokens(tokens);
        } catch (error) {
          console.error(`Failed to load stored tokens for ${type}:`, error);
          localStorage.removeItem(`${type}_tokens`);
        }
      }
    });
  };
  
  const updateIntegrationStatuses = async (manager: any) => {
    try {
      const integrationList = await manager.getIntegrationsForUI();
      setIntegrations(integrationList);
    } catch (error) {
      console.error('Failed to update integration statuses:', error);
    }
  };
  const [notifications, setNotifications] = useState({
    email: true,
    push: false,
    meetingReminders: true,
    taskDeadlines: true,
    weeklyDigest: false,
  });
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [integrationManager, setIntegrationManager] = useState<any>(null);
  const [profile, setProfile] = useState({
    name: 'John Doe',
    email: 'john@example.com',
    timezone: 'America/New_York',
    language: 'en',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  
  // AI Automation preferences state
  const [aiPrefs, setAiPrefs] = useState({
    autoTranscribe: true,
    autoAssignTasks: true,
  });
  const [jobDescriptions, setJobDescriptions] = useState<Record<string, string>>({});
  const [jobEmail, setJobEmail] = useState('');
  const [jobRole, setJobRole] = useState('');

  const tabs = [
    { id: 'profile', name: 'Profile', icon: UserCircleIcon },
    { id: 'notifications', name: 'Notifications', icon: BellIcon },
    { id: 'integrations', name: 'Integrations', icon: LinkIcon },
    { id: 'security', name: 'Security', icon: ShieldCheckIcon },
    { id: 'preferences', name: 'Preferences', icon: CogIcon },
  ];

  const handleSave = async () => {
    setLoading(true);
    setMessage('');
    
    try {
      // Persist AI-related preferences
      localStorage.setItem('ai_prefs', JSON.stringify(aiPrefs));
      localStorage.setItem('job_descriptions', JSON.stringify(jobDescriptions));

      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));
      setMessage('Settings saved successfully!');
    } catch (error) {
      setMessage('Failed to save settings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await auth.signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const renderProfileTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Profile Information</h3>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">
              Full Name
            </label>
            <input
              type="text"
              id="name"
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            />
          </div>
          
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
            />
          </div>
          
          <div>
            <label htmlFor="timezone" className="block text-sm font-medium text-gray-700">
              Timezone
            </label>
            <select
              id="timezone"
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              value={profile.timezone}
              onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
            >
              <option value="America/New_York">Eastern Time (ET)</option>
              <option value="America/Chicago">Central Time (CT)</option>
              <option value="America/Denver">Mountain Time (MT)</option>
              <option value="America/Los_Angeles">Pacific Time (PT)</option>
              <option value="Europe/London">London (GMT)</option>
              <option value="Europe/Paris">Paris (CET)</option>
              <option value="Asia/Tokyo">Tokyo (JST)</option>
            </select>
          </div>
          
          <div>
            <label htmlFor="language" className="block text-sm font-medium text-gray-700">
              Language
            </label>
            <select
              id="language"
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
              value={profile.language}
              onChange={(e) => setProfile({ ...profile, language: e.target.value })}
            >
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="ja">Japanese</option>
            </select>
          </div>
        </div>
      </div>
      
      <div className="pt-6 border-t border-gray-200">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Account Actions</h3>
        <div className="space-y-4">
          <button
            onClick={handleSignOut}
            className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  const renderNotificationsTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Notification Preferences</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <BellIcon className="h-5 w-5 text-gray-400 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-900">Email Notifications</p>
                <p className="text-sm text-gray-500">Receive notifications via email</p>
              </div>
            </div>
            <button
              onClick={() => setNotifications({ ...notifications, email: !notifications.email })}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                notifications.email ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  notifications.email ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <DevicePhoneMobileIcon className="h-5 w-5 text-gray-400 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-900">Push Notifications</p>
                <p className="text-sm text-gray-500">Receive push notifications on your device</p>
              </div>
            </div>
            <button
              onClick={() => setNotifications({ ...notifications, push: !notifications.push })}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                notifications.push ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  notifications.push ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <CalendarIcon className="h-5 w-5 text-gray-400 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-900">Meeting Reminders</p>
                <p className="text-sm text-gray-500">Get reminded before meetings start</p>
              </div>
            </div>
            <button
              onClick={() => setNotifications({ ...notifications, meetingReminders: !notifications.meetingReminders })}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                notifications.meetingReminders ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  notifications.meetingReminders ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <CheckIcon className="h-5 w-5 text-gray-400 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-900">Task Deadlines</p>
                <p className="text-sm text-gray-500">Get notified when tasks are due</p>
              </div>
            </div>
            <button
              onClick={() => setNotifications({ ...notifications, taskDeadlines: !notifications.taskDeadlines })}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                notifications.taskDeadlines ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  notifications.taskDeadlines ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const handleIntegrationConnect = async (integration: Integration) => {
    if (!integrationManager) {
      setMessage('Integration manager not initialized');
      return;
    }
    
    try {
      setLoading(true);
      
      // Map integration IDs to types
      const typeMap: Record<string, IntegrationType> = {
        'google-calendar': 'google',
        'microsoft-teams': 'microsoft',
        'slack': 'slack',
        'zoom': 'zoom',
        'notion': 'notion'
      };
      
      const integrationType = typeMap[integration.id];
      if (!integrationType) {
        throw new Error('Unknown integration type');
      }
      
      if (integration.status === 'connected') {
        // Disconnect
        await integrationManager.disconnect(integrationType);
        localStorage.removeItem(`${integrationType}_tokens`);
        setMessage(`Successfully disconnected from ${integration.name}`);
      } else {
        // Connect
        if (integrationType === 'google') {
          // Clear any stale tokens first to force fresh consent
          localStorage.removeItem('google_tokens');
          localStorage.removeItem('google_access_token');
          localStorage.removeItem('google_refresh_token');
          
          // Use popup flow for Google Calendar
          const service = integrationManager.getService('google');
          const tokens = await service.signIn();
          localStorage.setItem('google_tokens', JSON.stringify(tokens));
          setMessage(`Successfully connected to ${integration.name}`);
        } else {
          // Use redirect flow for other integrations
          const authUrl = await integrationManager.getAuthUrl(integrationType);
          window.location.href = authUrl;
          return; // Don't update UI yet, will be handled by callback
        }
      }
      
      // Update integration statuses
      await updateIntegrationStatuses(integrationManager);
    } catch (error: any) {
      console.error('Integration action failed:', error);
      // Surface more helpful error details to the user (robust stringification)
      let details = '';
      if (error) {
        if (typeof error === 'string') {
          details = error;
        } else if (error.message) {
          details = error.message;
        } else if (error.error_description) {
          details = typeof error.error_description === 'string' ? error.error_description : JSON.stringify(error.error_description);
        } else if (error.error) {
          details = typeof error.error === 'string' ? error.error : JSON.stringify(error.error);
        } else {
          try {
            details = JSON.stringify(error);
          } catch {
            details = String(error);
          }
        }
      }
      const action = integration.status === 'connected' ? 'disconnect from' : 'connect to';
      setMessage(`Failed to ${action} ${integration.name}${details ? `: ${details}` : ''}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDebugGoogleAuth = async () => {
    if (!integrationManager) {
      setMessage('Integration manager not initialized');
      return;
    }
    
    try {
      setLoading(true);
      const service = integrationManager.getService('google');
      const result = await service.testAuth();
      setMessage(`Google auth test successful: ${JSON.stringify(result)}`);
    } catch (error: any) {
      console.error('Google auth test failed:', error);
      let details = '';
      if (error?.result?.error?.message) {
        details = error.result.error.message;
      } else if (error?.message) {
        details = error.message;
      } else {
        details = String(error);
      }
      setMessage(`Google auth test failed: ${details}`);
    } finally {
      setLoading(false);
    }
  };
  
  const getIntegrationDescription = (integration: Integration): string => {
    const descriptions: Record<string, string> = {
      'google-calendar': 'Sync meetings with Google Calendar',
      'microsoft-teams': 'Join Teams meetings directly',
      'slack': 'Send meeting summaries to Slack',
      'zoom': 'Record and transcribe Zoom meetings',
      'notion': 'Export meeting notes to Notion'
    };
    return descriptions[integration.id] || 'Third-party integration';
  };
  
  const renderIntegrationsTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Connected Services</h3>
        <div className="space-y-4">
          {integrations.map((integration) => (
            <div key={integration.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
              <div className="flex items-center">
                <LinkIcon className="h-8 w-8 text-gray-400 mr-4" />
                <div>
                  <p className="text-sm font-medium text-gray-900">{integration.name}</p>
                  <p className="text-sm text-gray-500">{getIntegrationDescription(integration)}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  integration.status === 'connected'
                    ? 'bg-green-100 text-green-800'
                    : integration.status === 'error'
                    ? 'bg-red-100 text-red-800'
                    : 'bg-gray-100 text-gray-800'
                }`}>
                  {integration.status === 'connected' ? 'Connected' : 
                   integration.status === 'error' ? 'Error' : 'Not Connected'}
                </span>
                <button
                  onClick={() => handleIntegrationConnect(integration)}
                  disabled={loading}
                  className={`px-3 py-1 text-sm font-medium rounded-md disabled:opacity-50 disabled:cursor-not-allowed ${
                    integration.status === 'connected'
                      ? 'text-red-700 bg-red-100 hover:bg-red-200'
                      : 'text-primary-700 bg-primary-100 hover:bg-primary-200'
                  }`}
                >
                  {integration.status === 'connected' ? 'Disconnect' : 'Connect'}
                </button>
                {integration.id === 'google-calendar' && (
                  <button
                    onClick={handleDebugGoogleAuth}
                    disabled={loading}
                    className="px-3 py-1 text-xs font-medium rounded-md text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-50"
                    title="Run a quick Google auth test"
                  >
                    Test
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        
        {integrations.length === 0 && (
          <div className="text-center py-8">
            <LinkIcon className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">No integrations available</h3>
            <p className="mt-1 text-sm text-gray-500">
              Integration manager is not properly configured.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const renderSecurityTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Security Settings</h3>
        <div className="space-y-4">
          <div className="p-4 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Change Password</h4>
            <p className="text-sm text-gray-500 mb-4">Update your password to keep your account secure.</p>
            <button className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500">
              Change Password
            </button>
          </div>
          
          <div className="p-4 border border-gray-200 rounded-lg">
            <h4 className="text-sm font-medium text-gray-900 mb-2">Two-Factor Authentication</h4>
            <p className="text-sm text-gray-500 mb-4">Add an extra layer of security to your account.</p>
            <button className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500">
              Enable 2FA
            </button>
          </div>
          
          <div className="p-4 border border-red-200 rounded-lg bg-red-50">
            <h4 className="text-sm font-medium text-red-900 mb-2">Delete Account</h4>
            <p className="text-sm text-red-700 mb-4">Permanently delete your account and all associated data.</p>
            <button className="inline-flex items-center px-3 py-2 border border-red-300 shadow-sm text-sm leading-4 font-medium rounded-md text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500">
              Delete Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderPreferencesTab = () => (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Application Preferences</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Default Meeting Duration
            </label>
            <select className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm">
              <option value="30">30 minutes</option>
              <option value="60">1 hour</option>
              <option value="90">1.5 hours</option>
              <option value="120">2 hours</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Auto-save Frequency
            </label>
            <select className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm">
              <option value="30">Every 30 seconds</option>
              <option value="60">Every minute</option>
              <option value="300">Every 5 minutes</option>
              <option value="600">Every 10 minutes</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Theme
            </label>
            <select className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm">
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </div>
        </div>
      </div>

      {/* AI Automation Preferences */}
      <div className="pt-4 border-t border-gray-200">
        <h3 className="text-lg font-medium text-gray-900 mb-4">AI Automation</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <CogIcon className="h-5 w-5 text-gray-400 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-900">Auto-transcribe new meetings</p>
                <p className="text-sm text-gray-500">Automatically run AI transcription when a new meeting recording is uploaded</p>
              </div>
            </div>
            <button
              onClick={() => setAiPrefs({ ...aiPrefs, autoTranscribe: !aiPrefs.autoTranscribe })}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                aiPrefs.autoTranscribe ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  aiPrefs.autoTranscribe ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <CheckIcon className="h-5 w-5 text-gray-400 mr-3" />
              <div>
                <p className="text-sm font-medium text-gray-900">Auto-assign tasks</p>
                <p className="text-sm text-gray-500">Assign generated tasks to participants based on their job descriptions</p>
              </div>
            </div>
            <button
              onClick={() => setAiPrefs({ ...aiPrefs, autoAssignTasks: !aiPrefs.autoAssignTasks })}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 ${
                aiPrefs.autoAssignTasks ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  aiPrefs.autoAssignTasks ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Participant Job Descriptions */}
      <div className="pt-4 border-t border-gray-200">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Participant Job Descriptions</h3>
        <p className="text-sm text-gray-500 mb-3">Add the participants' emails and brief job descriptions so AI can assign tasks intelligently.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="email"
            placeholder="email@example.com"
            value={jobEmail}
            onChange={(e) => setJobEmail(e.target.value)}
            className="sm:col-span-1 mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
          />
          <input
            type="text"
            placeholder="e.g., Frontend Engineer focusing on React and UI/UX"
            value={jobRole}
            onChange={(e) => setJobRole(e.target.value)}
            className="sm:col-span-2 mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
          />
        </div>
        <div className="mt-3">
          <button
            onClick={() => {
              if (!jobEmail || !jobRole) return;
              setJobDescriptions(prev => ({ ...prev, [jobEmail]: jobRole }));
              setJobEmail('');
              setJobRole('');
            }}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            Add/Update
          </button>
        </div>

        {/* List existing entries */}
        <div className="mt-4">
          {Object.keys(jobDescriptions).length === 0 ? (
            <p className="text-sm text-gray-500">No job descriptions added yet.</p>
          ) : (
            <ul className="divide-y divide-gray-200 border border-gray-200 rounded-md">
              {Object.entries(jobDescriptions).map(([email, role]) => (
                <li key={email} className="flex items-center justify-between p-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{email}</p>
                    <p className="text-sm text-gray-500">{role}</p>
                  </div>
                  <button
                    onClick={() => {
                      const { [email]: _, ...rest } = jobDescriptions;
                      setJobDescriptions(rest);
                    }}
                    className="px-3 py-1 text-sm font-medium rounded-md text-red-700 bg-red-100 hover:bg-red-200"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="mt-2 text-gray-600">
          Manage your account settings and preferences.
        </p>
      </div>

      {message && (
        <div className={`mb-6 rounded-md p-4 ${
          message.includes('success') ? 'bg-green-50' : 'bg-red-50'
        }`}>
          <div className={`text-sm ${
            message.includes('success') ? 'text-green-700' : 'text-red-700'
          }`}>
            {message}
          </div>
        </div>
      )}

      <div className="bg-white shadow rounded-lg">
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8 px-6" aria-label="Tabs">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`group inline-flex items-center py-4 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className={`-ml-0.5 mr-2 h-5 w-5 ${
                    activeTab === tab.id ? 'text-primary-500' : 'text-gray-400 group-hover:text-gray-500'
                  }`} />
                  {tab.name}
                </button>
              );
            })}
          </nav>
        </div>
        
        <div className="p-6">
          {activeTab === 'profile' && renderProfileTab()}
          {activeTab === 'notifications' && renderNotificationsTab()}
          {activeTab === 'integrations' && renderIntegrationsTab()}
          {activeTab === 'security' && renderSecurityTab()}
          {activeTab === 'preferences' && renderPreferencesTab()}
        </div>
        
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end">
          <button
            onClick={handleSave}
            disabled={loading}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
            ) : null}
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;