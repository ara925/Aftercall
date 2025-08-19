import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  CloudArrowUpIcon, 
  DocumentIcon, 
  XMarkIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  CpuChipIcon
} from '@heroicons/react/24/outline';
import { db } from '../utils/supabase';
import { transcribeAudio, generateTasksFromTranscript, identifySpeakers } from '../utils/aiService';
import type { UploadProgress, UploadRecordingForm } from '../types';

const UploadRecordingPage: React.FC = () => {
  const navigate = useNavigate();
  const [dragActive, setDragActive] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress[]>([]);
  const [formData, setFormData] = useState<UploadRecordingForm>({
    meetingTitle: '',
    meetingDate: new Date().toISOString().split('T')[0],
    participants: [],
    description: '',
  });
  const [participantEmail, setParticipantEmail] = useState('');
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState('');
  const [error, setError] = useState('');

  // Helpers to read preferences and job descriptions from localStorage
  const getAiPrefs = (): { autoTranscribe: boolean; autoAssignTasks: boolean } => {
    try {
      const raw = localStorage.getItem('ai_prefs');
      if (!raw) return { autoTranscribe: true, autoAssignTasks: true };
      const parsed = JSON.parse(raw);
      return {
        autoTranscribe: !!parsed.autoTranscribe,
        autoAssignTasks: !!parsed.autoAssignTasks,
      };
    } catch {
      return { autoTranscribe: true, autoAssignTasks: true };
    }
  };

  const getJobDescriptions = (): Record<string, string> => {
    try {
      const raw = localStorage.getItem('job_descriptions');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      // Expecting format: [{ email: string, role: string }, ...]
      if (Array.isArray(parsed)) {
        return parsed.reduce((acc: Record<string, string>, cur: any) => {
          if (cur && typeof cur.email === 'string' && typeof cur.role === 'string') {
            acc[cur.email] = cur.role;
          }
          return acc;
        }, {});
      }
      // Or an object map already
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, string>;
      }
      return {};
    } catch {
      return {};
    }
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFiles = Array.from(e.dataTransfer.files);
    const validFiles = droppedFiles.filter(file => 
      file.type.startsWith('audio/') || file.type.startsWith('video/') || 
      file.name.endsWith('.mp3') || file.name.endsWith('.mp4') || 
      file.name.endsWith('.wav') || file.name.endsWith('.m4a')
    );

    if (validFiles.length !== droppedFiles.length) {
      setError('Some files were rejected. Please upload only audio or video files.');
    } else {
      setError('');
    }

    setFiles(prev => [...prev, ...validFiles]);
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    setFiles(prev => [...prev, ...selectedFiles]);
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
    setUploadProgress(prev => prev.filter((_, i) => i !== index));
  };

  const addParticipant = () => {
    if (participantEmail && !formData.participants.includes(participantEmail)) {
      setFormData({
        ...formData,
        participants: [...formData.participants, participantEmail],
      });
      setParticipantEmail('');
    }
  };

  const removeParticipant = (email: string) => {
    setFormData({
      ...formData,
      participants: formData.participants.filter(p => p !== email),
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const uploadFileToStorage = async (file: File, fileIndex: number) => {
    try {
      setUploadProgress(prev => {
        const newProgress = [...prev];
        newProgress[fileIndex] = { progress: 0, status: 'uploading' };
        return newProgress;
      });

      // Upload to Supabase Storage
      const uploadResult = await db.uploadRecording(file, file.name);
      
      setUploadProgress(prev => {
        const newProgress = [...prev];
        newProgress[fileIndex] = { progress: 100, status: 'completed' };
        return newProgress;
      });

      return uploadResult;
    } catch (error) {
      setUploadProgress(prev => {
        const newProgress = [...prev];
        newProgress[fileIndex] = { progress: 0, status: 'error' };
        return newProgress;
      });
      throw error;
    }
  };

  const processWithAI = async (file: File, participants: string[], options: { jobDescriptions?: Record<string, string>; autoAssign?: boolean }) => {
    try {
      setProcessing(true);
      
      // Step 1: Transcribe audio
      setProcessingStep('Transcribing audio with AI...');
      const transcriptionResult = await transcribeAudio(file);
      
      // Step 2: Identify speakers
      setProcessingStep('Identifying speakers...');
      const segmentsWithSpeakers = await identifySpeakers(transcriptionResult.text, participants);
      
      // Step 3: Generate tasks
      setProcessingStep('Generating action items...');
      const tasks = await generateTasksFromTranscript(
        transcriptionResult.text,
        formData.meetingTitle,
        participants,
        { jobDescriptions: options.jobDescriptions, autoAssign: options.autoAssign }
      );
      
      return {
        transcript: transcriptionResult.text,
        segments: segmentsWithSpeakers,
        tasks
      };
    } catch (error) {
      console.error('AI processing error:', error);
      throw error;
    } finally {
      setProcessing(false);
      setProcessingStep('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (files.length === 0) {
      setError('Please select at least one file to upload.');
      return;
    }

    setUploading(true);
    setError('');

    try {
      // Initialize upload progress for all files
      const initialProgress = files.map(() => ({ progress: 0, status: 'uploading' as const }));
      setUploadProgress(initialProgress);

      const aiPrefs = getAiPrefs();
      const jobDescriptions = getJobDescriptions();

      // Upload the first file (for now, we'll process one file at a time)
      const primaryFile = files[0];
      const uploadResult = await uploadFileToStorage(primaryFile, 0);

      // Conditionally process with AI
      let aiResult: null | { transcript: string; segments: any[]; tasks: Array<{ title: string; description: string; assignee?: string; priority: 'low'|'medium'|'high'; due_date?: string }> } = null;
      if (aiPrefs.autoTranscribe) {
        try {
          aiResult = await processWithAI(primaryFile, formData.participants, { jobDescriptions, autoAssign: aiPrefs.autoAssignTasks });
        } catch (aiErr: any) {
          console.warn('AI processing unavailable, proceeding without AI:', aiErr?.message || aiErr);
          aiResult = null;
        }
      }

      // Create meeting record with AI results (if any)
      const meetingPayload: any = {
        title: formData.meetingTitle,
        description: formData.description,
        date: formData.meetingDate,
        time: '00:00', // Updated to match new schema
        participants: formData.participants,
        status: 'completed' as const,
        recording_url: uploadResult.url,
        recording_path: uploadResult.path,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (aiResult) {
        meetingPayload.transcript = aiResult.transcript;
        meetingPayload.transcript_segments = aiResult.segments;
        meetingPayload.ai_processed = true;
      } else {
        meetingPayload.ai_processed = false;
      }

      const { data: meetingData, error: meetingError } = await db.createMeeting(meetingPayload);
      
      if (meetingError) {
        throw new Error(meetingError.message);
      }

      const meetingId = meetingData?.[0]?.id;
      if (!meetingId) {
        throw new Error('Failed to create meeting record');
      }

      // Create AI-generated tasks (if any)
      if (aiResult && aiResult.tasks?.length) {
        for (const task of aiResult.tasks) {
          const taskPayload: any = {
            meeting_id: meetingId,
            title: task.title,
            description: task.description,
            priority: task.priority,
            due_date: task.due_date,
            status: 'pending' as const,
            ai_generated: true,
            source_transcript: aiResult.transcript,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };

          if (task.assignee) {
            taskPayload.assignee = task.assignee;
          }

          await db.createTask(taskPayload);
        }
      }

      // Navigate to the meeting details page
      navigate(`/meetings/${meetingId}`);
    } catch (err) {
      console.error('Upload and processing error:', err);
      setError(err instanceof Error ? err.message : 'Failed to upload and process recording');
      setUploadProgress(prev => prev.map(p => ({ ...p, status: 'error' })));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Upload Recording</h1>
        <p className="mt-2 text-gray-600">
          Upload your meeting recordings to generate transcripts and extract action items.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-md bg-red-50 p-4">
          <div className="flex">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-400" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">Upload Error</h3>
              <div className="mt-2 text-sm text-red-700">{error}</div>
            </div>
          </div>
        </div>
      )}

      {processing && (
        <div className="mb-6 rounded-md bg-blue-50 p-4">
          <div className="flex">
            <CpuChipIcon className="h-5 w-5 text-blue-400 animate-pulse" />
            <div className="ml-3">
              <h3 className="text-sm font-medium text-blue-800">AI Processing</h3>
              <div className="mt-2 text-sm text-blue-700">
                {processingStep || 'Processing your recording with AI...'}
              </div>
              <div className="mt-2">
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2" />
                  <span className="text-xs text-blue-600">This may take a few minutes</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Meeting Information */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
              Meeting Information
            </h3>
            
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="meetingTitle" className="block text-sm font-medium text-gray-700">
                  Meeting Title *
                </label>
                <input
                  type="text"
                  id="meetingTitle"
                  required
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                  placeholder="Enter meeting title"
                  value={formData.meetingTitle}
                  onChange={(e) => setFormData({ ...formData, meetingTitle: e.target.value })}
                />
              </div>
              
              <div>
                <label htmlFor="meetingDate" className="block text-sm font-medium text-gray-700">
                  Meeting Date *
                </label>
                <input
                  type="date"
                  id="meetingDate"
                  required
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                  value={formData.meetingDate}
                  onChange={(e) => setFormData({ ...formData, meetingDate: e.target.value })}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Participants
                </label>
                <div className="flex space-x-2">
                  <input
                    type="email"
                    className="flex-1 border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    placeholder="Enter email address"
                    value={participantEmail}
                    onChange={(e) => setParticipantEmail(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addParticipant())}
                  />
                  <button
                    type="button"
                    onClick={addParticipant}
                    className="px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                  >
                    Add
                  </button>
                </div>
                
                {formData.participants.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {formData.participants.map((email) => (
                      <div key={email} className="flex items-center justify-between bg-gray-50 px-3 py-1 rounded-md">
                        <span className="text-sm text-gray-700">{email}</span>
                        <button
                          type="button"
                          onClick={() => removeParticipant(email)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <XMarkIcon className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="sm:col-span-2">
                <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  id="description"
                  rows={3}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                  placeholder="Meeting agenda or description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>

        {/* File Upload */}
        <div className="bg-white shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
              Upload Recording Files
            </h3>
            
            {/* Drag and Drop Area */}
            <div
              className={`relative border-2 border-dashed rounded-lg p-6 transition-colors ${
                dragActive 
                  ? 'border-primary-500 bg-primary-50' 
                  : 'border-gray-300 hover:border-gray-400'
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
            >
              <div className="text-center">
                <CloudArrowUpIcon className="mx-auto h-12 w-12 text-gray-400" />
                <div className="mt-4">
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <span className="mt-2 block text-sm font-medium text-gray-900">
                      Drop files here or click to upload
                    </span>
                    <input
                      id="file-upload"
                      name="file-upload"
                      type="file"
                      className="sr-only"
                      multiple
                      accept="audio/*,video/*,.mp3,.mp4,.wav,.m4a"
                      onChange={handleFileSelect}
                    />
                  </label>
                  <p className="mt-1 text-xs text-gray-500">
                    Supported formats: MP3, MP4, WAV, M4A (Max 100MB per file)
                  </p>
                </div>
              </div>
            </div>
            
            {/* File List */}
            {files.length > 0 && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Selected Files</h4>
                <div className="space-y-3">
                  {files.map((file, index) => {
                    const progress = uploadProgress[index];
                    return (
                      <div key={index} className="flex items-center space-x-4 p-3 bg-gray-50 rounded-lg">
                        <div className="flex-shrink-0">
                          {progress?.status === 'completed' ? (
                            <CheckCircleIcon className="h-8 w-8 text-green-500" />
                          ) : progress?.status === 'error' ? (
                            <ExclamationTriangleIcon className="h-8 w-8 text-red-500" />
                          ) : (
                            <DocumentIcon className="h-8 w-8 text-gray-400" />
                          )}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {file.name}
                          </p>
                          <p className="text-sm text-gray-500">
                            {formatFileSize(file.size)}
                          </p>
                          
                          {progress && (
                            <div className="mt-2">
                              <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                <span className="capitalize">{progress.status}</span>
                                <span>{Math.round(progress.progress)}%</span>
                              </div>
                              <div className="w-full bg-gray-200 rounded-full h-1.5">
                                <div 
                                  className={`h-1.5 rounded-full transition-all duration-300 ${
                                    progress.status === 'completed' ? 'bg-green-500' :
                                    progress.status === 'error' ? 'bg-red-500' :
                                    'bg-primary-500'
                                  }`}
                                  style={{ width: `${progress.progress}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                        
                        {!uploading && (
                          <button
                            type="button"
                            onClick={() => removeFile(index)}
                            className="flex-shrink-0 text-gray-400 hover:text-red-500"
                          >
                            <XMarkIcon className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end space-x-3">
          <button
            type="button"
            onClick={() => navigate('/meetings')}
            className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={uploading || processing || files.length === 0}
            className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {uploading ? (
              <div className="flex items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Uploading...
              </div>
            ) : processing ? (
              <div className="flex items-center">
                <CpuChipIcon className="h-4 w-4 mr-2 animate-pulse" />
                AI Processing...
              </div>
            ) : (
              'Upload & Process with AI'
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default UploadRecordingPage;