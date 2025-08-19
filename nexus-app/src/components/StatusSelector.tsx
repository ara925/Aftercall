import React, { useState } from 'react';
import {
  CheckCircleIcon,
  ClockIcon,
  NoSymbolIcon,
  MoonIcon,
  ChevronDownIcon,
  XMarkIcon
} from '@heroicons/react/24/outline';

export type UserStatus = 'available' | 'busy' | 'dnd' | 'away' | 'offline';

interface StatusOption {
  value: UserStatus;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  description: string;
}

interface StatusSelectorProps {
  currentStatus: UserStatus;
  customMessage?: string;
  onStatusChange: (status: UserStatus, message?: string) => void;
  className?: string;
}

const statusOptions: StatusOption[] = [
  {
    value: 'available',
    label: 'Available',
    icon: CheckCircleIcon,
    color: 'text-green-500',
    description: 'Ready to chat and collaborate'
  },
  {
    value: 'busy',
    label: 'Busy',
    icon: ClockIcon,
    color: 'text-yellow-500',
    description: 'Working on something important'
  },
  {
    value: 'dnd',
    label: 'Do not disturb',
    icon: NoSymbolIcon,
    color: 'text-red-500',
    description: 'Only urgent messages please'
  },
  {
    value: 'away',
    label: 'Away',
    icon: MoonIcon,
    color: 'text-gray-500',
    description: 'Stepped away from the computer'
  }
];

const StatusSelector: React.FC<StatusSelectorProps> = ({
  currentStatus,
  customMessage = '',
  onStatusChange,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showCustomMessage, setShowCustomMessage] = useState(false);
  const [tempMessage, setTempMessage] = useState(customMessage);

  const currentOption = statusOptions.find(option => option.value === currentStatus);
  const CurrentIcon = currentOption?.icon || CheckCircleIcon;

  const handleStatusSelect = (status: UserStatus) => {
    onStatusChange(status, tempMessage);
    setIsOpen(false);
    if (status !== 'available') {
      setShowCustomMessage(true);
    } else {
      setShowCustomMessage(false);
      setTempMessage('');
    }
  };

  const handleMessageSave = () => {
    onStatusChange(currentStatus, tempMessage);
    setShowCustomMessage(false);
  };

  const handleMessageCancel = () => {
    setTempMessage(customMessage);
    setShowCustomMessage(false);
  };

  return (
    <div className={`relative ${className}`}>
      {/* Status Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
      >
        <CurrentIcon className={`h-4 w-4 ${currentOption?.color || 'text-gray-500'}`} />
        <span className="text-sm font-medium text-gray-700">
          {currentOption?.label || 'Available'}
        </span>
        <ChevronDownIcon className="h-4 w-4 text-gray-400" />
      </button>

      {/* Custom Status Message */}
      {customMessage && (
        <div className="mt-1 text-xs text-gray-500 px-3">
          {customMessage}
        </div>
      )}

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
          <div className="p-2">
            <div className="text-xs font-medium text-gray-500 mb-2 px-2">Set your status</div>
            {statusOptions.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.value}
                  onClick={() => handleStatusSelect(option.value)}
                  className={`w-full flex items-center space-x-3 px-2 py-2 rounded-md hover:bg-gray-50 transition-colors ${
                    currentStatus === option.value ? 'bg-blue-50' : ''
                  }`}
                >
                  <Icon className={`h-4 w-4 ${option.color}`} />
                  <div className="flex-1 text-left">
                    <div className="text-sm font-medium text-gray-900">{option.label}</div>
                    <div className="text-xs text-gray-500">{option.description}</div>
                  </div>
                  {currentStatus === option.value && (
                    <CheckCircleIcon className="h-4 w-4 text-blue-500" />
                  )}
                </button>
              );
            })}
          </div>
          
          {/* Custom Message Section */}
          <div className="border-t border-gray-200 p-2">
            <button
              onClick={() => setShowCustomMessage(true)}
              className="w-full text-left px-2 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-md"
            >
              {customMessage ? 'Edit status message' : 'Add a status message'}
            </button>
          </div>
        </div>
      )}

      {/* Custom Message Modal */}
      {showCustomMessage && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96 max-w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">Set status message</h3>
              <button
                onClick={handleMessageCancel}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-4">
              <div className="flex items-center space-x-2 mb-2">
                <CurrentIcon className={`h-4 w-4 ${currentOption?.color || 'text-gray-500'}`} />
                <span className="text-sm font-medium text-gray-700">
                  {currentOption?.label || 'Available'}
                </span>
              </div>
              
              <input
                type="text"
                value={tempMessage}
                onChange={(e) => setTempMessage(e.target.value)}
                placeholder="What's your status?"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                maxLength={100}
                autoFocus
              />
              
              <div className="text-xs text-gray-500 mt-1">
                {tempMessage.length}/100 characters
              </div>
            </div>
            
            <div className="flex items-center justify-end space-x-3">
              <button
                onClick={handleMessageCancel}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-md"
              >
                Cancel
              </button>
              <button
                onClick={handleMessageSave}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40" 
          onClick={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

export default StatusSelector;