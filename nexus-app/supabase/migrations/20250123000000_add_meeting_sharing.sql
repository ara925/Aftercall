-- Add sharing functionality to meetings table
-- Allows users to generate shareable links for public viewing

ALTER TABLE meetings 
ADD COLUMN public_link_token VARCHAR(255) UNIQUE,
ADD COLUMN is_public BOOLEAN DEFAULT FALSE,
ADD COLUMN expires_at TIMESTAMP WITH TIME ZONE;

-- Add index for efficient token lookup
CREATE INDEX meetings_public_link_token_idx ON meetings(public_link_token) WHERE public_link_token IS NOT NULL;

-- Add index for public meetings lookup 
CREATE INDEX meetings_is_public_idx ON meetings(is_public) WHERE is_public = TRUE;

-- Create function to generate secure random tokens
CREATE OR REPLACE FUNCTION generate_public_link_token()
RETURNS TEXT AS $$
BEGIN
  RETURN encode(gen_random_bytes(32), 'base64url');
END;
$$ LANGUAGE plpgsql;

-- Create function to set meeting as public with token
CREATE OR REPLACE FUNCTION set_meeting_public(meeting_id UUID, expiry_hours INTEGER DEFAULT 168)
RETURNS TEXT AS $$
DECLARE
  new_token TEXT;
BEGIN
  -- Generate unique token
  new_token := generate_public_link_token();
  
  -- Update meeting with public settings
  UPDATE meetings 
  SET 
    public_link_token = new_token,
    is_public = TRUE,
    expires_at = NOW() + INTERVAL '1 hour' * expiry_hours,
    updated_at = NOW()
  WHERE id = meeting_id;
  
  -- Return the token
  RETURN new_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create function to revoke public access
CREATE OR REPLACE FUNCTION revoke_meeting_public_access(meeting_id UUID)
RETURNS VOID AS $$
BEGIN
  UPDATE meetings 
  SET 
    public_link_token = NULL,
    is_public = FALSE,
    expires_at = NULL,
    updated_at = NOW()
  WHERE id = meeting_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add RLS policy for public access to meetings
CREATE POLICY "Allow public access to shared meetings" ON meetings
FOR SELECT
TO anon
USING (
  is_public = TRUE 
  AND public_link_token IS NOT NULL 
  AND (expires_at IS NULL OR expires_at > NOW())
);

-- Add comment for documentation
COMMENT ON COLUMN meetings.public_link_token IS 'Secure token for public sharing, null when not shared';
COMMENT ON COLUMN meetings.is_public IS 'Whether the meeting is publicly accessible via share link';
COMMENT ON COLUMN meetings.expires_at IS 'When the public link expires, null for no expiration';