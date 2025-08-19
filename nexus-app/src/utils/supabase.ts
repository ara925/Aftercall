import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Storage bucket name for recordings
const RECORDINGS_BUCKET = 'meeting-recordings';
const ATTACHMENTS_BUCKET = 'attachments';

// Auth helpers
export const auth = {
  signUp: async (signUpData: { email: string; password: string; options?: any }) => {
    return await supabase.auth.signUp(signUpData);
  },
  signIn: async (email: string, password: string) => {
    return await supabase.auth.signInWithPassword({ email, password });
  },
  signOut: async () => {
    return await supabase.auth.signOut();
  },
  getUser: async () => {
    return await supabase.auth.getUser();
  },
  onAuthStateChange: (callback: (event: string, session: any) => void) => {
    return supabase.auth.onAuthStateChange(callback);
  }
};

// Database helpers
export const db = {
  // Meetings
  getMeetings: async () => {
    return await supabase
      .from('meetings')
      .select('*')
      .order('date', { ascending: false });
  },
  getMeeting: async (id: string) => {
    return await supabase
      .from('meetings')
      .select('*')
      .eq('id', id)
      .single();
  },
  createMeeting: async (meeting: any) => {
    return await supabase
      .from('meetings')
      .insert([meeting])
      .select();
  },
  updateMeeting: async (id: string, updates: any) => {
    return await supabase
      .from('meetings')
      .update(updates)
      .eq('id', id)
      .select();
  },
  deleteMeeting: async (id: string) => {
    return await supabase
      .from('meetings')
      .delete()
      .eq('id', id);
  },

  // Meeting sharing functionality
  generatePublicLink: async (meetingId: string, expiryHours?: number) => {
    const { data, error } = await supabase.rpc('set_meeting_public', {
      meeting_id: meetingId,
      expiry_hours: expiryHours || 168 // Default 7 days
    });
    return { data, error };
  },
  
  revokePublicAccess: async (meetingId: string) => {
    const { error } = await supabase.rpc('revoke_meeting_public_access', {
      meeting_id: meetingId
    });
    return { error };
  },
  
  getPublicMeeting: async (token: string) => {
    return await supabase
      .from('meetings')
      .select('id, title, description, date, time, participants, transcript, transcript_segments, recording_url, is_public, expires_at')
      .eq('public_link_token', token)
      .eq('is_public', true)
      .single();
  },
  
  // Tasks
  getTasks: async (meetingId?: string) => {
    let query = supabase.from('tasks').select('*');
    if (meetingId) {
      query = query.eq('meeting_id', meetingId);
    }
    return await query.order('created_at', { ascending: false });
  },
  createTask: async (task: any) => {
    return await supabase
      .from('tasks')
      .insert([task])
      .select();
  },
  updateTask: async (id: string, updates: any) => {
    return await supabase
      .from('tasks')
      .update(updates)
      .eq('id', id)
      .select();
  },
  deleteTask: async (id: string) => {
    return await supabase
      .from('tasks')
      .delete()
      .eq('id', id);
  },

  // File Storage
  uploadRecording: async (file: File, fileName: string) => {
    const filePath = `${Date.now()}-${fileName}`;
    
    const { data, error } = await supabase.storage
      .from(RECORDINGS_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });
    
    if (error) {
      throw error;
    }
    
    // Get public URL
    const { data: urlData } = supabase.storage
      .from(RECORDINGS_BUCKET)
      .getPublicUrl(filePath);
    
    return {
      path: filePath,
      url: urlData.publicUrl,
      data
    };
  },

  deleteRecording: async (filePath: string) => {
    return await supabase.storage
      .from(RECORDINGS_BUCKET)
      .remove([filePath]);
  },

  getRecordingUrl: (filePath: string) => {
    const { data } = supabase.storage
      .from(RECORDINGS_BUCKET)
      .getPublicUrl(filePath);
    return data.publicUrl;
  }
};

// File attachment utilities
export const uploadAttachment = async (
  file: File,
  onProgress?: (progress: number) => void
): Promise<{ fileName: string; url: string } | null> => {
  let progressTimer: number | undefined;
  try {
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;

    // Begin simulated progress updates since Supabase's upload does not emit progress events
    if (onProgress) {
      onProgress(0);
      let current = 0;
      progressTimer = window.setInterval(() => {
        // Nudge progress toward 90% while upload is in-flight
        current = Math.min(90, current + Math.max(1, Math.floor(Math.random() * 10)));
        onProgress(current);
      }, 300);
    }

    const { data, error } = await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .upload(fileName, file, {
        upsert: false,
      });

    if (progressTimer) window.clearInterval(progressTimer);
    if (onProgress) onProgress(95);

    if (error) {
      console.error('Error uploading attachment:', error);
      return null;
    }

    const url = await getAttachmentUrl(fileName);
    if (!url) {
      throw new Error('Failed to get attachment URL');
    }

    if (onProgress) onProgress(100);

    return { fileName, url };
  } catch (error) {
    if (progressTimer) window.clearInterval(progressTimer);
    console.error('Error uploading attachment:', error);
    return null;
  }
};

export const deleteAttachment = async (fileName: string): Promise<boolean> => {
  try {
    const { error } = await supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .remove([fileName]);

    if (error) {
      console.error('Error deleting attachment:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error deleting attachment:', error);
    return false;
  }
};

export const getAttachmentUrl = async (fileName: string): Promise<string | null> => {
  try {
    const { data } = supabase.storage
      .from(ATTACHMENTS_BUCKET)
      .getPublicUrl(fileName);
    
    return data.publicUrl;
  } catch (error) {
    console.error('Error getting attachment URL:', error);
    return null;
  }
};

// Utility to format file size
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Utility to get file type category
export const getFileTypeCategory = (fileType: string): string => {
  if (fileType.startsWith('image/')) return 'image';
  if (fileType.startsWith('video/')) return 'video';
  if (fileType.startsWith('audio/')) return 'audio';
  if (fileType.includes('pdf')) return 'pdf';
  if (fileType.includes('word') || fileType.includes('document')) return 'document';
  if (fileType.includes('sheet') || fileType.includes('excel')) return 'spreadsheet';
  if (fileType.includes('presentation') || fileType.includes('powerpoint')) return 'presentation';
  if (fileType.includes('text/')) return 'text';
  return 'file';
};