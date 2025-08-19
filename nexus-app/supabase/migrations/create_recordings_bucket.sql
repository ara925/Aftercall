-- Create recordings bucket for storing audio/video files
INSERT INTO storage.buckets (id, name, public)
VALUES ('recordings', 'recordings', true);

-- Set up RLS policies for recordings bucket
CREATE POLICY "Users can upload recordings" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'recordings' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Users can view recordings" ON storage.objects
FOR SELECT USING (
  bucket_id = 'recordings'
);

CREATE POLICY "Users can delete their own recordings" ON storage.objects
FOR DELETE USING (
  bucket_id = 'recordings' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

-- Update meetings table to include recording information
ALTER TABLE meetings 
ADD COLUMN IF NOT EXISTS recording_path TEXT,
ADD COLUMN IF NOT EXISTS transcript_segments JSONB,
ADD COLUMN IF NOT EXISTS ai_processed BOOLEAN DEFAULT FALSE;

-- Update tasks table to include AI generation information
ALTER TABLE tasks 
ADD COLUMN IF NOT EXISTS ai_generated BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS source_transcript TEXT;