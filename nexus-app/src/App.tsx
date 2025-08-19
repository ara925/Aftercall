import React, { useEffect, useState, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { auth } from './utils/supabase';
import { initializeIntegrationManager } from './services/integrationManager';
import { tokenManager } from './services/tokenManager';
import { AuthProvider } from './contexts/AuthContext';
import { EnterpriseRoutes } from './routes/enterpriseRoutes';
import Layout from './components/Layout';
import SessionTimeout from './components/SessionTimeout';
import { TenantProvider } from './contexts/TenantContext';
import OrganizationSwitcher from './components/OrganizationSwitcher';
import HomePage from './pages/HomePage';
import AllMeetingsPage from './pages/AllMeetingsPage';
import UploadRecordingPage from './pages/UploadRecordingPage';
import MeetingDetailsPage from './pages/MeetingDetailsPage';
import TaskManagementPage from './pages/TaskManagementPage';
import SettingsPage from './pages/SettingsPage';
import LoginPage from './pages/LoginPage';
import SignUpPage from './pages/SignUpPage';
import OAuthCallback from './components/OAuthCallback';
import type { User } from '@supabase/supabase-js';
import PublicMeetingPage from './pages/PublicMeetingPage';
const ChatPage = React.lazy(() => import('./pages/ChatPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Initialize IntegrationManager early to preload Google scripts
    const initIntegrations = () => {
      try {
        const config = {
          google: {
            clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
            apiKey: import.meta.env.VITE_GOOGLE_API_KEY || '',
            redirectUri: import.meta.env.VITE_GOOGLE_REDIRECT_URI || 'http://localhost:5173/auth/google/callback',
            clientSecret: import.meta.env.VITE_GOOGLE_CLIENT_SECRET || ''
          },
          microsoft: {
            clientId: import.meta.env.VITE_MICROSOFT_CLIENT_ID || '',
            clientSecret: import.meta.env.VITE_MICROSOFT_CLIENT_SECRET || '',
            redirectUri: import.meta.env.VITE_MICROSOFT_REDIRECT_URI || 'http://localhost:5173/auth/microsoft/callback',
            tenantId: import.meta.env.VITE_MICROSOFT_TENANT_ID || 'common'
          },
          slack: {
            clientId: import.meta.env.VITE_SLACK_CLIENT_ID || '',
            clientSecret: import.meta.env.VITE_SLACK_CLIENT_SECRET || '',
            redirectUri: import.meta.env.VITE_SLACK_REDIRECT_URI || 'http://localhost:5173/auth/slack/callback',
            signingSecret: import.meta.env.VITE_SLACK_SIGNING_SECRET || ''
          },
          zoom: {
            clientId: import.meta.env.VITE_ZOOM_CLIENT_ID || '',
            clientSecret: import.meta.env.VITE_ZOOM_CLIENT_SECRET || '',
            redirectUri: import.meta.env.VITE_ZOOM_REDIRECT_URI || 'http://localhost:5173/auth/zoom/callback',
            accountId: import.meta.env.VITE_ZOOM_ACCOUNT_ID || ''
          },
          notion: {
            clientId: import.meta.env.VITE_NOTION_CLIENT_ID || '',
            clientSecret: import.meta.env.VITE_NOTION_CLIENT_SECRET || '',
            redirectUri: import.meta.env.VITE_NOTION_REDIRECT_URI || 'http://localhost:5173/auth/notion/callback'
          }
        };
        
        const manager = initializeIntegrationManager(config);
        // Pre-initialize all integrations, especially Google (preloads scripts)
        manager.initializeAll();
      } catch (error) {
        console.error('Failed to initialize integrations:', error);
      }
    };

    // Initialize integrations immediately
    initIntegrations();

    // Get initial user
    auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router>
          <div className="min-h-screen bg-gray-50">
            {!user ? (
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignUpPage />} />
                <Route path="/public/meeting/:token" element={<PublicMeetingPage />} />
                <Route path="/auth/google/callback" element={<OAuthCallback integrationType="google" />} />
                <Route path="/auth/microsoft/callback" element={<OAuthCallback integrationType="microsoft" />} />
                <Route path="/auth/slack/callback" element={<OAuthCallback integrationType="slack" />} />
                <Route path="/auth/zoom/callback" element={<OAuthCallback integrationType="zoom" />} />
                <Route path="/auth/notion/callback" element={<OAuthCallback integrationType="notion" />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            ) : (
              <TenantProvider>
                <Layout user={user}>
                  <div className="flex items-center justify-between p-4 border-b">
                    <OrganizationSwitcher />
                  </div>
                  <SessionTimeout 
                    onSessionExpired={() => {
                      setUser(null);
                      window.location.href = '/login';
                    }}
                    onSessionExtended={() => {
                      console.log('Session extended successfully');
                    }}
                  />
                  <Routes>
                    <Route path="/" element={<AllMeetingsPage />} />
                    <Route path="/meetings" element={<AllMeetingsPage />} />
                    <Route path="/meetings/:id" element={<MeetingDetailsPage />} />
                    <Route path="/upload" element={<UploadRecordingPage />} />
                    <Route path="/tasks" element={<TaskManagementPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/chat" element={
                      <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div></div>}>
                        <ChatPage user={user} />
                      </Suspense>
                    } />
                    
                    {/* Public routes accessible even when logged in */}
                    <Route path="/public/meeting/:token" element={<PublicMeetingPage />} />

                    {/* Enterprise Routes */}
                    <Route path="/admin/*" element={<EnterpriseRoutes />} />
                    <Route path="/organization/*" element={<EnterpriseRoutes />} />
                    <Route path="/security/*" element={<EnterpriseRoutes />} />
                    <Route path="/data/*" element={<EnterpriseRoutes />} />
                    <Route path="/workflows/*" element={<EnterpriseRoutes />} />
                    <Route path="/search" element={<EnterpriseRoutes />} />
                    <Route path="/analytics/*" element={<EnterpriseRoutes />} />
                    <Route path="/enterprise/*" element={<EnterpriseRoutes />} />
                    
                    <Route path="/auth/google/callback" element={<OAuthCallback integrationType="google" />} />
                    <Route path="/auth/microsoft/callback" element={<OAuthCallback integrationType="microsoft" />} />
                    <Route path="/auth/slack/callback" element={<OAuthCallback integrationType="slack" />} />
                    <Route path="/auth/zoom/callback" element={<OAuthCallback integrationType="zoom" />} />
                    <Route path="/auth/notion/callback" element={<OAuthCallback integrationType="notion" />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Layout>
              </TenantProvider>
            )}
          </div>
        </Router>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
