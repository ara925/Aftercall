import OpenAI from 'openai';

let _openai: OpenAI | null = null;

function getOpenAI(): OpenAI {
  const apiKey = import.meta.env.VITE_OPENAI_API_KEY as string | undefined;
  if (!_openai) {
    if (!apiKey || apiKey.trim().length === 0) {
      throw new Error('OpenAI API key is not configured. Please set VITE_OPENAI_API_KEY in your .env or disable AI features in Settings.');
    }
    _openai = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
  }
  return _openai;
}

export interface TranscriptSegment {
  timestamp: string;
  speaker: string;
  text: string;
}

export interface GeneratedTask {
  title: string;
  description: string;
  assignee?: string;
  priority: 'low' | 'medium' | 'high';
  due_date?: string;
}

/**
 * Transcribe audio file using OpenAI Whisper API
 */
export async function transcribeAudio(audioFile: File): Promise<{text: string, segments?: any[]}> {
  try {
    const openai = getOpenAI();
    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
      response_format: 'verbose_json',
      timestamp_granularities: ['segment']
    });

    return {
      text: (transcription as any).text || '',
      segments: (transcription as any).segments
    };
  } catch (error) {
    console.error('Transcription error:', error);
    throw new Error('Failed to transcribe audio');
  }
}

/**
 * Generate tasks from transcript using OpenAI GPT
 */
export async function generateTasksFromTranscript(
  transcriptText: string,
  meetingTitle?: string,
  participants: string[] = [],
  options?: { jobDescriptions?: Record<string, string>; autoAssign?: boolean }
): Promise<GeneratedTask[]> {
  try {
    const openai = getOpenAI();
    // Build a readable roles summary for participants (only include provided participants)
    const rolesSummary = (() => {
      const jd = options?.jobDescriptions || {};
      const entries = participants
        .filter(p => !!p)
        .map(p => ({ email: p, role: jd[p] }))
        .filter(e => typeof e.role === 'string' && e.role.trim().length > 0)
        .map(e => `${e.email} - ${e.role}`);
      return entries.length > 0 ? entries.join('\n') : 'None provided';
    })();

    const autoAssignText = options?.autoAssign ? 'enabled' : 'disabled';

    const prompt = `
Analyze the following meeting transcript and extract actionable tasks. For each task, provide:
- A clear, specific title
- A detailed description
- Priority level (low, medium, high)
- Suggested assignee (if mentioned in transcript or can be inferred from roles)
- Suggested due date (if mentioned or can be inferred)

Meeting: ${meetingTitle}
Participants: ${participants.join(', ')}
Participant Roles (email - role):\n${rolesSummary}
Auto-assign setting: ${autoAssignText}

Transcript:
${transcriptText}

Please respond with a JSON array of tasks in this format:
[
  {
    "title": "Task title",
    "description": "Detailed description",
    "assignee": "participant_email_or_null",
    "priority": "low|medium|high",
    "due_date": "YYYY-MM-DD or null"
  }
]

Rules:
- Only include clear, actionable tasks. Ignore general discussion points.
- Use only participant emails from the provided Participants list for the assignee field.
- If auto-assign setting is disabled, set "assignee" to null for all tasks even if a person is implied.
- When auto-assign is enabled, prefer assigning tasks based on the most relevant role/responsibility. If uncertain, set assignee to null.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [
        {
          role: 'system',
          content: 'You are an AI assistant that extracts actionable tasks from meeting transcripts. Always respond with valid JSON.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 2000
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error('No response from OpenAI');
    }

    // Parse JSON response
    try {
      const tasks = JSON.parse(response) as GeneratedTask[];
      return tasks.filter(task => task.title && task.description);
    } catch (parseError) {
      console.error('Failed to parse tasks JSON:', parseError);
      // Fallback: extract tasks manually from response
      return extractTasksFromText(response);
    }
  } catch (error) {
    console.error('Task generation error:', error);
    throw new Error('Failed to generate tasks from transcript');
  }
}

/**
 * Convert transcript text to segments with speaker identification
 */
export async function identifySpeakers(
  transcriptText: string,
  participants: string[] = []
): Promise<TranscriptSegment[]> {
  try {
    const openai = getOpenAI();
    // First, split transcript into basic segments (by sentences or time)
    const sentences = transcriptText.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    // Create initial segments
    const initialSegments: TranscriptSegment[] = sentences.map((sentence, index) => ({
      timestamp: formatTimestamp(index * 10), // Rough 10-second intervals
      speaker: `Speaker ${(index % 3) + 1}`,
      text: sentence.trim()
    }));

    if (participants.length === 0) {
      return initialSegments;
    }

    const segmentText = initialSegments
      .map((segment, index) => `[${index}] ${segment.speaker}: ${segment.text}`)
      .join('\n');

    const prompt = `
Analyze this meeting transcript and identify which participant is speaking in each segment.

Participants: ${participants.join(', ')}

Transcript:
${segmentText}

Respond with a JSON array mapping segment indices to participant names:
[
  {"index": 0, "speaker": "participant_name"},
  {"index": 1, "speaker": "participant_name"}
]

Use the exact participant names provided. If uncertain, use the original speaker label.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'You are an AI assistant that identifies speakers in meeting transcripts. Always respond with valid JSON.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.1,
      max_tokens: 1000
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      return initialSegments;
    }

    const speakerMappings = JSON.parse(response) as Array<{index: number, speaker: string}>;
    
    // Apply speaker mappings
    const updatedTranscript = [...initialSegments];
    speakerMappings.forEach(mapping => {
      if (mapping.index < updatedTranscript.length) {
        updatedTranscript[mapping.index].speaker = mapping.speaker;
      }
    });

    return updatedTranscript;
  } catch (error) {
    console.error('Speaker identification error:', error);
    // Create fallback segments if error occurs
    const sentences = transcriptText.split(/[.!?]+/).filter(s => s.trim().length > 0);
    return sentences.map((sentence, index) => ({
      timestamp: formatTimestamp(index * 10),
      speaker: `Speaker ${(index % 3) + 1}`,
      text: sentence.trim()
    }));
  }
}

/**
 * Helper function to format timestamp from seconds
 */
function formatTimestamp(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Fallback function to extract tasks from text response
 */
function extractTasksFromText(text: string): GeneratedTask[] {
  const tasks: GeneratedTask[] = [];
  
  // Simple regex to find task-like patterns
  const taskPatterns = [
    /(?:task|action|todo|follow.?up):\s*(.+)/gi,
    /(?:need to|should|must|will)\s+(.+?)(?:\.|$)/gi
  ];

  taskPatterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const taskText = match[1]?.trim();
      if (taskText && taskText.length > 10) {
        tasks.push({
          title: taskText.substring(0, 100),
          description: taskText,
          priority: 'medium'
        });
      }
    }
  });

  return tasks.slice(0, 5); // Limit to 5 tasks
}