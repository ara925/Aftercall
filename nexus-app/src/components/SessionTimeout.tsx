import React, { useState, useEffect } from 'react';
import { Clock, AlertTriangle, RefreshCw, LogOut, Shield } from 'lucide-react';
import { tokenManager } from '../services/tokenManager';

interface SessionTimeoutProps {
  onSessionExpired?: () => void;
  onSessionExtended?: () => void;
}

const SessionTimeout: React.FC<SessionTimeoutProps> = ({
  onSessionExpired,
  onSessionExtended
}) => {
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [showWarning, setShowWarning] = useState(false);
  const [isExtending, setIsExtending] = useState(false);
  const [sessionConfig, setSessionConfig] = useState(tokenManager.getSessionConfig());

  useEffect(() => {
    const interval = setInterval(() => {
      const remaining = tokenManager.getTimeUntilExpiry();
      setTimeRemaining(remaining);

      // Show warning when 5 minutes or less remaining
      if (remaining <= 5 * 60 * 1000 && remaining > 0) {
        setShowWarning(true);
      } else if (remaining <= 0) {
        setShowWarning(false);
        onSessionExpired?.();
      } else {
        setShowWarning(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [onSessionExpired]);

  const formatTime = (milliseconds: number): string => {
    const totalSeconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleExtendSession = async () => {
    setIsExtending(true);
    try {
      // Simulate session extension
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Reset the session timer
      const newConfig = tokenManager.getSessionConfig();
      setSessionConfig(newConfig);
      setShowWarning(false);
      onSessionExtended?.();
    } catch (error) {
      console.error('Failed to extend session:', error);
    } finally {
      setIsExtending(false);
    }
  };

  const handleLogout = () => {
    tokenManager.logout();
  };

  if (!showWarning) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 bg-white border border-yellow-300 rounded-lg shadow-lg p-4 max-w-sm z-50">
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0">
          <AlertTriangle className="h-6 w-6 text-yellow-600" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-medium text-gray-900">
            Session Timeout Warning
          </h3>
          <div className="mt-2 text-sm text-gray-600">
            <p>Your session will expire in:</p>
            <div className="flex items-center mt-1 space-x-2">
              <Clock className="h-4 w-4 text-red-600" />
              <span className="font-mono text-lg font-bold text-red-600">
                {formatTime(timeRemaining)}
              </span>
            </div>
          </div>
          <div className="mt-4 flex space-x-2">
            <button
              onClick={handleExtendSession}
              disabled={isExtending}
              className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-yellow-600 hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 disabled:opacity-50"
            >
              {isExtending ? (
                <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Shield className="h-4 w-4 mr-1" />
              )}
              {isExtending ? 'Extending...' : 'Extend Session'}
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              <LogOut className="h-4 w-4 mr-1" />
              Logout
            </button>
          </div>
        </div>
        <button
          onClick={() => setShowWarning(false)}
          className="flex-shrink-0 text-gray-400 hover:text-gray-600"
        >
          <span className="sr-only">Close</span>
          <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default SessionTimeout;