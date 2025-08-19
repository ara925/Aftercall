// Meeting type definition
export interface Meeting {
  id: string;
  title: string;
  description?: string;
  date: string;
  start_time: string;
  end_time: string;
  participants?: string[];
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  recording_url?: string;
  transcript?: string;
  public_link_token?: string | null;
  is_public?: boolean;
  expires_at?: string | null;
  created_by?: string;
  created_at: string;
  updated_at: string;
}