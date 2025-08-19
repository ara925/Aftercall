import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

interface TranscriptSegment {
  id?: string;
  text: string;
  speaker?: string;
  timestamp?: string;
  start_time?: number;
  end_time?: number;
}

const PublicMeetingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [meeting, setMeeting] = useState<any | null>(null);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    async function fetchMeeting() {
      try {
        setLoading(true);
        setError(null);
        setMeeting(null);
        setSegments([]);

        // Fetch meeting metadata
        const base = (window as any).location?.origin?.replace(/:\d+$/, ':3001') || '';
        const metaRes = await fetch(`${base}/api/public/meeting/${token}`, { signal: controller.signal });
        if (!metaRes.ok) {
          if (metaRes.status === 404) {
            throw new Error('This public meeting link is invalid or has expired.');
          }
          if (metaRes.status === 410) {
            throw new Error('This public meeting link has expired.');
          }
          throw new Error('Failed to load public meeting. Please try again later.');
        }
        const metaJson = await metaRes.json();
        if (!isMounted) return;
        const meetingData = metaJson.meeting || metaJson.data || metaJson;
        setMeeting(meetingData);

        // Fetch first page of transcript segments
        const base = (window as any).location?.origin?.replace(/:\d+$/, ':3001') || '';
        const segRes = await fetch(`${base}/api/public/meeting/${token}/transcript?limit=50`);
        if (segRes.ok) {
          const segJson = await segRes.json();
          if (!isMounted) return;
          const list = segJson.segments || segJson.data || [];
          setSegments(list);
        }
      } catch (err: any) {
        if (!isMounted) return;
        setError(err?.message || 'Unable to load public meeting');
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (token) {
      fetchMeeting();
    }

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white shadow rounded-lg p-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Public Meeting</h1>
          <p className="text-gray-600 mb-4">{error}</p>
          <Link to="/" className="text-primary-600 hover:text-primary-500">Back to Home</Link>
        </div>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white shadow rounded-lg p-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Public Meeting</h1>
          <p className="text-gray-600 mb-4">No meeting data available.</p>
          <Link to="/" className="text-primary-600 hover:text-primary-500">Back to Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white shadow rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">{meeting.title || 'Public Meeting'}</h1>
            <Link to="/" className="text-sm text-primary-600 hover:text-primary-500">Back to Home</Link>
          </div>
          {meeting.description && (
            <p className="mt-2 text-gray-600">{meeting.description}</p>
          )}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-gray-600">
            {meeting.date && <div><span className="font-medium text-gray-900">Date:</span> {meeting.date}</div>}
            {meeting.time && <div><span className="font-medium text-gray-900">Time:</span> {meeting.time}</div>}
            {Array.isArray(meeting.participants) && meeting.participants.length > 0 && (
              <div>
                <span className="font-medium text-gray-900">Participants:</span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {meeting.participants.map((p: string) => (
                    <span key={p} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white shadow rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Transcript</h2>
          {segments.length === 0 ? (
            <p className="text-gray-600">No transcript available.</p>
          ) : (
            <ul className="space-y-3">
              {segments.map((seg, idx) => (
                <li key={seg.id || idx} className="p-3 bg-gray-50 rounded">
                  <div className="text-sm text-gray-500 mb-1">
                    {seg.timestamp || (typeof seg.start_time === 'number' ? `${Math.floor(seg.start_time/60).toString().padStart(2,'0')}:${Math.floor(seg.start_time%60).toString().padStart(2,'0')}` : '00:00')} • {seg.speaker || 'Speaker'}
                  </div>
                  <div className="text-gray-900">{seg.text}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default PublicMeetingPage;