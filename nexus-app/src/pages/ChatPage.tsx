import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { io, Socket } from 'socket.io-client';
import type { ChatMessage, MessageAttachment } from '../types';
import SimplePeer from 'simple-peer';
import 'webrtc-adapter';
import RichTextEditor from '../components/RichTextEditor';
import StatusSelector, { type UserStatus } from '../components/StatusSelector';
import UserPresenceIndicator from '../components/UserPresenceIndicator';
import MessageActions from '../components/MessageActions';
import DeliveryStatus from '../components/DeliveryStatus';
import MessageSearch from '../components/MessageSearch';
import AttachmentUpload from '../components/AttachmentUpload';
import FilePreview from '../components/FilePreview';
import { 
  PaperAirplaneIcon, 
  VideoCameraIcon, 
  PhoneIcon, 
  MicrophoneIcon, 
  XMarkIcon, 
  FaceSmileIcon, 
  PaperClipIcon, 
  MagnifyingGlassIcon,
  EllipsisHorizontalIcon,
  ChatBubbleLeftRightIcon
} from '@heroicons/react/24/outline';

interface ChatPageProps {
  user: User;
}



const ChatPage: React.FC<ChatPageProps> = ({ user }) => {
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<string[]>([]);
  const [conversationId, setConversationId] = useState<string>('general');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);

  const [calleeId, setCalleeId] = useState('');
  const [inCall, setInCall] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showCallPanel, setShowCallPanel] = useState(false);
  const [showThreadPanel, setShowThreadPanel] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChatMessage[]>([]);
  const [threadInput, setThreadInput] = useState('');
  
  // Mentions state
  const [onlineUsers, setOnlineUsers] = useState<any[]>([]);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionPosition, setMentionPosition] = useState(0);
  const [useRichText, setUseRichText] = useState(false);
  
  // Status state
  const [currentUserStatus, setCurrentUserStatus] = useState<UserStatus>('available');
  const [currentUserMessage, setCurrentUserMessage] = useState('');
  
  // Edit message state
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  
  // Attachment state
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [showAttachmentUpload, setShowAttachmentUpload] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const socketRef = useRef<Socket | null>(null);
  const peerRef = useRef<any | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const backendUrl = useMemo(() => {
    const url = (import.meta as any).env?.VITE_BACKEND_URL || 'http://localhost:3001';
    return url.replace(/\/$/, '');
  }, []);

  useEffect(() => {
    const s = io(backendUrl, {
      transports: ['websocket'],
      query: {
        userId: (user as any).id || user.email || 'anonymous',
        username: (user as any).user_metadata?.full_name || user.email?.split('@')[0] || 'Anonymous',
      },
    });

    socketRef.current = s;

    s.on('connect', () => {
      setConnected(true);
      s.emit('join', { conversationId });
    });

    s.on('disconnect', () => setConnected(false));
    s.on('joined', ({ conversationId: joinedId }: { conversationId: string }) => {
      if (joinedId === conversationId) {
        // Optionally load history from DB in the future
      }
    });

    s.on('message:new', (msg: ChatMessage) => {
      setMessages((prev) => {
        // Remove any temporary message and add the real one
        const filtered = prev.filter(m => !m.id.startsWith('temp-'));
        return [...filtered, msg];
      });
    });

    s.on('typing', ({ userId, typing }: { userId: string; typing: boolean }) => {
      setTypingUsers((prev) => {
        const set = new Set(prev);
        if (typing) set.add(userId); else set.delete(userId);
        return Array.from(set);
      });
    });

    s.on('presence:update', (onlineIds: string[]) => {
      setPresence(onlineIds);
    });

    s.on('reaction:updated', ({ messageId, reactions }: { messageId: string; reactions: any }) => {
      setMessages((prev) => 
        prev.map(msg => 
          msg.id === messageId 
            ? { ...msg, reactions }
            : msg
        )
      );
    });

    s.on('thread:updated', ({ parentId, threadCount, lastThreadReply }: { parentId: string; threadCount: number; lastThreadReply: number }) => {
      setMessages((prev) => 
        prev.map(msg => 
          msg.id === parentId 
            ? { ...msg, threadCount, lastThreadReply }
            : msg
        )
      );
    });

    s.on('thread:message', (threadMessage: ChatMessage) => {
      if (threadMessage.threadId === activeThreadId) {
        setThreadMessages((prev) => [...prev, threadMessage]);
      }
    });

    s.on('thread:messages', ({ threadId, messages: threadMsgs }: { threadId: string; messages: ChatMessage[] }) => {
      if (threadId === activeThreadId) {
        setThreadMessages(threadMsgs);
      }
    });

    // Listen for online users updates
    s.on('users:online', (users: any[]) => {
      setOnlineUsers(users);
    });
    
    s.on('status:updated', ({ userId, status, customMessage }: any) => {
      setOnlineUsers(prev => prev.map(user => 
        user.id === userId 
          ? { ...user, status, customMessage }
          : user
      ));
    });

    s.on('message:edited', ({ messageId, newText, editedAt }: { messageId: string; newText: string; editedAt: number }) => {
      setMessages(prev => prev.map(msg => 
        msg.id === messageId 
          ? { ...msg, message: newText, edited: true, editedAt }
          : msg
      ));
    });

    s.on('message:deleted', ({ messageId }: { messageId: string }) => {
      setMessages(prev => prev.filter(msg => msg.id !== messageId));
    });

    s.on('message:delivered', ({ messageId }: { messageId: string }) => {
      setMessages(prev => prev.map(msg => 
        msg.id === messageId 
          ? { ...msg, deliveryStatus: 'delivered' }
          : msg
      ));
    });

    s.on('message:read', ({ messageId, userId, readAt }: { messageId: string; userId: string; readAt: number }) => {
      setMessages(prev => prev.map(msg => {
        if (msg.id === messageId) {
          const readBy = msg.readBy ? [...msg.readBy] : [];
          if (!readBy.includes(userId)) {
            readBy.push(userId);
          }
          const readAtMap = { ...(msg.readAt || {}), [userId]: readAt };
          return {
            ...msg,
            deliveryStatus: 'read' as const,
            readBy,
            readAt: readAtMap
          };
        }
        return msg;
      }));
    });

    return () => {
      try {
        s.emit('leave', { conversationId });
      } catch {}
      s.disconnect();
      socketRef.current = null;
    };
  }, [backendUrl, conversationId, (user as any).id, user.email]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Mention handling functions - moved before they are used
  const detectMentions = useCallback((text: string): string[] => {
    const mentionRegex = /@([a-zA-Z0-9._-]+)/g;
    const mentions: string[] = [];
    let match;
    while ((match = mentionRegex.exec(text)) !== null) {
      mentions.push(match[1]);
    }
    return mentions;
  }, []);

  const sendMessage = useCallback(() => {
    const text = input.trim();
    if ((!text && attachments.length === 0) || !socketRef.current) return;
    
    const mentions = detectMentions(text);
    const tempMessage: ChatMessage = {
      id: `temp-${Date.now()}`,
      message: text,
      senderId: (user as any).id || user.email || 'anonymous',
      ts: Date.now(),
      deliveryStatus: 'sending',
      mentions: mentions.length > 0 ? mentions : undefined,
      attachments: attachments.length > 0 ? attachments : undefined
    };
    
    // Add temporary message with sending status
    setMessages(prev => [...prev, tempMessage]);
    
    socketRef.current.emit('message', { 
      conversationId, 
      message: text,
      mentions: mentions.length > 0 ? mentions : undefined,
      attachments: attachments.length > 0 ? attachments : undefined
    });
    setInput('');
    setAttachments([]);
  }, [conversationId, input, attachments, detectMentions, user]);

  const sendThreadMessage = useCallback(() => {
    const text = threadInput.trim();
    if (!text || !socketRef.current || !activeThreadId) return;
    
    const mentions = detectMentions(text);
    socketRef.current.emit('thread:send', { 
      conversationId, 
      threadId: activeThreadId, 
      message: text,
      mentions: mentions.length > 0 ? mentions : undefined
    });
    setThreadInput('');
  }, [conversationId, threadInput, activeThreadId, detectMentions]);

  const handleAttachmentsChange = useCallback((newAttachments: MessageAttachment[]) => {
    setAttachments(newAttachments);
  }, []);

  const removeAttachment = useCallback((attachmentId: string) => {
    setAttachments(prev => prev.filter(att => att.id !== attachmentId));
  }, []);

  // Drag and drop handlers
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const files = Array.from(e.dataTransfer.files);
      handleAttachmentsChange(files);
    }
  }, []);

  const handleInputChange = (v: string) => {
    setInput(v);
    if (!socketRef.current) return;
    if (!isTyping) {
      setIsTyping(true);
      socketRef.current.emit('typing', { conversationId, typing: true });
    }
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      setIsTyping(false);
      socketRef.current?.emit('typing', { conversationId, typing: false });
    }, 1200);
  };

  const addReaction = useCallback((messageId: string, emoji: string) => {
    if (!socketRef.current) return;
    const userId = (user as any).id || user.email || 'anonymous';
    socketRef.current.emit('reaction:add', { 
      conversationId, 
      messageId, 
      emoji, 
      userId 
    });
  }, [conversationId, user]);

  const removeReaction = useCallback((messageId: string, emoji: string) => {
    if (!socketRef.current) return;
    const userId = (user as any).id || user.email || 'anonymous';
    socketRef.current.emit('reaction:remove', { 
      conversationId, 
      messageId, 
      emoji, 
      userId 
    });
  }, [conversationId, user]);

  const toggleReaction = useCallback((messageId: string, emoji: string) => {
    const message = messages.find(m => m.id === messageId);
    const userId = (user as any).id || user.email || 'anonymous';
    const hasReacted = message?.reactions?.[emoji]?.users.includes(userId);
    
    if (hasReacted) {
      removeReaction(messageId, emoji);
    } else {
      addReaction(messageId, emoji);
    }
  }, [messages, user, addReaction, removeReaction]);

  // Mention picker component
  const MentionPicker: React.FC<{ onSelect: (username: string) => void }> = ({ onSelect }) => {
    const filteredUsers = onlineUsers.filter(user => 
      user.id && user.id.toLowerCase().includes(mentionQuery.toLowerCase())
    );

    if (filteredUsers.length === 0) return null;

    return (
      <div className="absolute bottom-full left-0 mb-1 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-20 min-w-48">
        {filteredUsers.slice(0, 5).map((user) => (
          <button
            key={user.id}
            onClick={() => onSelect(user.id)}
            className="w-full px-3 py-2 text-left hover:bg-gray-100 flex items-center space-x-2"
          >
            <div className="w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center text-white text-xs font-medium">
              {user.id.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm">{user.id}</span>
          </button>
        ))}
      </div>
    );
  };

  // Function to render message text with highlighted mentions
  const renderMessageWithMentions = useCallback((text: string) => {
    const mentionRegex = /@([a-zA-Z0-9._-]+)/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = mentionRegex.exec(text)) !== null) {
      // Add text before mention
      if (match.index > lastIndex) {
        parts.push(text.slice(lastIndex, match.index));
      }
      
      // Add highlighted mention
      const mentionedUser = match[1];
      const isCurrentUser = mentionedUser === ((user as any).id || user.email || 'anonymous');
      parts.push(
        <span 
          key={match.index}
          className={`font-medium px-1 rounded ${
            isCurrentUser 
              ? 'bg-primary-100 text-primary-800' 
              : 'bg-blue-100 text-blue-800'
          }`}
        >
          @{mentionedUser}
        </span>
      );
      
      lastIndex = match.index + match[0].length;
    }
    
    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(text.slice(lastIndex));
    }
    
    return parts.length > 1 ? parts : text;
  }, [user]);

  const startThread = useCallback((messageId: string) => {
    setActiveThreadId(messageId);
    setShowThreadPanel(true);
    if (socketRef.current) {
      socketRef.current.emit('thread:join', { conversationId, threadId: messageId });
    }
  }, [conversationId]);

   const handleMarkAsUnread = useCallback(() => {
     if (!socketRef.current) return;
     
     socketRef.current.emit('conversation:mark-unread', {
       conversationId
     });
   }, [conversationId]);



  const closeThread = useCallback(() => {
    setShowThreadPanel(false);
    setActiveThreadId(null);
    setThreadMessages([]);
    if (socketRef.current && activeThreadId) {
      socketRef.current.emit('thread:leave', { conversationId, threadId: activeThreadId });
    }
  }, [conversationId, activeThreadId]);

  // Mention handling functions

  const handleMentionInputChange = useCallback((value: string, isThread = false) => {
    if (isThread) {
      setThreadInput(value);
    } else {
      setInput(value);
    }

    // Check for @ mentions
    const cursorPos = isThread ? threadInput.length : input.length;
    const textBeforeCursor = value.slice(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf('@');
    
    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
      if (!textAfterAt.includes(' ') && textAfterAt.length <= 20) {
        setMentionQuery(textAfterAt);
        setMentionPosition(lastAtIndex);
        setShowMentionPicker(true);
        return;
      }
    }
    
    setShowMentionPicker(false);
  }, [input, threadInput]);

  const insertMention = useCallback((username: string, isThread = false) => {
    const currentInput = isThread ? threadInput : input;
    const beforeMention = currentInput.slice(0, mentionPosition);
    const afterMention = currentInput.slice(mentionPosition + mentionQuery.length + 1);
    const newValue = `${beforeMention}@${username} ${afterMention}`;
    
    if (isThread) {
      setThreadInput(newValue);
    } else {
      setInput(newValue);
    }
    
    setShowMentionPicker(false);
    setMentionQuery('');
  }, [mentionPosition, mentionQuery, input, threadInput]);

  const handleStatusUpdate = (status: UserStatus, customMessage?: string) => {
    setCurrentUserStatus(status);
    setCurrentUserMessage(customMessage || '');
    
    if (socketRef.current) {
      socketRef.current.emit('status:update', { status, customMessage });
    }
  };

  const handleEditMessage = useCallback((messageId: string, currentText: string) => {
    setEditingMessageId(messageId);
    setEditingText(currentText);
  }, []);

  const handleSaveEdit = useCallback(() => {
    if (!editingMessageId || !editingText.trim() || !socketRef.current) return;
    
    socketRef.current.emit('message:edit', {
      conversationId,
      messageId: editingMessageId,
      newText: editingText.trim()
    });
    
    setEditingMessageId(null);
    setEditingText('');
  }, [conversationId, editingMessageId, editingText]);

  const handleCancelEdit = useCallback(() => {
    setEditingMessageId(null);
    setEditingText('');
  }, []);

  const handleDeleteMessage = useCallback((messageId: string) => {
    if (!socketRef.current) return;
    
    if (confirm('Are you sure you want to delete this message?')) {
      socketRef.current.emit('message:delete', {
        conversationId,
        messageId
      });
    }
  }, [conversationId]);

  const formatTime = useCallback((ts?: number) => {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, []);

  const initialFor = (id?: string | null) => (id?.trim()?.charAt(0)?.toUpperCase() || 'U');

  const groupsByDay = useMemo(() => {
    type SenderGroup = { senderId?: string | null; items: ChatMessage[] };
    type DayGroup = { day: Date; groups: SenderGroup[] };

    const res: DayGroup[] = [];
    const byDayKey = (ts: number) => {
      const d = new Date(ts || Date.now());
      return new Date(d.getFullYear(), d.getMonth(), d.getDate());
    };

    let currentDay: DayGroup | null = null;
    messages.forEach((m) => {
      const day = byDayKey(m.ts);
      const dayKey = day.getTime();
      if (!currentDay || currentDay.day.getTime() !== dayKey) {
        currentDay = { day, groups: [] };
        res.push(currentDay);
      }
      const last = currentDay.groups[currentDay.groups.length - 1];
      if (last && last.senderId === m.senderId) {
        last.items.push(m);
      } else {
        currentDay.groups.push({ senderId: m.senderId, items: [m] });
      }
    });
    return res;
  }, [messages]);

  const formatDayLabel = useCallback((day: Date) => {
    const today = new Date();
    const dayOnly = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
    const todayOnly = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const diffDays = Math.floor((todayOnly - dayOnly) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    return day.toLocaleDateString();
  }, []);

  const typingBadge = typingUsers.filter((id) => id !== ((user as any).id || user.email)).slice(0, 3);

  // Common emoji reactions
  const commonEmojis = ['👍', '❤️', '😂', '😮', '😢', '😡'];

  const ReactionBar: React.FC<{ message: ChatMessage }> = ({ message }) => {
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const userId = (user as any).id || user.email || 'anonymous';

    return (
      <div className="flex items-center gap-2 mt-1">
        {/* Reply button */}
        <button
          onClick={() => startThread(message.id)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          title="Reply in thread"
        >
          <ChatBubbleLeftRightIcon className="h-4 w-4" />
          <span>Reply</span>
        </button>

        {/* Thread count */}
        {message.threadCount && message.threadCount > 0 && (
          <button
            onClick={() => startThread(message.id)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-primary-600 hover:text-primary-700 hover:bg-primary-50 transition-colors"
            title="View thread"
          >
            <span>{message.threadCount} {message.threadCount === 1 ? 'reply' : 'replies'}</span>
            {message.lastThreadReply && (
              <span className="text-gray-400">• {formatTime(message.lastThreadReply)}</span>
            )}
          </button>
        )}
        
        {/* Existing reactions */}
        {message.reactions && Object.entries(message.reactions).map(([emoji, data]) => {
          const hasReacted = data.users.includes(userId);
          return (
            <button
              key={emoji}
              onClick={() => toggleReaction(message.id, emoji)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs border transition-colors ${
                hasReacted 
                  ? 'bg-primary-50 border-primary-200 text-primary-700' 
                  : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
              }`}
              title={`${data.users.join(', ')} reacted with ${emoji}`}
            >
              <span>{emoji}</span>
              <span className="font-medium">{data.count}</span>
            </button>
          );
        })}
        
        {/* Add reaction button */}
        <div className="relative">
          <button
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="inline-flex items-center justify-center w-6 h-6 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
            title="Add reaction"
          >
            <FaceSmileIcon className="h-4 w-4" />
          </button>
          
          {/* Emoji picker */}
          {showEmojiPicker && (
            <div className="absolute bottom-full left-0 mb-1 bg-white border border-gray-200 rounded-lg shadow-lg p-2 flex gap-1 z-10">
              {commonEmojis.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => {
                    toggleReaction(message.id, emoji);
                    setShowEmojiPicker(false);
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded hover:bg-gray-100 transition-colors"
                  title={`React with ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex bg-white">
      {/* Left Panel - Teams-style channel list */}
      <div className="w-72 border-r border-gray-200 flex flex-col bg-gray-50">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900">Conversations</h2>
        </div>
        
        <div className="flex-1 overflow-y-auto">
          <div className="p-2 space-y-1">
            <button
              className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium ${
                conversationId === 'general' 
                  ? 'bg-primary-50 text-primary-600 border-r-2 border-primary-600' 
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
              onClick={() => setConversationId('general')}
            >
              # General
            </button>
          </div>
        </div>
        
        <div className="p-3 border-t border-gray-200">
          <div className="text-xs font-medium text-gray-700 mb-2">
            Online ({onlineUsers.filter(u => u.status !== 'offline').length})
          </div>
          <div className="space-y-1">
            {onlineUsers
              .filter(user => user.status !== 'offline')
              .map(user => (
                <div key={user.id} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-50">
                  <UserPresenceIndicator 
                    status={user.status || 'available'} 
                    size="sm" 
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-gray-900 truncate">
                      {user.id}
                    </div>
                    {user.customMessage && (
                      <div className="text-xs text-gray-500 truncate">
                        {user.customMessage}
                      </div>
                    )}
                  </div>
                </div>
              ))
            }
          </div>
        </div>
      </div>

      {/* Center Panel - Chat Thread */}
      <div className={`flex-1 flex flex-col ${showSearch ? 'max-w-3xl' : ''}`}>
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="text-lg font-semibold text-gray-900"># {conversationId}</h1>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <span className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
                {typingBadge.length > 0 && <span>{typingBadge.join(', ')} typing...</span>}
              </div>
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            <StatusSelector
              currentStatus={currentUserStatus}
              currentMessage={currentUserMessage}
              onStatusChange={handleStatusUpdate}
            />
            <button className="p-2 text-gray-600 hover:bg-gray-100 rounded-md" title="Audio call">
              <PhoneIcon className="h-5 w-5" />
            </button>
            <button className="p-2 text-gray-600 hover:bg-gray-100 rounded-md" title="Video call">
              <VideoCameraIcon className="h-5 w-5" />
            </button>
            <button 
              onClick={() => setShowSearch(!showSearch)}
              className={`p-2 rounded-md ${showSearch ? 'bg-primary-100 text-primary-600' : 'text-gray-600 hover:bg-gray-100'}`} 
              title="Search"
            >
              <MagnifyingGlassIcon className="h-5 w-5" />
            </button>
            
            <button 
              onClick={handleMarkAsUnread}
              className="p-2 rounded-md text-gray-600 hover:bg-gray-100 transition-colors"
              title="Mark as unread"
            >
              <div className="w-5 h-5 rounded-full border-2 border-current" />
            </button>
            <button 
              onClick={() => setShowCallPanel(!showCallPanel)}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-md" 
              title="More options"
            >
              <EllipsisHorizontalIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div 
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4 relative"
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          {/* Drag overlay */}
          {dragActive && (
            <div className="absolute inset-0 bg-primary-50 bg-opacity-90 border-2 border-dashed border-primary-300 rounded-lg flex items-center justify-center z-50">
              <div className="text-center">
                <PaperClipIcon className="h-12 w-12 text-primary-500 mx-auto mb-2" />
                <p className="text-lg font-medium text-primary-700">Drop files to attach</p>
                <p className="text-sm text-primary-600">Release to upload files</p>
              </div>
            </div>
          )}
          {groupsByDay.length === 0 && (
            <div className="text-center text-gray-500 py-16">
              <div className="text-sm">No messages yet</div>
              <div className="text-xs text-gray-400 mt-1">Start the conversation!</div>
            </div>
          )}

          {groupsByDay.map((dayGroup) => (
            <div key={dayGroup.day.toISOString()}>
              {/* Day separator */}
              <div className="relative py-4">
                <div className="border-t border-gray-200" />
                <span className="absolute -top-2 left-1/2 transform -translate-x-1/2 bg-white px-3 text-xs text-gray-500 font-medium">
                  {formatDayLabel(dayGroup.day)}
                </span>
              </div>

              {/* Message groups */}
              <div className="space-y-3">
                {dayGroup.groups.map((group, gi) => {
                  const isSelf = group.senderId === ((user as any).id || user.email);
                  const senderName = isSelf ? 'You' : (group.senderId || 'User');
                  
                  return (
                    <div key={gi} className="flex gap-3">
                      {/* Avatar */}
                      <div className="relative flex-shrink-0">
                        <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-sm font-medium">
                          {initialFor(group.senderId)}
                        </div>
                        {(() => {
                          const senderUser = onlineUsers.find(u => u.id === group.senderId);
                          if (senderUser) {
                            return (
                              <div className="absolute -bottom-1 -right-1">
                                <UserPresenceIndicator status={senderUser.status || 'offline'} size="xs" />
                              </div>
                            );
                          }
                          return null;
                        })()}
                      </div>
                      
                      {/* Messages */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-2 mb-1">
                          <span className="text-sm font-medium text-gray-900">{senderName}</span>
                          <span className="text-xs text-gray-500">
                            {formatTime(group.items[0]?.ts)}
                          </span>
                        </div>
                        
                        <div className="space-y-1">
                          {group.items.map((message, idx) => {
                            const isEditing = editingMessageId === message.id;
                            const isOwnMessage = message.senderId === ((user as any).id || user.email);
                            
                            return (
                              <div key={message.id} className="group">
                                {isEditing ? (
                                  <div className="space-y-2">
                                    <input
                                      type="text"
                                      value={editingText}
                                      onChange={(e) => setEditingText(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          handleSaveEdit();
                                        } else if (e.key === 'Escape') {
                                          handleCancelEdit();
                                        }
                                      }}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500"
                                      autoFocus
                                    />
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={handleSaveEdit}
                                        className="px-2 py-1 text-xs bg-primary-600 text-white rounded hover:bg-primary-700"
                                      >
                                        Save
                                      </button>
                                      <button
                                        onClick={handleCancelEdit}
                                        className="px-2 py-1 text-xs bg-gray-300 text-gray-700 rounded hover:bg-gray-400"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-start justify-between">
                                      <div className="text-sm text-gray-900 leading-relaxed flex-1">
                                        {renderMessageWithMentions(message.message)}
                                        {message.edited && (
                                          <span className="text-xs text-gray-400 ml-2">(edited)</span>
                                        )}
                                        {message.attachments && message.attachments.length > 0 && (
                                          <div className="mt-2 space-y-2">
                                            {message.attachments.map((attachment) => (
                                              <FilePreview key={attachment.id} attachment={attachment} />
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                      {isOwnMessage && (
                                        <div className="opacity-0 group-hover:opacity-100 transition-opacity ml-2">
                                          <MessageActions
                                            messageId={message.id}
                                            isOwnMessage={isOwnMessage}
                                            currentMessage={message.message}
                                            onEdit={() => handleEditMessage(message.id, message.message)}
                                            onDelete={() => handleDeleteMessage(message.id)}
                                          />
                                        </div>
                                      )}
                                    </div>
                                    <div className="flex items-center justify-between">
                                       <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                         <ReactionBar message={message} />
                                       </div>
                                       {isOwnMessage && message.deliveryStatus && (
                                         <DeliveryStatus 
                                           status={message.deliveryStatus}
                                           readCount={message.readBy?.length || 0}
                                           timestamp={message.ts}
                                         />
                                       )}
                                     </div>
                                  </>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <div ref={threadEndRef} />
        </div>

        {/* Message Composer */}
        <div className="border-t border-gray-200 p-4">
          {/* Attachment Preview */}
          {attachments.length > 0 && (
            <div className="mb-3 p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">
                  {attachments.length} file{attachments.length > 1 ? 's' : ''} attached
                </span>
              </div>
              <div className="space-y-2">
                {attachments.map((attachment) => (
                  <div key={attachment.id} className="flex items-center justify-between bg-white p-2 rounded border">
                    <FilePreview attachment={attachment} />
                    <button
                      onClick={() => removeAttachment(attachment.id)}
                      className="text-red-500 hover:text-red-700 ml-2"
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {/* Attachment Upload */}
          {showAttachmentUpload && (
            <div className="mb-3">
              <AttachmentUpload
                onAttachmentsChange={handleAttachmentsChange}
                currentAttachments={attachments}
              />
            </div>
          )}
          
          <div className="flex items-end gap-3">
            <div className="flex-1 border border-gray-300 rounded-lg p-3 focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500">
              <div className="flex items-center gap-2">
                <button className="text-gray-500 hover:text-gray-700">
                   <FaceSmileIcon className="h-5 w-5" />
                 </button>
                 
                 {useRichText ? (
                   <div className="flex-1">
                     <RichTextEditor
                       placeholder="Type a message..."
                       value={input}
                       onChange={setInput}
                       onSubmit={sendMessage}
                       className="border-0 rounded-none"
                     />
                   </div>
                 ) : (
                   <div className="relative flex-1">
                     <input
                       type="text"
                       placeholder="Type a message..."
                       value={input}
                       onChange={(e) => handleMentionInputChange(e.target.value)}
                       onKeyDown={(e) => {
                         if (e.key === 'Enter' && !e.shiftKey) {
                           e.preventDefault();
                           sendMessage();
                         }
                       }}
                       className="w-full bg-transparent focus:outline-none text-sm"
                     />
                     {showMentionPicker && (
                       <MentionPicker onSelect={(username) => insertMention(username, false)} />
                     )}
                   </div>
                 )}
                 
                 <button 
                   onClick={() => setShowAttachmentUpload(!showAttachmentUpload)}
                   className="text-gray-500 hover:text-gray-700"
                   title="Attach files"
                 >
                   <PaperClipIcon className="h-5 w-5" />
                 </button>
                 
                 <button 
                   onClick={() => setUseRichText(!useRichText)}
                   className={`text-gray-500 hover:text-gray-700 ${
                     useRichText ? 'text-primary-600' : ''
                   }`}
                   title={useRichText ? 'Switch to simple text' : 'Switch to rich text'}
                 >
                   <span className="text-xs font-bold">Aa</span>
                 </button>
              </div>
            </div>
            <button
              onClick={sendMessage}
              className="bg-primary-600 text-white p-3 rounded-lg hover:bg-primary-700 transition-colors"
            >
              <PaperAirplaneIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Search Panel */}
      {showSearch && (
        <div className="w-80 border-l border-gray-200 bg-white flex flex-col">
          <MessageSearch
            messages={messages}
            onMessageSelect={(messageId) => {
              // Scroll to message functionality can be added here
              console.log('Navigate to message:', messageId);
            }}
            isOpen={showSearch}
            onClose={() => setShowSearch(false)}
          />
        </div>
      )}

      {/* Right Panel - Thread */}
      {showThreadPanel && activeThreadId && (
        <div className="w-80 border-l border-gray-200 flex flex-col bg-white">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">Thread</h3>
            <button 
              onClick={closeThread}
              className="text-gray-500 hover:text-gray-700"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
          
          {/* Thread messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Original message */}
            {(() => {
              const originalMessage = messages.find(m => m.id === activeThreadId);
              if (!originalMessage) return null;
              const senderName = originalMessage.senderId === ((user as any).id || user.email) ? 'You' : (originalMessage.senderId || 'User');
              return (
                <div className="border-b border-gray-100 pb-4">
                  <div className="flex items-start space-x-3">
                    <div className="relative">
                      <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center text-white text-sm font-medium">
                        {initialFor(originalMessage.senderId)}
                      </div>
                      {(() => {
                        const senderUser = onlineUsers.find(u => u.id === originalMessage.senderId);
                        if (senderUser) {
                          return (
                            <div className="absolute -bottom-1 -right-1">
                              <UserPresenceIndicator status={senderUser.status || 'offline'} size="xs" />
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-medium text-sm">{senderName}</span>
                        <span className="text-xs text-gray-500">{formatTime(originalMessage.ts)}</span>
                      </div>
                      <p className="text-sm text-gray-900 mt-1">{renderMessageWithMentions(originalMessage.message)}</p>
                    </div>
                  </div>
                </div>
              );
            })()}
            
            {/* Thread replies */}
            {threadMessages.map((message) => {
              const senderName = message.senderId === ((user as any).id || user.email) ? 'You' : (message.senderId || 'User');
              return (
                <div key={message.id} className="flex items-start space-x-3">
                  <div className="relative">
                    <div className="w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-white text-xs font-medium">
                      {initialFor(message.senderId)}
                    </div>
                    {(() => {
                      const senderUser = onlineUsers.find(u => u.id === message.senderId);
                      if (senderUser) {
                        return (
                          <div className="absolute -bottom-0.5 -right-0.5">
                            <UserPresenceIndicator status={senderUser.status || 'offline'} size="xs" />
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-medium text-sm">{senderName}</span>
                      <span className="text-xs text-gray-500">{formatTime(message.ts)}</span>
                    </div>
                    <p className="text-sm text-gray-900 mt-1">{renderMessageWithMentions(message.message)}</p>
                    {message.attachments && message.attachments.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {message.attachments.map((attachment) => (
                          <FilePreview key={attachment.id} attachment={attachment} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          
          {/* Thread message composer */}
          <div className="p-4 border-t border-gray-200">
            <div className="flex items-end gap-3">
              <div className="flex-1 border border-gray-300 rounded-lg p-3 focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500">
                <div className="flex items-center gap-2">
                  <button className="text-gray-500 hover:text-gray-700">
                    <FaceSmileIcon className="h-5 w-5" />
                  </button>
                  
                  {useRichText ? (
                    <div className="flex-1">
                      <RichTextEditor
                        placeholder="Reply to thread..."
                        value={threadInput}
                        onChange={setThreadInput}
                        onSubmit={sendThreadMessage}
                        className="border-0 rounded-none"
                      />
                    </div>
                  ) : (
                    <div className="relative flex-1">
                      <input
                        type="text"
                        placeholder="Reply to thread..."
                        value={threadInput}
                        onChange={(e) => handleMentionInputChange(e.target.value, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            sendThreadMessage();
                          }
                        }}
                        className="w-full bg-transparent focus:outline-none text-sm"
                      />
                      {showMentionPicker && (
                        <MentionPicker onSelect={(username) => insertMention(username, true)} />
                      )}
                    </div>
                  )}
                  
                  <button 
                    onClick={() => setUseRichText(!useRichText)}
                    className={`text-gray-500 hover:text-gray-700 ${
                      useRichText ? 'text-primary-600' : ''
                    }`}
                    title={useRichText ? 'Switch to simple text' : 'Switch to rich text'}
                  >
                    <PaperClipIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>
              <button
                onClick={sendThreadMessage}
                className="bg-primary-600 text-white p-3 rounded-lg hover:bg-primary-700 transition-colors"
              >
                <PaperAirplaneIcon className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Call Panel (when toggled) */}
      {showCallPanel && (
        <div className="absolute bottom-20 right-4 w-80 bg-white rounded-lg shadow-lg border border-gray-200 p-4 z-10">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-900">Call Controls</h3>
            <button 
              onClick={() => setShowCallPanel(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          </div>
          
          <div className="space-y-3">
            <input
              type="text"
              placeholder="User ID (optional)"
              value={calleeId}
              onChange={(e) => setCalleeId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
            />
            
            <div className="flex gap-2">
              <button className="flex-1 bg-primary-600 text-white px-3 py-2 rounded-md text-sm hover:bg-primary-700">
                Start Call
              </button>
              <button className="px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50">
                <MicrophoneIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatPage;