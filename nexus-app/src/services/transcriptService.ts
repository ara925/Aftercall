interface TranscriptSegment {
  id: string;
  text: string;
  speaker?: string;
  timestamp?: string;
  start_time?: number;
  end_time?: number;
}

interface PaginatedTranscriptResponse {
  success: boolean;
  data: {
    segments: TranscriptSegment[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
    search: string;
  };
}

export interface TranscriptFetchOptions {
  page?: number;
  limit?: number;
  search?: string;
  speaker?: string;
}

export const fetchPaginatedTranscript = async (
  token: string,
  options: TranscriptFetchOptions = {}
): Promise<PaginatedTranscriptResponse> => {
  const { page = 1, limit = 50, search = '', speaker = '' } = options;
  
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...(search && { search }),
    ...(speaker && { speaker })
  });
  
  const response = await fetch(`/api/public/meeting/${token}/transcript?${params}`);
  
  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Meeting not found or not publicly accessible');
    } else if (response.status === 410) {
      throw new Error('This link has expired');
    } else if (response.status === 403) {
      throw new Error('Access denied. This meeting link may have expired.');
    } else if (response.status >= 500) {
      throw new Error('Server error. Please try again later.');
    } else {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to fetch transcript segments');
    }
  }
  
  return response.json();
};

export type { TranscriptSegment, PaginatedTranscriptResponse };