import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { FixedSizeList as List } from 'react-window';
import ErrorBoundary from '../components/ErrorBoundary';
import { TranscriptSkeleton, MeetingHeaderSkeleton, AudioPlayerSkeleton } from '../components/LoadingSkeleton';
import { withCache, CACHE_KEYS } from '../utils/cache';
import { fetchPaginatedTranscript } from '../services/transcriptService';
import type { TranscriptSegment } from '../services/transcriptService';
import { jsPDF } from 'jspdf';
import { 
  CalendarIcon, 
  ClockIcon, 
  UserGroupIcon, 
  DocumentTextIcon,
  ExclamationTriangleIcon,
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  DocumentDuplicateIcon,
  CheckIcon,
  PlayIcon,
  PauseIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
  ForwardIcon,
  BackwardIcon,
  ArrowDownTrayIcon
} from '@heroicons/react/24/outline';
import { format } from 'date-fns';

// Define locally to avoid runtime import of a type-only export
type TranscriptFetchOptions = {
  page?: number;
  limit?: number;
  search?: string;
  speaker?: string;
};

interface PublicMeeting {
  id: string;
  title: string;
  description?: string;
  date: string;
  time?: string;
  start_time?: string;
  end_time?: string;
  participants?: string[];
  transcript?: string;
  recording_url?: string;
  is_public: boolean;
  expires_at?: string;
}

const PublicMeetingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [meeting, setMeeting] = useState<PublicMeeting | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedSegment, setCopiedSegment] = useState<string | null>(null);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [showShareToast, setShowShareToast] = useState(false);
  const [selectedSpeaker, setSelectedSpeaker] = useState<string>('');
  
  // Transcript pagination state
  const [transcriptSegments, setTranscriptSegments] = useState<TranscriptSegment[]>([]);
  const [transcriptLoading, setTranscriptLoading] = useState(false);
  const [transcriptError, setTranscriptError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalSegments, setTotalSegments] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [hasPrevPage, setHasPrevPage] = useState(false);
  
  // Audio player state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const segmentRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const listRef = useRef<List>(null);
  
  // Export state
  const [isExporting, setIsExporting] = useState(false);

  // Load transcript segments with pagination
  const loadTranscriptSegments = useCallback(async (options: TranscriptFetchOptions = {}) => {
    if (!token) return;
    
    setTranscriptLoading(true);
    setTranscriptError(null);
    
    try {
      const response = await withCache(
        `${CACHE_KEYS.TRANSCRIPT_SEGMENTS(token)}_${JSON.stringify(options)}`,
        () => fetchPaginatedTranscript(token, options),
        5 * 60 * 1000 // 5 minutes cache
      );
      
      if (response.success) {
        const { segments, pagination } = response.data;
        
        if (options.page === 1 || !options.page) {
          // First page or no page specified - replace segments
          setTranscriptSegments(segments);
        } else {
          // Subsequent pages - append segments
          setTranscriptSegments(prev => [...prev, ...segments]);
        }
        
        setCurrentPage(pagination.page);
        setTotalPages(pagination.totalPages);
        setTotalSegments(pagination.total);
        setHasNextPage(pagination.hasNext);
        setHasPrevPage(pagination.hasPrev);
      }
    } catch (err) {
      console.error('Error loading transcript segments:', err);
      setTranscriptError(err instanceof Error ? err.message : 'Failed to load transcript segments');
    } finally {
      setTranscriptLoading(false);
    }
  }, [token]);

  useEffect(() => {
    const fetchPublicMeeting = async () => {
      if (!token) {
        setError('Invalid meeting link');
        setLoading(false);
        return;
      }

      try {
        const data = await withCache(
          CACHE_KEYS.PUBLIC_MEETING(token),
          async () => {
            const response = await fetch(`/api/public/meeting/${token}`);
            const responseData = await response.json();

            if (!response.ok) {
              if (response.status === 404) {
                throw new Error('Meeting not found or no longer publicly accessible');
              } else if (response.status === 410) {
                throw new Error('This link has expired');
              } else if (response.status === 403) {
                throw new Error('Access denied. This meeting link may have expired.');
              } else if (response.status >= 500) {
                throw new Error('Server error. Please try again later.');
              } else {
                throw new Error(responseData.error || 'Failed to load meeting');
              }
            }
            return responseData;
          },
          10 * 60 * 1000 // Cache for 10 minutes
        );

        setMeeting(data.meeting);
         
         // Load transcript segments after meeting is loaded
         await loadTranscriptSegments({ page: 1, limit: 50 });
      } catch (err) {
        console.error('Error fetching public meeting:', err);
        setError(err instanceof Error ? err.message : 'Failed to load meeting. Please check your connection.');
      } finally {
        setLoading(false);
      }
    };

    fetchPublicMeeting();
  }, [token, loadTranscriptSegments]);

  // Handle search with pagination
  const handleSearch = useCallback(async (newSearchTerm: string) => {
    setSearchTerm(newSearchTerm);
    if (transcriptSegments.length > 0) {
      // Reset to first page when searching
      await loadTranscriptSegments({ 
        page: 1, 
        limit: 50, 
        search: newSearchTerm,
        ...(selectedSpeaker && { speaker: selectedSpeaker })
      });
    }
  }, [loadTranscriptSegments, selectedSpeaker, transcriptSegments.length]);

  // Handle speaker filter with pagination
  const handleSpeakerFilter = useCallback(async (speaker: string) => {
    setSelectedSpeaker(speaker);
    if (transcriptSegments.length > 0) {
      // Reset to first page when filtering
      await loadTranscriptSegments({ 
        page: 1, 
        limit: 50, 
        search: searchTerm,
        ...(speaker && { speaker })
      });
    }
  }, [loadTranscriptSegments, searchTerm, transcriptSegments.length]);

  // Audio player event handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      
      // Find current segment based on audio time
      if (meeting?.transcript_segments) {
        const currentSegment = meeting.transcript_segments.findIndex(segment => {
          const startTime = segment.start_time || 0;
          const endTime = segment.end_time || 0;
          return audio.currentTime >= startTime && audio.currentTime <= endTime;
        });
        
        if (currentSegment !== -1 && currentSegment !== currentSegmentIndex) {
          setCurrentSegmentIndex(currentSegment);
          
          // Auto-scroll to current segment
          if (listRef.current && filteredSegments.length > 0) {
            const filteredIndex = filteredSegments.findIndex((_, index) => {
              const originalIndex = meeting.transcript_segments?.findIndex(s => s === filteredSegments[index]) || 0;
              return originalIndex === currentSegment;
            });
            if (filteredIndex >= 0) {
              listRef.current.scrollToItem(filteredIndex, 'center');
            }
          }
          // Fallback for non-virtualized segments
          const segmentId = meeting.transcript_segments[currentSegment].id;
          const segmentElement = segmentRefs.current[segmentId];
          if (segmentElement) {
            segmentElement.scrollIntoView({ 
              behavior: 'smooth', 
              block: 'center' 
            });
          }
        }
      }
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentSegmentIndex(null);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [meeting?.transcript_segments, currentSegmentIndex]);

  // Audio control functions
  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
  };

  const seekTo = (time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.currentTime = time;
    setCurrentTime(time);
  };

  const jumpToSegment = (segmentIndex: number) => {
    if (!meeting?.transcript_segments || !meeting.transcript_segments[segmentIndex]) return;
    
    const segment = meeting.transcript_segments[segmentIndex];
    const startTime = segment.start_time || 0;
    seekTo(startTime);
  };

  const skipForward = () => {
    seekTo(Math.min(currentTime + 10, duration));
  };

  const skipBackward = () => {
    seekTo(Math.max(currentTime - 10, 0));
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const changeVolume = (newVolume: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.volume = newVolume;
    setVolume(newVolume);
    if (newVolume === 0) {
      setIsMuted(true);
      audio.muted = true;
    } else {
      setIsMuted(false);
      audio.muted = false;
    }
  };

  // Deep-linking functions
  const updateUrlWithTimestamp = (timestamp: number) => {
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set('t', Math.floor(timestamp).toString());
    setSearchParams(newSearchParams, { replace: true });
  };

  const jumpToTimestamp = (timestamp: number) => {
    seekTo(timestamp);
    updateUrlWithTimestamp(timestamp);
    
    // Find and highlight the segment at this timestamp
    if (transcriptSegments.length > 0) {
      const segmentIndex = transcriptSegments.findIndex(segment => {
        const startTime = segment.start_time || 0;
        const endTime = segment.end_time || startTime + 5; // Default 5s if no end time
        return timestamp >= startTime && timestamp <= endTime;
      });
      
      if (segmentIndex >= 0) {
        setCurrentSegmentIndex(segmentIndex);
        
        // Scroll to segment in virtualized list
        if (listRef.current) {
          listRef.current.scrollToItem(segmentIndex, 'center');
        }
        
        // Fallback for non-virtualized segments
        const segmentId = transcriptSegments[segmentIndex].id;
        const segmentElement = segmentRefs.current[segmentId];
        if (segmentElement) {
          segmentElement.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'center' 
          });
        }
      }
    }
  };

  const shareCurrentMoment = async () => {
    const timestamp = Math.floor(currentTime);
    const shareUrl = `${window.location.origin}${window.location.pathname}?t=${timestamp}`;
    
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShowShareToast(true);
      setTimeout(() => setShowShareToast(false), 3000);
    } catch (err) {
      console.error('Failed to copy share URL:', err);
    }
  };

  // Handle initial timestamp from URL
  useEffect(() => {
    const timestampParam = searchParams.get('t');
    if (timestampParam && meeting?.recording_url && duration > 0) {
      const timestamp = parseInt(timestampParam, 10);
      if (!isNaN(timestamp) && timestamp >= 0 && timestamp <= duration) {
        // Delay to ensure audio is ready
        setTimeout(() => {
          jumpToTimestamp(timestamp);
        }, 500);
      }
    }
  }, [meeting?.recording_url, duration, searchParams]);

   // Update URL when audio time changes (for sharing)
   useEffect(() => {
     if (isPlaying && currentTime > 0) {
       const interval = setInterval(() => {
         updateUrlWithTimestamp(currentTime);
       }, 5000); // Update URL every 5 seconds while playing
       
       return () => clearInterval(interval);
     }
   }, [isPlaying, currentTime]);

  const changePlaybackRate = (rate: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    
    audio.playbackRate = rate;
    setPlaybackRate(rate);
  };

  const formatAudioTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  };

  // Virtualized transcript item component
  const TranscriptItem = useCallback(({ index, style }: { index: number; style: React.CSSProperties }) => {
    const segment = filteredSegments[index];
    const originalIndex = meeting.transcript_segments?.findIndex(s => s === segment) || 0;
    const isCurrentSegment = currentSegmentIndex === originalIndex;
    
    return (
      <div style={style}>
        <div
          ref={el => segmentRefs.current[originalIndex] = el}
          className={`p-4 mx-3 my-2 border rounded-lg transition-all cursor-pointer ${
            isCurrentSegment 
              ? 'border-blue-500 bg-blue-50 shadow-md' 
              : 'border-gray-200 hover:bg-gray-50'
          }`}
          onClick={() => {
            const timestamp = segment.start_time || 0;
            jumpToTimestamp(timestamp);
          }}
        >
          <div className="flex items-start justify-between mb-2">
            <div className="flex items-center space-x-3">
              <span className={`text-sm font-medium ${
                isCurrentSegment ? 'text-blue-700' : 'text-blue-600'
              }`}>
                {segment.speaker || 'Unknown'}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const timestamp = segment.start_time || 0;
                  jumpToTimestamp(timestamp);
                }}
                className={`text-xs px-2 py-1 rounded-full transition-colors hover:scale-105 ${
                  isCurrentSegment 
                    ? 'text-blue-600 bg-blue-50 hover:bg-blue-100' 
                    : 'text-gray-500 hover:text-blue-600 hover:bg-blue-50'
                }`}
                title="Click to jump to this timestamp"
              >
                {formatTime(segment.start_time)}
              </button>
              {isCurrentSegment && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  Playing
                </span>
              )}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                copyToClipboard(segment.text, `segment-${index}`);
              }}
              className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
              title="Copy segment"
            >
              {copiedSegment === `segment-${index}` ? (
                <CheckIcon className="h-4 w-4 text-green-500" />
              ) : (
                <DocumentDuplicateIcon className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className={`leading-relaxed ${
            isCurrentSegment ? 'text-gray-800 font-medium' : 'text-gray-700'
          }`}>
            {highlightText(segment.text, searchTerm)}
          </p>
        </div>
      </div>
    );
  }, [filteredSegments, currentSegmentIndex, searchTerm, copiedSegment, meeting.transcript_segments, jumpToSegment, copyToClipboard, formatTime, highlightText]);

  // Determine if we should use virtualization (for transcripts with 50+ segments)
  const shouldVirtualize = filteredSegments.length > 50;
  const itemHeight = 120; // Approximate height of each transcript item



  // Get unique speakers from transcript segments
  const speakers = useMemo(() => {
    if (!transcriptSegments.length) return [];
    const uniqueSpeakers = Array.from(
      new Set(transcriptSegments
        .map(segment => segment.speaker)
        .filter(speaker => speaker && speaker.trim() !== '')
      )
    );
    return uniqueSpeakers.sort();
  }, [transcriptSegments]);

  // Filter transcript segments based on search and speaker
  const filteredSegments = useMemo(() => {
    if (!transcriptSegments.length) return [];
    
    return transcriptSegments.filter(segment => {
      const matchesSearch = !searchTerm || 
        segment.text.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (segment.speaker && segment.speaker.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesSpeaker = !selectedSpeaker || segment.speaker === selectedSpeaker;
      
      return matchesSearch && matchesSpeaker;
    });
  }, [transcriptSegments, searchTerm, selectedSpeaker]);

  const formatTime = (seconds?: number) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const copyToClipboard = async (text: string, segmentId?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      if (segmentId) {
        setCopiedSegment(segmentId);
        setTimeout(() => setCopiedSegment(null), 2000);
      } else {
        setCopiedTranscript(true);
        setTimeout(() => setCopiedTranscript(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };

  const copyFullTranscript = () => {
    const fullText = transcriptSegments.length > 0
      ? transcriptSegments
          .map(segment => `${segment.speaker || 'Speaker'}: ${segment.text}`)
          .join('\n\n')
      : meeting?.transcript || '';
    
    copyToClipboard(fullText);
  };

  const exportTranscriptAsTxt = () => {
    const fullText = transcriptSegments.length > 0
      ? transcriptSegments
          .map(segment => `${segment.speaker || 'Speaker'}: ${segment.text}`)
          .join('\n\n')
      : meeting?.transcript || '';
    
    const meetingTitle = meeting?.title || 'Meeting Transcript';
    const meetingDate = meeting?.date ? format(new Date(meeting.date), 'PPP') : '';
    
    const content = `${meetingTitle}\n${meetingDate ? `Date: ${meetingDate}\n` : ''}${'='.repeat(50)}\n\n${fullText}`;
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${meetingTitle.toLowerCase().replace(/\s+/g, '_')}_transcript.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportTranscriptAsPdf = async () => {
    setIsExporting(true);
    
    try {
      const doc = new jsPDF();
      const meetingTitle = meeting?.title || 'Meeting Transcript';
      const meetingDate = meeting?.date ? format(new Date(meeting.date), 'PPP') : '';
      
      // Add title
      doc.setFontSize(16);
      doc.text(meetingTitle, 20, 20);
      
      if (meetingDate) {
        doc.setFontSize(12);
        doc.text(`Date: ${meetingDate}`, 20, 35);
      }
      
      // Add transcript content
      const fullText = transcriptSegments.length > 0
        ? transcriptSegments
            .map(segment => `${segment.speaker || 'Speaker'}: ${segment.text}`)
            .join('\n\n')
        : meeting?.transcript || '';
      
      doc.setFontSize(10);
      const splitText = doc.splitTextToSize(fullText, 170);
      doc.text(splitText, 20, meetingDate ? 50 : 35);
      
      // Save the PDF
      doc.save(`${meetingTitle.toLowerCase().replace(/\s+/g, '_')}_transcript.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const highlightText = (text: string, searchTerm: string) => {
    if (!searchTerm) return text;
    
    const regex = new RegExp(`(${searchTerm})`, 'gi');
    const parts = text.split(regex);
    
    return parts.map((part, index) => 
      regex.test(part) ? (
        <mark key={index} className="bg-yellow-200 text-yellow-900 rounded px-1">
          {part}
        </mark>
      ) : part
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header Skeleton */}
          <div className="mb-8">
            <MeetingHeaderSkeleton />
          </div>
          
          {/* Audio Player Skeleton */}
          <div className="mb-8">
            <AudioPlayerSkeleton />
          </div>
          
          {/* Transcript Controls Skeleton */}
          <div className="mb-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="h-10 bg-gray-200 rounded-lg animate-pulse"></div>
              </div>
              <div className="w-full sm:w-48">
                <div className="h-10 bg-gray-200 rounded-lg animate-pulse"></div>
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-8 w-24 bg-gray-200 rounded animate-pulse"></div>
              <div className="h-8 w-20 bg-gray-200 rounded animate-pulse"></div>
            </div>
          </div>
          
          {/* Transcript Skeleton */}
          <TranscriptSkeleton />
        </div>
      </div>
    );
  }

  if (error || !meeting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="max-w-md w-full">
          <div className="bg-white shadow rounded-lg p-8 text-center">
            <ExclamationTriangleIcon className="h-12 w-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Unable to Load Meeting
            </h2>
            <p className="text-gray-600 mb-6">
              {error}
            </p>
            <button
              onClick={() => window.location.href = '/'}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                  <DocumentTextIcon className="h-7 w-7 text-white" />
                </div>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Shared Meeting</h1>
                <p className="text-sm text-gray-500">Public transcript view</p>
              </div>
            </div>
            
            {meeting.expires_at && (
              <div className="hidden sm:block text-sm text-gray-500 bg-gray-50 px-3 py-2 rounded-lg">
                <span className="font-medium text-gray-700">Expires:</span>{' '}
                {format(new Date(meeting.expires_at), 'MMM dd, yyyy at h:mm a')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white shadow-xl rounded-xl overflow-hidden">
          {/* Meeting Header */}
          <div className="px-6 py-8 bg-gradient-to-r from-blue-50 to-indigo-50 border-b border-gray-200">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">{meeting.title}</h2>
            
            {meeting.description && (
              <p className="text-gray-700 mb-6 text-lg leading-relaxed">{meeting.description}</p>
            )}
            
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <div className="flex items-center bg-white px-3 py-2 rounded-lg shadow-sm">
                <CalendarIcon className="h-4 w-4 mr-2 text-blue-500" />
                <span className="font-medium text-gray-700">{format(new Date(meeting.date), 'MMMM dd, yyyy')}</span>
              </div>
              
              {(meeting.start_time && meeting.end_time) && (
                <div className="flex items-center bg-white px-3 py-2 rounded-lg shadow-sm">
                  <ClockIcon className="h-4 w-4 mr-2 text-blue-500" />
                  <span className="font-medium text-gray-700">{meeting.start_time} - {meeting.end_time}</span>
                </div>
              )}
              
              {meeting.participants && meeting.participants.length > 0 && (
                <div className="flex items-center bg-white px-3 py-2 rounded-lg shadow-sm">
                  <UserGroupIcon className="h-4 w-4 mr-2 text-blue-500" />
                  <span className="font-medium text-gray-700">{meeting.participants.length} participant{meeting.participants.length !== 1 ? 's' : ''}</span>
                </div>
              )}
            </div>
          </div>

          {/* Audio Player */}
          {meeting.recording_url && (
            <div className="px-6 py-6 bg-white border-b border-gray-200">
              <div className="bg-gray-50 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                    <SpeakerWaveIcon className="h-5 w-5 mr-2 text-blue-500" />
                    Meeting Recording
                  </h3>
                  <div className="text-sm text-gray-500">
                    {formatAudioTime(currentTime)} / {formatAudioTime(duration)}
                  </div>
                </div>
                
                {/* Audio Element */}
                <audio
                  ref={audioRef}
                  src={meeting.recording_url}
                  preload="metadata"
                  className="hidden"
                />
                
                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="relative">
                    <input
                      type="range"
                      min={0}
                      max={duration || 0}
                      value={currentTime}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider"
                    />
                    <div 
                      className="absolute top-0 left-0 h-2 bg-blue-500 rounded-lg pointer-events-none"
                      style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                    />
                  </div>
                </div>
                
                {/* Controls */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    {/* Skip Backward */}
                    <button
                      onClick={skipBackward}
                      className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Skip backward 10s"
                    >
                      <BackwardIcon className="h-5 w-5" />
                    </button>
                    
                    {/* Play/Pause */}
                    <button
                      onClick={togglePlayPause}
                      className="p-3 bg-blue-500 hover:bg-blue-600 text-white rounded-full transition-colors shadow-lg"
                    >
                      {isPlaying ? (
                        <PauseIcon className="h-6 w-6" />
                      ) : (
                        <PlayIcon className="h-6 w-6" />
                      )}
                    </button>
                    
                    {/* Skip Forward */}
                    <button
                      onClick={skipForward}
                      className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Skip forward 10s"
                    >
                      <ForwardIcon className="h-5 w-5" />
                    </button>
                  </div>
                  
                  <div className="flex items-center space-x-4">
                    {/* Playback Speed */}
                    <select
                      value={playbackRate}
                      onChange={(e) => changePlaybackRate(Number(e.target.value))}
                      className="text-sm border border-gray-300 rounded px-2 py-1 bg-white"
                    >
                      <option value={0.5}>0.5x</option>
                      <option value={0.75}>0.75x</option>
                      <option value={1}>1x</option>
                      <option value={1.25}>1.25x</option>
                      <option value={1.5}>1.5x</option>
                      <option value={2}>2x</option>
                    </select>
                    
                    {/* Share Button */}
                    <button
                      onClick={shareCurrentMoment}
                      className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Share current moment"
                    >
                      <DocumentDuplicateIcon className="h-5 w-5" />
                    </button>
                    
                    {/* Volume Control */}
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={toggleMute}
                        className="p-1 text-gray-600 hover:text-blue-600 transition-colors"
                      >
                        {isMuted ? (
                          <SpeakerXMarkIcon className="h-5 w-5" />
                        ) : (
                          <SpeakerWaveIcon className="h-5 w-5" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.1}
                        value={isMuted ? 0 : volume}
                        onChange={(e) => changeVolume(Number(e.target.value))}
                        className="w-20 h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Transcript Controls */}
          {(transcriptSegments.length > 0 || transcriptLoading) && (
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <div className="flex flex-col sm:flex-row gap-3 flex-1">
                  {/* Search */}
                  <div className="relative flex-1 max-w-md">
                    <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search transcript..."
                      value={searchTerm}
                      onChange={(e) => handleSearch(e.target.value)}
                      className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>
                  
                  {/* Speaker Filter */}
                  {speakers.length > 0 && (
                    <select
                      value={selectedSpeaker}
                      onChange={(e) => handleSpeakerFilter(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
                    >
                      <option value="">All speakers</option>
                      {speakers.map(speaker => (
                        <option key={speaker} value={speaker}>{speaker}</option>
                      ))}
                    </select>
                  )}
                </div>
                
                <div className="flex flex-col sm:flex-row gap-2">
                  {/* Copy Full Transcript */}
                  <button
                    onClick={copyFullTranscript}
                    className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
                  >
                    {copiedTranscript ? (
                      <>
                        <CheckIcon className="h-4 w-4 mr-2 text-green-500" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <DocumentDuplicateIcon className="h-4 w-4 mr-2" />
                        Copy All
                      </>
                    )}
                  </button>
                  
                  {/* Export as TXT */}
                  <button
                    onClick={exportTranscriptAsTxt}
                    disabled={isExporting || transcriptSegments.length === 0}
                    className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Export transcript as text file"
                  >
                    <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
                    TXT
                  </button>
                  
                  {/* Export as PDF */}
                  <button
                    onClick={exportTranscriptAsPdf}
                    disabled={isExporting || transcriptSegments.length === 0}
                    className="inline-flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Export transcript as PDF"
                  >
                    <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
                    {isExporting ? 'Exporting...' : 'PDF'}
                  </button>
                </div>
              </div>
              
              {/* Results count */}
              {(searchTerm || selectedSpeaker) && (
                <div className="mt-3 text-sm text-gray-600">
                  {filteredSegments.length} of {meeting.transcript_segments.length} segments
                  {searchTerm && ` matching "${searchTerm}"`}
                  {selectedSpeaker && ` from ${selectedSpeaker}`}
                </div>
              )}
            </div>
          )}

          {/* Transcript Section */}
          <div className="px-6 py-6">
            <div className="flex items-center mb-6">
              <DocumentTextIcon className="h-6 w-6 text-blue-500 mr-3" />
              <h3 className="text-xl font-semibold text-gray-900">Meeting Transcript</h3>
              {totalSegments > 0 && (
                <span className="ml-2 text-sm text-gray-500">({totalSegments} segments)</span>
              )}
            </div>
            
            {transcriptLoading && transcriptSegments.length === 0 ? (
              <div className="border border-gray-200 rounded-xl bg-gray-50 p-6">
                <TranscriptSkeleton />
              </div>
            ) : transcriptError ? (
              <div className="border border-gray-200 rounded-xl bg-red-50 p-6 text-center">
                <ExclamationTriangleIcon className="h-12 w-12 text-red-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-red-900 mb-2">Error Loading Transcript</h3>
                <p className="text-red-700 mb-4">{transcriptError}</p>
                <button
                  onClick={() => loadTranscriptSegments({ page: 1, limit: 50 })}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                >
                  Try Again
                </button>
              </div>
            ) : transcriptSegments.length > 0 ? (
              <div className={`border border-gray-200 rounded-xl bg-gray-50 ${
                shouldVirtualize ? 'h-[600px]' : 'max-h-[600px] overflow-y-auto'
              }`}>
                {filteredSegments.length > 0 ? (
                  shouldVirtualize ? (
                    <List
                      ref={listRef}
                      height={600}
                      itemCount={filteredSegments.length}
                      itemSize={itemHeight}
                      className="scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-gray-100"
                    >
                      {TranscriptItem}
                    </List>
                  ) : (
                    <div className="space-y-4 p-4">
                      {filteredSegments.map((segment, index) => {
                        const originalIndex = meeting.transcript_segments?.findIndex(s => s === segment) || 0;
                        const isCurrentSegment = currentSegmentIndex === originalIndex;
                        
                        return (
                          <div 
                            key={segment.id || index} 
                            ref={el => segmentRefs.current[segment.id] = el}
                            className={`flex space-x-4 p-4 mx-3 my-3 rounded-lg shadow-sm transition-all cursor-pointer ${
                              isCurrentSegment 
                                ? 'bg-blue-50 border-2 border-blue-300 shadow-md' 
                                : 'bg-white hover:shadow-md'
                            }`}
                            onClick={() => {
                              const timestamp = segment.start_time || 0;
                              jumpToTimestamp(timestamp);
                            }}
                          >
                            <div className="flex-shrink-0">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const timestamp = segment.start_time || 0;
                                  jumpToTimestamp(timestamp);
                                }}
                                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium transition-colors hover:scale-105 ${
                                  isCurrentSegment 
                                    ? 'bg-blue-200 text-blue-900 hover:bg-blue-300' 
                                    : 'bg-blue-100 text-blue-800 hover:bg-blue-200'
                                }`}
                                title="Click to jump to this timestamp"
                              >
                                {segment.timestamp || formatTime(segment.start_time)}
                              </button>
                              {isCurrentSegment && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 ml-2">
                                  Playing
                                </span>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              {segment.speaker && (
                                <div className="flex items-center justify-between mb-2">
                                  <div className={`font-semibold text-sm px-2 py-1 rounded ${
                                    isCurrentSegment 
                                      ? 'text-blue-900 bg-blue-100' 
                                      : 'text-gray-900 bg-gray-100'
                                  }`}>
                                    {segment.speaker}
                                  </div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyToClipboard(`${segment.speaker}: ${segment.text}`, segment.id);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-gray-400 hover:text-gray-600"
                                    title="Copy this segment"
                                  >
                                    {copiedSegment === segment.id ? (
                                      <CheckIcon className="h-4 w-4 text-green-500" />
                                    ) : (
                                      <DocumentDuplicateIcon className="h-4 w-4" />
                                    )}
                                  </button>
                                </div>
                              )}
                              <div className={`text-sm leading-relaxed group ${
                                isCurrentSegment ? 'text-gray-800 font-medium' : 'text-gray-700'
                              }`}>
                                {highlightText(segment.text, searchTerm)}
                                {!segment.speaker && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      copyToClipboard(segment.text, segment.id);
                                    }}
                                    className="ml-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 text-gray-400 hover:text-gray-600 inline-flex"
                                    title="Copy this segment"
                                  >
                                    {copiedSegment === segment.id ? (
                                      <CheckIcon className="h-4 w-4 text-green-500" />
                                    ) : (
                                      <DocumentDuplicateIcon className="h-4 w-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="text-center py-8">
                    <MagnifyingGlassIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No matching segments</h3>
                    <p className="text-gray-500">
                      Try adjusting your search terms or speaker filter.
                    </p>
                  </div>
                )}
                
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-200">
                    <div className="flex items-center text-sm text-gray-700">
                      <span>
                        Page {currentPage} of {totalPages} ({totalSegments} total segments)
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                         onClick={() => loadTranscriptSegments({ 
                           page: currentPage - 1, 
                           limit: 50, 
                           search: searchTerm,
                           ...(selectedSpeaker && { speaker: selectedSpeaker })
                         })}
                         disabled={!hasPrevPage || transcriptLoading}
                         className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                       >
                         Previous
                       </button>
                       <button
                         onClick={() => loadTranscriptSegments({ 
                           page: currentPage + 1, 
                           limit: 50, 
                           search: searchTerm,
                           ...(selectedSpeaker && { speaker: selectedSpeaker })
                         })}
                         disabled={!hasNextPage || transcriptLoading}
                         className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                       >
                         Next
                       </button>
                    </div>
                  </div>
                )}
                
                {/* Loading indicator for additional pages */}
                {transcriptLoading && transcriptSegments.length > 0 && (
                  <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 text-center">
                    <div className="inline-flex items-center text-sm text-gray-600">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                      Loading more segments...
                    </div>
                  </div>
                )}
              </div>
            ) : meeting.transcript ? (
              <div className="border border-gray-200 rounded-xl p-6 bg-gray-50">
                <div className="flex justify-between items-start mb-4">
                  <h4 className="font-medium text-gray-900">Full Transcript</h4>
                  <button
                    onClick={() => copyToClipboard(meeting.transcript || '')}
                    className="inline-flex items-center px-3 py-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    {copiedTranscript ? (
                      <>
                        <CheckIcon className="h-4 w-4 mr-1 text-green-500" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <DocumentDuplicateIcon className="h-4 w-4 mr-1" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap bg-white p-4 rounded-lg">
                  {meeting.transcript}
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <DocumentTextIcon className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-medium text-gray-900 mb-2">No transcript available</h3>
                <p className="text-gray-500 max-w-md mx-auto">
                  The transcript for this meeting is not yet available. It may still be processing or was not recorded.
                </p>
              </div>
            )}
          </div>

          {/* Participants Section */}
          {meeting.participants && meeting.participants.length > 0 && (
            <div className="px-6 py-6 border-t border-gray-200 bg-gray-50">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
                <UserGroupIcon className="h-5 w-5 mr-2 text-blue-500" />
                Meeting Participants
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {meeting.participants.map((participant, index) => (
                  <div key={index} className="flex items-center space-x-3 p-4 bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center shadow-md">
                        <span className="text-sm font-semibold text-white">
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
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center">
          <div className="bg-white rounded-lg p-6 shadow-sm">
            <p className="text-sm text-gray-600">
              This is a shared meeting transcript powered by{' '}
              <a href="/" className="text-blue-600 hover:text-blue-500 font-semibold transition-colors">
                Nexus
              </a>
            </p>
          </div>
        </div>

        {/* Share Toast Notification */}
         {showShareToast && (
           <div className="fixed bottom-4 right-4 z-50">
             <div className="bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg flex items-center space-x-2 animate-fade-in">
               <CheckIcon className="h-5 w-5" />
               <span className="font-medium">Share URL copied to clipboard!</span>
             </div>
           </div>
         )}
          </div>
        </div>
      </div>
    </div>
    </ErrorBoundary>
  );
};

export default PublicMeetingPage;