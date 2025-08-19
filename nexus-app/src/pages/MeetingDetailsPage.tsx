import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  ArrowLeftIcon,
  PlayIcon,
  PauseIcon,
  CalendarIcon,
  ClockIcon,
  UserGroupIcon,
  DocumentTextIcon,
  CheckCircleIcon,
  PlusIcon,

  TrashIcon,
  LinkIcon,
  ClipboardIcon
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';
import { db } from '../utils/supabase';
import type { Task } from '../types';

const MeetingDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isPlaying, setIsPlaying] = useState(false);
  const [showAddTask, setShowAddTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [expiryHours, setExpiryHours] = useState<number>(168);
  const [copied, setCopied] = useState(false);

  const { data: meeting, isLoading } = useQuery({
    queryKey: ['meeting', id],
    queryFn: () => db.getMeeting(id!),
    enabled: !!id,
  });

  const { data: tasks } = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => db.getTasks(id!),
    enabled: !!id,
  });

  const createTaskMutation = useMutation({
    mutationFn: (taskData: Omit<Task, 'id' | 'created_at' | 'updated_at'>) => 
      db.createTask(taskData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] });
      setShowAddTask(false);
      setNewTaskTitle('');
      setNewTaskAssignee('');
      setNewTaskDueDate('');
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({ taskId, updates }: { taskId: string; updates: Partial<Task> }) => 
      db.updateTask(taskId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: (taskId: string) => db.deleteTask(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] });
    },
  });

  // Sharing mutations
  const generateLinkMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing meeting id');
      const { error } = await db.generatePublicLink(id, expiryHours);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meeting', id] });
    }
  });

  const revokeAccessMutation = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing meeting id');
      const { error } = await db.revokePublicAccess(id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['meeting', id] });
    }
  });

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim() || !id) return;

    createTaskMutation.mutate({
      meeting_id: id,
      title: newTaskTitle,
      description: '',
      assignee: newTaskAssignee || undefined,
      due_date: newTaskDueDate || undefined,
      status: 'pending',
      priority: 'medium',
    });
  };

  const toggleTaskStatus = (task: Task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    updateTaskMutation.mutate({
      taskId: task.id,
      updates: { status: newStatus },
    });
  };

  const deleteTask = (taskId: string) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      deleteTaskMutation.mutate(taskId);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      console.error('Failed to copy link', e);
    }
  };



  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-8"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="h-64 bg-gray-200 rounded-lg"></div>
              <div className="h-96 bg-gray-200 rounded-lg"></div>
            </div>
            <div className="h-96 bg-gray-200 rounded-lg"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!meeting?.data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900">Meeting not found</h2>
          <p className="mt-2 text-gray-600">The meeting you're looking for doesn't exist.</p>
          <button
            onClick={() => navigate('/meetings')}
            className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700"
          >
            Back to Meetings
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <button
          onClick={() => navigate('/meetings')}
          className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          Back to Meetings
        </button>
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{meeting.data.title}</h1>
            <div className="mt-2 flex items-center space-x-6 text-sm text-gray-500">
              <div className="flex items-center">
                <CalendarIcon className="h-4 w-4 mr-1" />
                <span>{format(new Date(meeting.data.date), 'MMMM dd, yyyy')}</span>
              </div>
              <div className="flex items-center">
                <ClockIcon className="h-4 w-4 mr-1" />
                <span>{meeting.data.start_time} - {meeting.data.end_time}</span>
              </div>
              {meeting.data.participants && meeting.data.participants.length > 0 && (
                <div className="flex items-center">
                  <UserGroupIcon className="h-4 w-4 mr-1" />
                  <span>{meeting.data.participants.length} participants</span>
                </div>
              )}
            </div>
          </div>
          
          <div className="flex items-center space-x-3">
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
              meeting.data.status === 'completed' ? 'bg-green-100 text-green-800' :
              meeting.data.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
              meeting.data.status === 'scheduled' ? 'bg-yellow-100 text-yellow-800' :
              'bg-gray-100 text-gray-800'
            }`}>
              {meeting.data.status.replace('_', ' ')}
            </span>
          </div>
        </div>
        
        {meeting.data.description && (
          <p className="mt-4 text-gray-600">{meeting.data.description}</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {meeting.data.recording_url && (
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-medium text-gray-900">Recording</h3>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setIsPlaying(!isPlaying)}
                      className="inline-flex items-center p-2 border border-transparent rounded-full text-primary-600 hover:bg-primary-50"
                    >
                      {isPlaying ? (
                        <PauseIcon className="h-5 w-5" />
                      ) : (
                        <PlayIcon className="h-5 w-5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className={`inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md ${
                      isPlaying 
                        ? 'text-white bg-red-600 hover:bg-red-700' 
                        : 'text-white bg-primary-600 hover:bg-primary-700'
                    }`}
                  >
                    {isPlaying ? (
                      <><PauseIcon className="h-4 w-4 mr-2" />Pause</>
                    ) : (
                      <><PlayIcon className="h-4 w-4 mr-2" />Play</>
                    )}
                  </button>
                  <div className="text-sm text-gray-600">
                    {formatTime(0)} / {formatTime(3600)}
                  </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: '0%' }}
                  />
                </div>
                <p className="mt-4 text-sm text-gray-500">
                  Click play to start the recording
                </p>
              </div>
            </div>
          )}

          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Transcript</h3>
                <DocumentTextIcon className="h-5 w-5 text-gray-400" />
              </div>
            </div>
            <div className="p-6">
              {meeting.data.transcript_segments && meeting.data.transcript_segments.length > 0 ? (
                <div className="space-y-4 max-h-96 overflow-y-auto">
                  {meeting.data.transcript_segments.map((segment: any, index: number) => (
                    <div key={index} className="flex space-x-4">
                      <div className="flex-shrink-0">
                        <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800">
                          {segment.timestamp}
                        </span>
                      </div>
                      <div className="flex-1">
                        <div className="text-sm font-medium text-gray-900 mb-1">
                          {segment.speaker}
                        </div>
                        <div className="text-sm text-gray-700">
                          {segment.text}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : meeting.data.ai_processed === false ? (
                <div className="text-center py-8">
                  <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">
                    Processing transcript...
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    The AI is analyzing your recording and generating a transcript. Please check back in a few minutes.
                  </p>
                </div>
              ) : (
                <div className="text-center py-8">
                  <DocumentTextIcon className="mx-auto h-12 w-12 text-gray-400" />
                  <h3 className="mt-2 text-sm font-medium text-gray-900">
                    No transcript available
                  </h3>
                  <p className="mt-1 text-sm text-gray-500">
                    Upload a recording to generate an AI-powered transcript with speaker identification.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {meeting.data.participants && meeting.data.participants.length > 0 && (
            <div className="bg-white shadow rounded-lg">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-medium text-gray-900">Participants</h3>
              </div>
              <div className="p-6">
                <div className="space-y-3">
                  {meeting.data.participants.map((participant: string, index: number) => (
                    <div key={index} className="flex items-center space-x-3">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium text-gray-700">
                            {participant.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {participant}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Share & Access */}
          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900 flex items-center">
                <LinkIcon className="h-5 w-5 mr-2 text-gray-400" /> Share & Access
              </h3>
              {meeting.data.is_public ? (
                <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">On</span>
              ) : (
                <span className="inline-flex items-center px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-700">Off</span>
              )}
            </div>
            <div className="p-6 space-y-4">
              {meeting.data.is_public ? (
                <>
                  <div className="text-sm text-gray-600">
                    Anyone with the link can view this meeting's transcript and details.
                  </div>
                  {meeting.data.expires_at && (
                    <div className="text-xs text-gray-500">
                      Expires on {format(new Date(meeting.data.expires_at), 'PPpp')}
                    </div>
                  )}
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm bg-gray-50"
                      value={`${window.location.origin}/public/meeting/${meeting.data.public_link_token}`}
                    />
                    <button
                      onClick={() => copyLink(`${window.location.origin}/public/meeting/${meeting.data.public_link_token}`)}
                      className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-700 bg-white hover:bg-gray-50"
                    >
                      <ClipboardIcon className="h-4 w-4 mr-1" /> {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-xs text-gray-500">Revoke access to disable the public link immediately.</div>
                    <button
                      disabled={revokeAccessMutation.isPending}
                      onClick={() => revokeAccessMutation.mutate()}
                      className="px-3 py-2 border border-red-300 rounded-md text-sm font-medium text-red-700 bg-white hover:bg-red-50 disabled:opacity-50"
                    >
                      Revoke Access
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm text-gray-600">
                    Generate a shareable link so others can view this meeting without signing in.
                  </div>
                  <div className="flex items-center space-x-3">
                    <label className="text-sm text-gray-700">Link expires in</label>
                    <select
                      className="px-3 py-2 border border-gray-300 rounded-md text-sm"
                      value={expiryHours}
                      onChange={(e) => setExpiryHours(parseInt(e.target.value))}
                    >
                      <option value={24}>24 hours</option>
                      <option value={72}>3 days</option>
                      <option value={168}>7 days</option>
                      <option value={0}>Never</option>
                    </select>
                    <button
                      disabled={generateLinkMutation.isPending}
                      onClick={() => generateLinkMutation.mutate()}
                      className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                    >
                      Generate Link
                    </button>
                  </div>
                  <p className="text-xs text-gray-500">You can revoke access at any time.</p>
                </>
              )}
            </div>
          </div>

          <div className="bg-white shadow rounded-lg">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium text-gray-900">Action Items</h3>
                <button
                  onClick={() => setShowAddTask(true)}
                  className="inline-flex items-center p-1 border border-transparent rounded-full text-primary-600 hover:bg-primary-50"
                >
                  <PlusIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="p-6">
              {showAddTask && (
                <form onSubmit={handleAddTask} className="mb-4 p-4 bg-gray-50 rounded-lg">
                  <div className="space-y-3">
                    <input
                      type="text"
                      placeholder="Task title"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      required
                    />
                    <input
                      type="email"
                      placeholder="Assignee (optional)"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500"
                      value={newTaskAssignee}
                      onChange={(e) => setNewTaskAssignee(e.target.value)}
                    />
                    <input
                      type="date"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-primary-500 focus:border-primary-500"
                      value={newTaskDueDate}
                      onChange={(e) => setNewTaskDueDate(e.target.value)}
                    />
                    <div className="flex space-x-2">
                      <button
                        type="submit"
                        disabled={createTaskMutation.isPending}
                        className="flex-1 px-3 py-2 bg-primary-600 text-white text-sm font-medium rounded-md hover:bg-primary-700 disabled:opacity-50"
                      >
                        Add Task
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddTask(false)}
                        className="px-3 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-md hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </form>
              )}
              
              {tasks?.data && tasks.data.length > 0 ? (
                <div className="space-y-3">
                  {tasks.data.map((task: Task) => (
                    <div key={task.id} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                      <button
                        onClick={() => toggleTaskStatus(task)}
                        className={`flex-shrink-0 mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center ${
                          task.status === 'completed'
                            ? 'bg-green-500 border-green-500 text-white'
                            : 'border-gray-300 hover:border-primary-500'
                        }`}
                      >
                        {task.status === 'completed' && (
                          <CheckCircleIcon className="h-3 w-3" />
                        )}
                      </button>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className={`text-sm font-medium ${
                            task.status === 'completed' 
                              ? 'text-gray-500 line-through' 
                              : 'text-gray-900'
                          }`}>
                            {task.title}
                          </p>
                          {task.ai_generated && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800">
                              AI Generated
                            </span>
                          )}
                        </div>
                        {task.assignee && (
                          <p className="text-xs text-gray-500 mt-1">
                            Assigned to: {task.assignee}
                          </p>
                        )}
                        {task.due_date && (
                          <p className="text-xs text-gray-500 mt-1">
                            Due: {format(new Date(task.due_date), 'MMM dd, yyyy')}
                          </p>
                        )}
                        {task.source_transcript && (
                          <p className="text-xs text-gray-400 mt-1">
                            Generated from transcript
                          </p>
                        )}
                      </div>
                      
                      <button
                        onClick={() => deleteTask(task.id)}
                        className="flex-shrink-0 text-gray-400 hover:text-red-500"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6">
                  <CheckCircleIcon className="mx-auto h-8 w-8 text-gray-400" />
                  <p className="mt-2 text-sm text-gray-500">
                    No action items yet. Add tasks to track follow-ups.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MeetingDetailsPage;