import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getIntegrationManager, type IntegrationType } from '../services/integrationManager';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

interface OAuthCallbackProps {
  integrationType: IntegrationType;
}

const OAuthCallback: React.FC<OAuthCallbackProps> = ({ integrationType }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const handleCallback = async () => {
      const code = searchParams.get('code');
      const error = searchParams.get('error');

      if (error) {
        console.error(`OAuth error for ${integrationType}:`, error);
        setStatus('error');
        setMessage(`Authentication failed: ${error}`);
        return;
      }

      if (!code) {
        setStatus('error');
        setMessage('Missing authorization code');
        return;
      }

      try {
        const integrationManager = getIntegrationManager();
        
        // Exchange code via integrationManager (which routes to secure backend for Google)
        const tokens = await integrationManager.exchangeCodeForToken(integrationType, code);
        console.log('Tokens received:', tokens);

        // Test authentication
        const isAuthenticated = await integrationManager.testAuth(integrationType);
        if (!isAuthenticated) {
          throw new Error('Post-authentication test failed');
        }

        setStatus('success');
        setMessage(`Successfully connected to ${getIntegrationDisplayName(integrationType)}`);
        
        // Redirect after a brief success display
        setTimeout(() => {
          navigate('/settings?tab=integrations', { replace: true });
        }, 1500);

      } catch (error: any) {
        console.error('OAuth callback handling failed:', error);
        setStatus('error');
        setMessage(error?.message || 'Authentication failed');
      }
    };

    handleCallback();
  }, [integrationType, navigate, searchParams]);

  // Auto redirect on error after 3 seconds
  useEffect(() => {
    if (status === 'error') {
      const timer = setTimeout(() => {
        navigate('/settings?tab=integrations', { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [status, navigate]);

  const getIntegrationDisplayName = (type: IntegrationType): string => {
    switch (type) {
      case 'google':
        return 'Google Calendar';
      case 'microsoft':
        return 'Microsoft Teams';
      case 'slack':
        return 'Slack';
      case 'zoom':
        return 'Zoom';
      case 'notion':
        return 'Notion';
      default:
        return type;
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'loading':
        return <Loader2 className="w-8 h-8 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle className="w-8 h-8 text-green-500" />;
      case 'error':
        return <XCircle className="w-8 h-8 text-red-500" />;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'loading':
        return 'text-blue-600';
      case 'success':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
        <div className="mb-6">
          {getStatusIcon()}
        </div>
        
        <h1 className={`text-2xl font-bold mb-4 ${getStatusColor()}`}>
          {status === 'loading' && 'Connecting...'}
          {status === 'success' && 'Connected!'}
          {status === 'error' && 'Connection Failed'}
        </h1>
        
        <p className="text-gray-600 mb-6">
          {status === 'loading' && `Connecting to ${getIntegrationDisplayName(integrationType)}...`}
          {message}
        </p>
        
        {status === 'success' && (
          <div className="text-sm text-gray-500">
            Redirecting to settings...
          </div>
        )}
        
        {status === 'error' && (
          <div className="space-y-4">
            <button
              onClick={() => navigate('/settings?tab=integrations', { replace: true })}
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Return to Settings
            </button>
            <div className="text-sm text-gray-500">
              Auto-redirecting in a few seconds...
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OAuthCallback;