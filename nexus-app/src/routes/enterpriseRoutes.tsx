import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import AdminDashboard from '../pages/AdminDashboard';
import MFASetup from '../components/MFASetup';
import OrganizationManager from '../components/OrganizationManager';
import SessionManager from '../components/SessionManager';
import SecurityCompliance from '../components/SecurityCompliance';
import DataExport from '../components/DataExport';
import BulkOperations from '../components/BulkOperations';
import { SystemHealthMonitoring } from '../components/SystemHealthMonitoring';
import { WorkflowAutomation } from '../components/WorkflowAutomation';
import { CustomFields } from '../components/CustomFields';
import { AdvancedSearch } from '../components/AdvancedSearch';
import { PredictiveAnalytics } from '../components/PredictiveAnalytics';
import { IntegrationHub } from '../components/IntegrationHub';

// Higher-order component for role-based access control
interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'admin' | 'manager' | 'user';
  requiredPermissions?: string[];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  requiredRole = 'user',
  requiredPermissions = []
}) => {
  const { user, userProfile } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Check role-based access
  const userRole = userProfile?.role || 'user';
  const roleHierarchy = { admin: 3, manager: 2, user: 1 };
  
  if (roleHierarchy[userRole] < roleHierarchy[requiredRole]) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Check permission-based access
  if (requiredPermissions.length > 0) {
    const userPermissions = userProfile?.permissions || [];
    const hasPermission = requiredPermissions.every(permission => 
      userPermissions.includes(permission)
    );
    
    if (!hasPermission) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return <>{children}</>;
};

// Enterprise feature routes
export const EnterpriseRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Admin Dashboard - Admin only */}
      <Route 
        path="/admin" 
        element={
          <ProtectedRoute requiredRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        } 
      />
      
      {/* Admin Dashboard with specific tabs */}
      <Route 
        path="/admin/:tab" 
        element={
          <ProtectedRoute requiredRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        } 
      />

      {/* MFA Setup - All authenticated users */}
      <Route 
        path="/security/mfa" 
        element={
          <ProtectedRoute>
            <MFASetup />
          </ProtectedRoute>
        } 
      />

      {/* Organization Management - Admin and Manager */}
      <Route 
        path="/organization" 
        element={
          <ProtectedRoute requiredRole="manager">
            <OrganizationManager />
          </ProtectedRoute>
        } 
      />

      {/* Session Management - All authenticated users */}
      <Route 
        path="/security/sessions" 
        element={
          <ProtectedRoute>
            <SessionManager />
          </ProtectedRoute>
        } 
      />

      {/* Security & Compliance - Admin only */}
      <Route 
        path="/security/compliance" 
        element={
          <ProtectedRoute requiredRole="admin">
            <SecurityCompliance />
          </ProtectedRoute>
        } 
      />

      {/* Data Export - Manager and above */}
      <Route 
        path="/data/export" 
        element={
          <ProtectedRoute requiredRole="manager">
            <DataExport />
          </ProtectedRoute>
        } 
      />

      {/* Bulk Operations - Admin only */}
      <Route 
        path="/admin/bulk" 
        element={
          <ProtectedRoute requiredRole="admin">
            <BulkOperations />
          </ProtectedRoute>
        } 
      />

      {/* System Health Monitoring - Admin only */}
      <Route 
        path="/admin/health" 
        element={
          <ProtectedRoute requiredRole="admin">
            <SystemHealthMonitoring />
          </ProtectedRoute>
        } 
      />

      {/* Workflow Automation - Manager and above */}
      <Route 
        path="/workflows" 
        element={
          <ProtectedRoute requiredRole="manager">
            <WorkflowAutomation />
          </ProtectedRoute>
        } 
      />

      {/* Custom Fields - Admin only */}
      <Route 
        path="/admin/fields" 
        element={
          <ProtectedRoute requiredRole="admin">
            <CustomFields />
          </ProtectedRoute>
        } 
      />

      {/* Advanced Search - All authenticated users */}
      <Route 
        path="/search" 
        element={
          <ProtectedRoute>
            <AdvancedSearch />
          </ProtectedRoute>
        } 
      />

      {/* Predictive Analytics - Manager and above */}
      <Route 
        path="/analytics/predictions" 
        element={
          <ProtectedRoute requiredRole="manager">
            <PredictiveAnalytics />
          </ProtectedRoute>
        } 
      />

      {/* Integration Hub - Admin only */}
      <Route 
        path="/admin/integrations" 
        element={
          <ProtectedRoute requiredRole="admin">
            <IntegrationHub />
          </ProtectedRoute>
        } 
      />

      {/* Redirect /enterprise to admin dashboard */}
      <Route 
        path="/enterprise" 
        element={
          <ProtectedRoute requiredRole="admin">
            <Navigate to="/admin" replace />
          </ProtectedRoute>
        } 
      />

      {/* Catch-all redirect */}
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
};

// Navigation helper for enterprise features
export const enterpriseNavigation = {
  admin: {
    label: 'Admin Dashboard',
    path: '/admin',
    requiredRole: 'admin' as const,
    children: [
      { label: 'Overview', path: '/admin/overview' },
      { label: 'Users', path: '/admin/users' },
      { label: 'Analytics', path: '/admin/analytics' },
      { label: 'Security', path: '/admin/security' },
      { label: 'System Health', path: '/admin/health' },
      { label: 'Workflows', path: '/admin/workflows' },
      { label: 'Custom Fields', path: '/admin/fields' },
      { label: 'Integrations', path: '/admin/integrations' },
      { label: 'Configuration', path: '/admin/configuration' }
    ]
  },
  organization: {
    label: 'Organization',
    path: '/organization',
    requiredRole: 'manager' as const
  },
  security: {
    label: 'Security',
    path: '/security',
    requiredRole: 'user' as const,
    children: [
      { label: 'MFA Setup', path: '/security/mfa' },
      { label: 'Sessions', path: '/security/sessions' },
      { label: 'Compliance', path: '/security/compliance', requiredRole: 'admin' }
    ]
  },
  data: {
    label: 'Data Management',
    path: '/data',
    requiredRole: 'manager' as const,
    children: [
      { label: 'Export', path: '/data/export' },
      { label: 'Bulk Operations', path: '/admin/bulk', requiredRole: 'admin' }
    ]
  },
  workflows: {
    label: 'Workflows',
    path: '/workflows',
    requiredRole: 'manager' as const
  },
  search: {
    label: 'Advanced Search',
    path: '/search',
    requiredRole: 'user' as const
  },
  analytics: {
    label: 'Analytics',
    path: '/analytics',
    requiredRole: 'manager' as const,
    children: [
      { label: 'Predictions', path: '/analytics/predictions' }
    ]
  }
};

// Helper function to check if user has access to a route
export const hasRouteAccess = (
  userRole: string,
  userPermissions: string[],
  requiredRole: string = 'user',
  requiredPermissions: string[] = []
): boolean => {
  const roleHierarchy = { admin: 3, manager: 2, user: 1 };
  
  // Check role access
  if (roleHierarchy[userRole as keyof typeof roleHierarchy] < roleHierarchy[requiredRole as keyof typeof roleHierarchy]) {
    return false;
  }

  // Check permission access
  if (requiredPermissions.length > 0) {
    return requiredPermissions.every(permission => userPermissions.includes(permission));
  }

  return true;
};

// Helper function to filter navigation based on user permissions
export const getFilteredNavigation = (userRole: string, userPermissions: string[]) => {
  const filteredNav: any = {};

  Object.entries(enterpriseNavigation).forEach(([key, nav]) => {
    if (hasRouteAccess(userRole, userPermissions, nav.requiredRole)) {
      const filteredChildren = nav.children?.filter(child => 
        hasRouteAccess(userRole, userPermissions, child.requiredRole || nav.requiredRole)
      );

      filteredNav[key] = {
        ...nav,
        children: filteredChildren
      };
    }
  });

  return filteredNav;
};

export default EnterpriseRoutes;