import React from 'react';
import {
  ClockIcon,
  CheckIcon,
  CheckCircleIcon
} from '@heroicons/react/24/outline';

export type DeliveryStatusType = 'sending' | 'sent' | 'delivered' | 'read';

interface DeliveryStatusProps {
  status: DeliveryStatusType;
  timestamp?: number;
  readCount?: number;
  className?: string;
}

export default function DeliveryStatus({
  status,
  timestamp,
  readCount = 0,
  className = ''
}: DeliveryStatusProps) {
  const formatTime = (ts: number) => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'sending':
        return <ClockIcon className="h-3 w-3 text-gray-400 animate-pulse" />;
      case 'sent':
        return <CheckIcon className="h-3 w-3 text-gray-400" />;
      case 'delivered':
        return <CheckIcon className="h-3 w-3 text-gray-500" />;
      case 'read':
        return <CheckCircleIcon className="h-3 w-3 text-blue-500" />;
      default:
        return null;
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'sending':
        return 'Sending...';
      case 'sent':
        return timestamp ? `Sent ${formatTime(timestamp)}` : 'Sent';
      case 'delivered':
        return timestamp ? `Delivered ${formatTime(timestamp)}` : 'Delivered';
      case 'read':
        if (readCount > 1) {
          return `Read by ${readCount} people`;
        }
        return timestamp ? `Read ${formatTime(timestamp)}` : 'Read';
      default:
        return '';
    }
  };

  return (
    <div className={`flex items-center space-x-1 ${className}`} title={getStatusText()}>
      {getStatusIcon()}
      {status === 'read' && readCount > 1 && (
        <span className="text-xs text-blue-500 font-medium">{readCount}</span>
      )}
    </div>
  );
}