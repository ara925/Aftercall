import React, { useState } from 'react';
import { 
  Building2, 
  ChevronDown, 
  Check, 
  Plus,
  Settings,
  Users,
  Crown
} from 'lucide-react';
import { useTenant } from '../contexts/TenantContext';
import type { Organization } from '../types';

interface OrganizationSwitcherProps {
  className?: string;
  showCreateOption?: boolean;
  onCreateOrganization?: () => void;
}

const OrganizationSwitcher: React.FC<OrganizationSwitcherProps> = ({
  className = '',
  showCreateOption = false,
  onCreateOrganization
}) => {
  const { 
    currentOrganization, 
    userOrganizations, 
    switchOrganization, 
    isLoading 
  } = useTenant();
  const [isOpen, setIsOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  const handleSwitchOrganization = async (organizationId: string) => {
    if (organizationId === currentOrganization?.id) {
      setIsOpen(false);
      return;
    }

    try {
      setSwitching(organizationId);
      await switchOrganization(organizationId);
      setIsOpen(false);
    } catch (error) {
      console.error('Failed to switch organization:', error);
    } finally {
      setSwitching(null);
    }
  };

  const getSubscriptionBadge = (plan: string) => {
    switch (plan) {
      case 'enterprise':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
            <Crown className="h-3 w-3 mr-1" />
            Enterprise
          </span>
        );
      case 'pro':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
            Pro
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
            Free
          </span>
        );
    }
  };

  if (isLoading || !currentOrganization) {
    return (
      <div className={`animate-pulse ${className}`}>
        <div className="flex items-center space-x-3 p-3 bg-gray-100 rounded-lg">
          <div className="h-8 w-8 bg-gray-300 rounded"></div>
          <div className="flex-1">
            <div className="h-4 bg-gray-300 rounded w-24 mb-1"></div>
            <div className="h-3 bg-gray-300 rounded w-16"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-3 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
      >
        <div className="flex items-center space-x-3 min-w-0">
          <div className="flex-shrink-0">
            {currentOrganization.logo_url ? (
              <img
                src={currentOrganization.logo_url}
                alt={currentOrganization.name}
                className="h-8 w-8 rounded object-cover"
              />
            ) : (
              <div className="h-8 w-8 bg-blue-600 rounded flex items-center justify-center">
                <Building2 className="h-4 w-4 text-white" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-sm font-medium text-gray-900 truncate">
              {currentOrganization.name}
            </p>
            <div className="flex items-center space-x-2">
              {getSubscriptionBadge(currentOrganization.subscription_plan)}
              {userOrganizations.length > 1 && (
                <span className="text-xs text-gray-500">
                  {userOrganizations.length} organizations
                </span>
              )}
            </div>
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div 
            className="fixed inset-0 z-10" 
            onClick={() => setIsOpen(false)}
          />
          
          {/* Dropdown */}
          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-20 max-h-96 overflow-y-auto">
            <div className="p-2">
              <div className="text-xs font-medium text-gray-500 uppercase tracking-wide px-3 py-2">
                Switch Organization
              </div>
              
              {userOrganizations.map((org) => {
                const isCurrent = org.id === currentOrganization?.id;
                const isSwitching = switching === org.id;
                
                return (
                  <button
                    key={org.id}
                    onClick={() => handleSwitchOrganization(org.id)}
                    disabled={isSwitching}
                    className={`w-full flex items-center justify-between p-3 rounded-lg text-left transition-colors ${
                      isCurrent 
                        ? 'bg-blue-50 border border-blue-200' 
                        : 'hover:bg-gray-50'
                    } ${isSwitching ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <div className="flex-shrink-0">
                        {org.logo_url ? (
                          <img
                            src={org.logo_url}
                            alt={org.name}
                            className="h-8 w-8 rounded object-cover"
                          />
                        ) : (
                          <div className="h-8 w-8 bg-gray-600 rounded flex items-center justify-center">
                            <Building2 className="h-4 w-4 text-white" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {org.name}
                        </p>
                        <div className="flex items-center space-x-2">
                          {getSubscriptionBadge(org.subscription_plan)}
                          {org.domain && (
                            <span className="text-xs text-gray-500 truncate">
                              {org.domain}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      {isSwitching && (
                        <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full" />
                      )}
                      {isCurrent && (
                        <Check className="h-4 w-4 text-blue-600" />
                      )}
                    </div>
                  </button>
                );
              })}
              
              {showCreateOption && onCreateOrganization && (
                <>
                  <div className="border-t border-gray-200 my-2" />
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      onCreateOrganization();
                    }}
                    className="w-full flex items-center space-x-3 p-3 rounded-lg text-left hover:bg-gray-50 transition-colors"
                  >
                    <div className="h-8 w-8 bg-green-600 rounded flex items-center justify-center">
                      <Plus className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        Create Organization
                      </p>
                      <p className="text-xs text-gray-500">
                        Start a new workspace
                      </p>
                    </div>
                  </button>
                </>
              )}
              
              <div className="border-t border-gray-200 my-2" />
              
              {/* Organization Management Links */}
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setIsOpen(false);
                    // Navigate to organization settings
                  }}
                  className="w-full flex items-center space-x-3 p-2 rounded text-left hover:bg-gray-50 transition-colors"
                >
                  <Settings className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-700">Organization Settings</span>
                </button>
                
                <button
                  onClick={() => {
                    setIsOpen(false);
                    // Navigate to user management
                  }}
                  className="w-full flex items-center space-x-3 p-2 rounded text-left hover:bg-gray-50 transition-colors"
                >
                  <Users className="h-4 w-4 text-gray-400" />
                  <span className="text-sm text-gray-700">Manage Users</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default OrganizationSwitcher;