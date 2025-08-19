-- Fix audit_logs INSERT policy
-- The audit_logs table is missing an INSERT policy, causing 403 errors

-- Add INSERT policy for audit_logs
-- Allow authenticated users to insert audit logs for their organization
CREATE POLICY "Users can insert audit logs" ON audit_logs
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL AND
    user_id = auth.uid() AND
    organization_id IN (
      SELECT organization_id FROM user_profiles WHERE id = auth.uid()
    )
  );