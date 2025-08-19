import React from 'react';
import {
  CheckCircleIcon,
  ClockIcon,
  NoSymbolIcon,
  MoonIcon
} from '@heroicons/react/24/solid';
import type { UserStatus } from './StatusSelector';

interface UserPresenceIndicatorProps {
  status: UserStatus;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

const statusConfig = {
  available: {
    icon: CheckCircleIcon,
    color: 'text-green-500',
    bgColor: 'bg-green-500',
    label: 'Available'
  },
  busy: {
    icon: ClockIcon,
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-500',
    label: 'Busy'
  },
  dnd: {
    icon: NoSymbolIcon,
    color: 'text-red-500',
    bgColor: 'bg-red-500',
    label: 'Do not disturb'
  },
  away: {
    icon: MoonIcon,
    color: 'text-gray-500',
    bgColor: 'bg-gray-500',
    label: 'Away'
  },
  offline: {
    icon: () => null,
    color: 'text-gray-400',
    bgColor: 'bg-gray-400',
    label: 'Offline'
  }
};

const sizeConfig = {
  sm: {
    icon: 'h-3 w-3',
    dot: 'h-2 w-2',
    text: 'text-xs'
  },
  md: {
    icon: 'h-4 w-4',
    dot: 'h-3 w-3',
    text: 'text-sm'
  },
  lg: {
    icon: 'h-5 w-5',
    dot: 'h-4 w-4',
    text: 'text-base'
  }
};

const UserPresenceIndicator: React.FC<UserPresenceIndicatorProps> = ({
  status,
  size = 'md',
  showLabel = false,
  className = ''
}) => {
  const config = statusConfig[status];
  const sizeClasses = sizeConfig[size];
  const Icon = config.icon;

  if (showLabel) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        {status === 'offline' ? (
          <div className={`rounded-full ${config.bgColor} ${sizeClasses.dot}`} />
        ) : (
          <Icon className={`${sizeClasses.icon} ${config.color}`} />
        )}
        <span className={`${sizeClasses.text} text-gray-700`}>
          {config.label}
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex ${className}`}>
      {status === 'offline' ? (
        <div className={`rounded-full ${config.bgColor} ${sizeClasses.dot}`} />
      ) : (
        <Icon className={`${sizeClasses.icon} ${config.color}`} />
      )}
    </div>
  );
};

export default UserPresenceIndicator;