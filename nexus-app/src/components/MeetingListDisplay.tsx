import React from 'react';
import { format } from 'date-fns';
import { 
  CalendarIcon, 
  ClockIcon, 
  UserGroupIcon,
  PlayIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  EllipsisVerticalIcon
} from '@heroicons/react/24/outline';
import { Link } from 'react-router-dom';
import type { Meeting } from '../types/meeting';

interface MeetingListDisplayProps {
  meetings: Meeting[];
  loading?: boolean;
  searchTerm?: string;
  statusFilter?: string;
}

const MeetingListDisplay: React.FC<MeetingListDisplayProps> = ({
  meetings,
  loading = false,
  searchTerm = '',
  statusFilter = 'all'
}) => {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
      case 'in_progress':
        return <PlayIcon className="h-5 w-5 text-blue-500" />;
      case 'scheduled':
        return <ClockIcon className="h-5 w-5 text-yellow-500" />;
      case 'cancelled':
        return <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />;
      default:
        return <ClockIcon className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const baseClasses = 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium';
    
    switch (status) {
      case 'completed':
        return `${baseClasses} bg-green-100 text-green-800`;
      case 'in_progress':
        return `${baseClasses} bg-blue-100 text-blue-800`;
      case 'scheduled':
        return `${baseClasses} bg-yellow-100 text-yellow-800`;
      case 'cancelled':
        return `${baseClasses} bg-red-100 text-red-800`;
      default:
        return `${baseClasses} bg-gray-100 text-gray-800`;
    }
  };

  const filteredMeetings = meetings.filter(meeting => {
    const matchesSearch = meeting.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         meeting.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || meeting.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="bg-white rounded-lg shadow p-6 animate-pulse">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-gray-200 rounded w-1/2 mb-4"></div>
                <div className="flex space-x-4">
                  <div className="h-3 bg-gray-200 rounded w-20"></div>
                  <div className="h-3 bg-gray-200 rounded w-16"></div>
                  <div className="h-3 bg-gray-200 rounded w-24"></div>
                </div>
              </div>
              <div className="h-6 w-20 bg-gray-200 rounded-full"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (filteredMeetings.length === 0) {
    return (
      <div className="text-center py-12">
        <CalendarIcon className="mx-auto h-12 w-12 text-gray-400" />
        <h3 className="mt-2 text-sm font-medium text-gray-900">
          {searchTerm || statusFilter !== 'all' ? 'No meetings found' : 'No meetings scheduled'}
        </h3>
        <p className="mt-1 text-sm text-gray-500">
          {searchTerm || statusFilter !== 'all' 
            ? 'Try adjusting your search or filter criteria.'
            : 'Get started by scheduling your first meeting.'
          }
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {filteredMeetings.map((meeting) => (
        <div key={meeting.id} className="bg-white rounded-lg shadow hover:shadow-md transition-shadow duration-200">
          <div className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-3">
                  {getStatusIcon(meeting.status)}
                  <div className="flex-1">
                    <Link 
                      to={`/meetings/${meeting.id}`}
                      className="text-lg font-medium text-gray-900 hover:text-primary-600 transition-colors"
                    >
                      {meeting.title}
                    </Link>
                    {meeting.description && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                        {meeting.description}
                      </p>
                    )}
                  </div>
                </div>
                
                <div className="mt-4 flex items-center space-x-6 text-sm text-gray-500">
                  <div className="flex items-center space-x-1">
                    <CalendarIcon className="h-4 w-4" />
                    <span>{format(new Date(meeting.date), 'MMM dd, yyyy')}</span>
                  </div>
                  
                  <div className="flex items-center space-x-1">
                    <ClockIcon className="h-4 w-4" />
                    <span>{meeting.start_time} - {meeting.end_time}</span>
                  </div>
                  
                  {meeting.participants && meeting.participants.length > 0 && (
                    <div className="flex items-center space-x-1">
                      <UserGroupIcon className="h-4 w-4" />
                      <span>{meeting.participants.length} participant{meeting.participants.length !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                  
                  {meeting.recording_url && (
                    <div className="flex items-center space-x-1">
                      <PlayIcon className="h-4 w-4" />
                      <span>Recording available</span>
                    </div>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <span className={getStatusBadge(meeting.status)}>
                  {meeting.status.replace('_', ' ')}
                </span>
                
                <button className="text-gray-400 hover:text-gray-600">
                  <EllipsisVerticalIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
            
            {/* Quick Actions */}
            <div className="mt-4 flex items-center justify-between border-t border-gray-200 pt-4">
              <div className="flex space-x-2">
                {meeting.status === 'scheduled' && (
                  <button className="inline-flex items-center px-3 py-1.5 border border-gray-300 shadow-sm text-xs font-medium rounded text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500">
                    Start Meeting
                  </button>
                )}
                
                {meeting.recording_url && (
                  <Link
                    to={`/meetings/${meeting.id}`}
                    className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-primary-700 bg-primary-100 hover:bg-primary-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  >
                    View Transcript
                  </Link>
                )}
                

              </div>
              
              <div className="text-xs text-gray-500">
                Updated {format(new Date(meeting.updated_at), 'MMM dd, h:mm a')}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default MeetingListDisplay;