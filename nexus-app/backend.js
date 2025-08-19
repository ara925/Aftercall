import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import helmet from 'helmet';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false
}));

// Rate limiting for public endpoints
const publicApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    error: 'too_many_requests',
    error_description: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Stricter rate limiting for public meeting access
const publicMeetingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each IP to 50 requests per windowMs
  message: {
    error: 'too_many_requests',
    error_description: 'Too many meeting access requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Speed limiting for transcript endpoints
const transcriptSpeedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 20, // Allow 20 requests per 15 minutes at full speed
  delayMs: () => 500, // Add 500ms delay per request after delayAfter
  maxDelayMs: 5000, // Maximum delay of 5 seconds
  validate: { delayMs: false } // Disable warning
});

// Access analytics storage
const accessAnalytics = new Map(); // token -> { accessCount, lastAccess, ips: Set(), userAgents: Set() }

// Middleware to track access analytics
const trackAccess = (req, res, next) => {
  const token = req.params.token;
  const ip = req.ip || req.connection.remoteAddress;
  const userAgent = req.get('User-Agent') || 'unknown';
  
  if (token) {
    if (!accessAnalytics.has(token)) {
      accessAnalytics.set(token, {
        accessCount: 0,
        lastAccess: null,
        ips: new Set(),
        userAgents: new Set(),
        firstAccess: new Date().toISOString()
      });
    }
    
    const analytics = accessAnalytics.get(token);
    analytics.accessCount++;
    analytics.lastAccess = new Date().toISOString();
    analytics.ips.add(ip);
    analytics.userAgents.add(userAgent);
  }
  
  next();
};

// CORS middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174'],
  credentials: true
}));
// Handle malformed JSON early with a 400 response instead of 500
app.use(express.json({ 
  limit: '10mb',
  verify: (req, res, buf, encoding) => {
    try {
      JSON.parse(buf);
    } catch (e) {
      throw new SyntaxError('Malformed JSON in request body');
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Error handler for malformed JSON
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.message.includes('Malformed JSON')) {
    return res.status(400).json({
      error: 'invalid_json',
      error_description: 'Malformed JSON in request body'
    });
  }
  next(err);
});

// Create HTTP server and Socket.IO
const server = createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:5174', 'http://127.0.0.1:5174'],
    methods: ['GET', 'POST']
  }
});

// In-memory presence map { userId: socketId }
const presence = new Map();

// In-memory users store { userId: { username, avatar, status, customMessage, lastSeen } }
const onlineUsers = new Map();

// In-memory message reactions store { messageId: { emoji: { count, users: [] } } }
const messageReactions = new Map();

// In-memory storage for threads
const messageThreads = new Map(); // threadId (messageId) -> { messages: [], participants: Set() }
const threadMetadata = new Map(); // messageId -> { threadCount, lastThreadReply }
const messages = new Map(); // Store all messages
const messageDeliveryStatus = new Map(); // Track delivery status
const userReadReceipts = new Map(); // Track read receipts per user

io.on('connection', (socket) => {
  // Identify user (in a real app, validate from auth token)
  const { userId, username } = socket.handshake.query;
  if (userId && typeof userId === 'string') {
    presence.set(userId, socket.id);
    onlineUsers.set(userId, {
      username: username || `User ${userId}`,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(username || userId)}&background=random`,
      status: 'available',
      customMessage: '',
      lastSeen: Date.now()
    });
    io.emit('presence:update', Array.from(presence.keys()));
    io.emit('users:online', Array.from(onlineUsers.entries()).map(([id, user]) => ({ id, ...user })));
  }

  socket.on('join', ({ conversationId }) => {
    if (!conversationId) return;
    socket.join(`conversation:${conversationId}`);
    socket.emit('joined', { conversationId });
  });

  socket.on('leave', ({ conversationId }) => {
    if (!conversationId) return;
    socket.leave(`conversation:${conversationId}`);
  });

  socket.on('message:send', ({ conversationId, message, mentions }) => {
    if (!conversationId || !message) return;
    const messageId = Date.now().toString();
    const payload = { 
      id: messageId, 
      conversationId, 
      message, 
      ts: Date.now(), 
      senderId: userId,
      mentions: mentions || [],
      edited: false,
      editedAt: null
    };
    
    // Store message
    messages.set(messageId, payload);
    
    // Initialize delivery status
    messageDeliveryStatus.set(messageId, {
      sent: Date.now(),
      delivered: null,
      read: new Set()
    });
    
    io.to(`conversation:${conversationId}`).emit('message:new', payload);
    
    // Send delivery confirmation to sender
    socket.emit('message:delivered', { messageId, deliveredAt: Date.now() });
  });

  socket.on('typing', ({ conversationId, typing }) => {
    if (!conversationId) return;
    socket.to(`conversation:${conversationId}`).emit('typing', { conversationId, userId, typing: !!typing });
  });

  socket.on('read:receipt', ({ conversationId, messageId }) => {
    if (!conversationId || !messageId) return;
    
    // Update delivery status
    if (messageDeliveryStatus.has(messageId)) {
      const status = messageDeliveryStatus.get(messageId);
      status.read.add(userId);
      messageDeliveryStatus.set(messageId, status);
    }
    
    socket.to(`conversation:${conversationId}`).emit('read:receipt', { conversationId, messageId, userId, readAt: Date.now() });
  });

  // Message editing
  socket.on('message:edit', ({ messageId, newMessage }) => {
    if (!messageId || !newMessage) return;
    
    const message = messages.get(messageId);
    if (!message || message.senderId !== userId) return; // Only sender can edit
    
    message.message = newMessage;
    message.edited = true;
    message.editedAt = Date.now();
    messages.set(messageId, message);
    
    io.to(`conversation:${message.conversationId}`).emit('message:edited', {
      messageId,
      newMessage,
      editedAt: message.editedAt
    });
  });

  // Message deletion
  socket.on('message:delete', ({ messageId }) => {
    if (!messageId) return;
    
    const message = messages.get(messageId);
    if (!message || message.senderId !== userId) return; // Only sender can delete
    
    messages.delete(messageId);
    messageDeliveryStatus.delete(messageId);
    messageReactions.delete(messageId);
    
    io.to(`conversation:${message.conversationId}`).emit('message:deleted', { messageId });
  });

  // Mark conversation as unread
  socket.on('conversation:mark-unread', ({ conversationId, messageId }) => {
    if (!conversationId) return;
    
    if (!userReadReceipts.has(userId)) {
      userReadReceipts.set(userId, new Map());
    }
    
    const userReceipts = userReadReceipts.get(userId);
    userReceipts.set(conversationId, messageId || null);
    
    socket.emit('conversation:unread-updated', { conversationId, lastReadMessageId: messageId });
  });

  // Reaction events
  socket.on('reaction:add', ({ conversationId, messageId, emoji, userId: reactionUserId }) => {
    if (!conversationId || !messageId || !emoji) return;
    
    const actualUserId = reactionUserId || userId;
    if (!messageReactions.has(messageId)) {
      messageReactions.set(messageId, {});
    }
    
    const reactions = messageReactions.get(messageId);
    if (!reactions[emoji]) {
      reactions[emoji] = { count: 0, users: [] };
    }
    
    // Add user if not already reacted
    if (!reactions[emoji].users.includes(actualUserId)) {
      reactions[emoji].users.push(actualUserId);
      reactions[emoji].count = reactions[emoji].users.length;
    }
    
    io.to(`conversation:${conversationId}`).emit('reaction:updated', { 
      messageId, 
      reactions 
    });
  });

  socket.on('reaction:remove', ({ conversationId, messageId, emoji, userId: reactionUserId }) => {
    if (!conversationId || !messageId || !emoji) return;
    
    const actualUserId = reactionUserId || userId;
    const reactions = messageReactions.get(messageId);
    if (!reactions || !reactions[emoji]) return;
    
    // Remove user from reaction
    const userIndex = reactions[emoji].users.indexOf(actualUserId);
    if (userIndex > -1) {
      reactions[emoji].users.splice(userIndex, 1);
      reactions[emoji].count = reactions[emoji].users.length;
      
      // Remove emoji if no users left
      if (reactions[emoji].count === 0) {
        delete reactions[emoji];
      }
    }
    
    io.to(`conversation:${conversationId}`).emit('reaction:updated', { 
      messageId, 
      reactions 
    });
  });

  // Thread events
  socket.on('thread:join', ({ conversationId, threadId }) => {
    socket.join(`thread:${threadId}`);
    
    // Initialize thread if it doesn't exist
    if (!messageThreads.has(threadId)) {
      messageThreads.set(threadId, { messages: [], participants: new Set() });
    }
    
    const thread = messageThreads.get(threadId);
    thread.participants.add(userId);
    
    // Send existing thread messages
    socket.emit('thread:messages', { threadId, messages: thread.messages });
  });

  socket.on('thread:leave', ({ conversationId, threadId }) => {
    socket.leave(`thread:${threadId}`);
    
    const thread = messageThreads.get(threadId);
    if (thread) {
      thread.participants.delete(userId);
    }
  });

  socket.on('thread:send', ({ conversationId, threadId, message, mentions }) => {
    const threadMessage = {
      id: Date.now().toString(),
      message,
      senderId: userId,
      ts: Date.now(),
      threadId,
      mentions: mentions || []
    };
    
    // Add to thread
    if (!messageThreads.has(threadId)) {
      messageThreads.set(threadId, { messages: [], participants: new Set() });
    }
    
    const thread = messageThreads.get(threadId);
    thread.messages.push(threadMessage);
    
    // Update thread metadata
    const metadata = threadMetadata.get(threadId) || { threadCount: 0, lastThreadReply: null };
    metadata.threadCount = thread.messages.length;
    metadata.lastThreadReply = Date.now();
    threadMetadata.set(threadId, metadata);
    
    // Emit to thread participants
    io.to(`thread:${threadId}`).emit('thread:message', { threadId, message: threadMessage });
    
    // Emit thread update to conversation
    io.to(`conversation:${conversationId}`).emit('thread:updated', { 
      messageId: threadId, 
      threadCount: metadata.threadCount,
      lastThreadReply: metadata.lastThreadReply
    });
  });

  // WebRTC signaling events
  socket.on('webrtc:offer', ({ conversationId, offer, to }) => {
    if (to && presence.has(to)) {
      io.to(presence.get(to)).emit('webrtc:offer', { from: userId, offer, conversationId });
    } else if (conversationId) {
      socket.to(`conversation:${conversationId}`).emit('webrtc:offer', { from: userId, offer, conversationId });
    }
  });

  socket.on('webrtc:answer', ({ conversationId, answer, to }) => {
    if (to && presence.has(to)) {
      io.to(presence.get(to)).emit('webrtc:answer', { from: userId, answer, conversationId });
    } else if (conversationId) {
      socket.to(`conversation:${conversationId}`).emit('webrtc:answer', { from: userId, answer, conversationId });
    }
  });

  socket.on('webrtc:ice-candidate', ({ conversationId, candidate, to }) => {
    if (to && presence.has(to)) {
      io.to(presence.get(to)).emit('webrtc:ice-candidate', { from: userId, candidate, conversationId });
    } else if (conversationId) {
      socket.to(`conversation:${conversationId}`).emit('webrtc:ice-candidate', { from: userId, candidate, conversationId });
    }
  });

  // Status update handler
  socket.on('status:update', ({ status, customMessage }) => {
    if (userId && onlineUsers.has(userId)) {
      const user = onlineUsers.get(userId);
      user.status = status || 'available';
      user.customMessage = customMessage || '';
      user.lastSeen = Date.now();
      onlineUsers.set(userId, user);
      
      // Broadcast updated user status to all clients
      io.emit('users:online', Array.from(onlineUsers.entries()).map(([id, user]) => ({ id, ...user })));
      io.emit('status:updated', { userId, status: user.status, customMessage: user.customMessage });
    }
  });

  socket.on('disconnect', () => {
    if (userId && presence.get(userId) === socket.id) {
      presence.delete(userId);
      
      // Set user as offline instead of removing them
      if (onlineUsers.has(userId)) {
        const user = onlineUsers.get(userId);
        user.status = 'offline';
        user.lastSeen = Date.now();
        onlineUsers.set(userId, user);
      }
      
      io.emit('presence:update', Array.from(presence.keys()));
      io.emit('users:online', Array.from(onlineUsers.entries()).map(([id, user]) => ({ id, ...user })));
    }
  });
});

// Google OAuth configuration (server-side only)
const GOOGLE_CONFIG = {
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5173/auth/google/callback'
};

// Supabase configuration for backend
import { createClient } from '@supabase/supabase-js';
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let supabase = null;
if (supabaseUrl && supabaseServiceKey) {
  supabase = createClient(supabaseUrl, supabaseServiceKey);
} else {
  console.warn('Missing Supabase configuration for backend services');
}

// Validate configuration
if (!GOOGLE_CONFIG.clientId || !GOOGLE_CONFIG.clientSecret) {
  console.warn('Missing Google OAuth configuration; OAuth endpoints will be disabled');
  console.error('Please ensure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set in your .env file');
  // Do not exit the process; other endpoints can still function
}

/**
 * Exchange authorization code for access token
 * This endpoint keeps the client secret secure on the server
 */
app.post('/api/auth/google/token', async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({
        error: 'authorization_code_required',
        error_description: 'Authorization code is required'
      });
    }

    // Exchange code for tokens using Google's token endpoint
    const tokenUrl = 'https://oauth2.googleapis.com/token';
    const params = new URLSearchParams({
      client_id: GOOGLE_CONFIG.clientId,
      client_secret: GOOGLE_CONFIG.clientSecret,
      code: code,
      grant_type: 'authorization_code',
      redirect_uri: GOOGLE_CONFIG.redirectUri
    });

    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString()
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Google token exchange error:', data);
      return res.status(400).json({
        error: data.error || 'token_exchange_failed',
        error_description: data.error_description || 'Failed to exchange authorization code for access token'
      });
    }

    // Return tokens to frontend (excluding refresh token for security)
    res.json({
      access_token: data.access_token,
      token_type: data.token_type || 'Bearer',
      expires_in: data.expires_in || 3600,
      scope: data.scope
    });

  } catch (error) {
    console.error('Token exchange error:', error);
    res.status(500).json({
      error: 'internal_server_error',
      error_description: 'An internal server error occurred'
    });
  }
});

/**
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'nexus-oauth-backend'
  });
});

/**
 * Get Google OAuth URL (optional endpoint for consistency)
 */
app.get('/api/auth/google/url', (req, res) => {
  const scopes = 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events';
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(GOOGLE_CONFIG.clientId)}&` +
    `redirect_uri=${encodeURIComponent(GOOGLE_CONFIG.redirectUri)}&` +
    `scope=${encodeURIComponent(scopes)}&` +
    `response_type=code&` +
    `access_type=offline&` +
    `include_granted_scopes=true&` +
    `prompt=consent`;

  res.json({ authUrl });
});

// Public meeting access endpoint with security middleware
app.get('/api/public/meeting/:token', publicMeetingLimiter, trackAccess, async (req, res) => {
  try {
    const { token } = req.params;
    
    if (!supabase) {
      return res.status(404).json({ error: 'Meeting not found or not publicly accessible' });
    }
    
    // Fetch public meeting data
    const { data: meeting, error } = await supabase
      .from('meetings')
      .select('id, title, description, date, time, participants, transcript, transcript_segments, recording_url, is_public, expires_at')
      .eq('public_link_token', token)
      .eq('is_public', true)
      .single();
    
    if (error || !meeting) {
      return res.status(404).json({ error: 'Meeting not found or not publicly accessible' });
    }
    
    // Check if link has expired
    if (meeting.expires_at && new Date(meeting.expires_at) < new Date()) {
      return res.status(410).json({ error: 'This link has expired' });
    }
    
    res.json({ 
      success: true, 
      meeting: {
        ...meeting,
        // Remove sensitive fields for public access
        public_link_token: undefined
      }
    });
  } catch (error) {
    console.error('Error fetching public meeting:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Paginated transcript segments endpoint with security middleware
app.get('/api/public/meeting/:token/transcript', publicApiLimiter, transcriptSpeedLimiter, trackAccess, async (req, res) => {
  try {
    const { token } = req.params;
    const { page = 1, limit = 50, search = '' } = req.query;
    
    if (!supabase) {
      return res.status(404).json({ error: 'Meeting not found or not publicly accessible' });
    }
    
    // First verify the meeting exists and is public
    const { data: meeting, error: meetingError } = await supabase
      .from('meetings')
      .select('id, expires_at')
      .eq('public_link_token', token)
      .eq('is_public', true)
      .single();
    
    if (meetingError || !meeting) {
      return res.status(404).json({ error: 'Meeting not found or not publicly accessible' });
    }
    
    // Check if link has expired
    if (meeting.expires_at && new Date(meeting.expires_at) < new Date()) {
      return res.status(410).json({ error: 'This link has expired' });
    }
    
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit))); // Cap at 100 segments per page
    const offset = (pageNum - 1) * limitNum;
    
    // Build query for transcript segments
    let query = supabase
      .from('transcript_segments')
      .select('id, text, speaker, timestamp, start_time, end_time', { count: 'exact' })
      .eq('meeting_id', meeting.id)
      .order('start_time', { ascending: true });
    
    // Add search filter if provided
    if (search && search.trim()) {
      query = query.ilike('text', `%${search.trim()}%`);
    }
    
    // Apply pagination
    query = query.range(offset, offset + limitNum - 1);
    
    const { data: segments, error: segmentsError, count } = await query;
    
    if (segmentsError) {
      console.error('Error fetching transcript segments:', segmentsError);
      return res.status(500).json({ error: 'Failed to fetch transcript segments' });
    }
    
    const totalPages = Math.ceil((count || 0) / limitNum);
    
    res.json({
      success: true,
      data: {
        segments: segments || [],
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: count || 0,
          totalPages,
          hasNext: pageNum < totalPages,
          hasPrev: pageNum > 1
        },
        search: search || ''
      }
    });
  } catch (error) {
    console.error('Error fetching paginated transcript segments:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Access analytics endpoint for administrators
app.get('/api/admin/analytics/access', async (req, res) => {
  try {
    // In a real application, you would verify admin authentication here
    // For now, we'll return the analytics data
    
    const analytics = Array.from(accessAnalytics.entries()).map(([token, data]) => ({
      token: token.substring(0, 8) + '...', // Partially hide token for security
      accessCount: data.accessCount,
      firstAccess: data.firstAccess,
      lastAccess: data.lastAccess,
      uniqueIPs: data.ips.size,
      uniqueUserAgents: data.userAgents.size,
      topIPs: Array.from(data.ips).slice(0, 5), // Show top 5 IPs
      topUserAgents: Array.from(data.userAgents).slice(0, 3) // Show top 3 user agents
    }));
    
    const summary = {
      totalTokens: accessAnalytics.size,
      totalAccesses: Array.from(accessAnalytics.values()).reduce((sum, data) => sum + data.accessCount, 0),
      uniqueIPs: new Set(Array.from(accessAnalytics.values()).flatMap(data => Array.from(data.ips))).size,
      activeInLast24h: Array.from(accessAnalytics.values()).filter(data => 
        data.lastAccess && new Date(data.lastAccess) > new Date(Date.now() - 24 * 60 * 60 * 1000)
      ).length
    };
    
    res.json({
      success: true,
      summary,
      analytics: analytics.sort((a, b) => b.accessCount - a.accessCount) // Sort by access count
    });
  } catch (error) {
    console.error('Error fetching access analytics:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'internal_server_error',
    error_description: 'An unexpected error occurred'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'not_found',
    error_description: 'The requested endpoint was not found'
  });
});

server.listen(PORT, () => {
  console.log(`🚀 Nexus OAuth + Realtime Backend running on port ${PORT}`);
  console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔐 Google OAuth endpoint: http://localhost:${PORT}/api/auth/google/token`);
});