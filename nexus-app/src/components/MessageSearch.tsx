import React, { useState, useEffect, useMemo } from 'react';
import {
  MagnifyingGlassIcon,
  XMarkIcon,
  ChevronUpIcon,
  ChevronDownIcon
} from '@heroicons/react/24/outline';
import type { ChatMessage } from '../types';

interface MessageSearchProps {
  messages: ChatMessage[];
  onMessageSelect: (messageId: string) => void;
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

interface SearchResult {
  message: ChatMessage;
  highlightedText: string;
}

export default function MessageSearch({
  messages,
  onMessageSelect,
  isOpen,
  onClose,
  className = ''
}: MessageSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentResultIndex, setCurrentResultIndex] = useState(0);

  const searchResults = useMemo(() => {
    if (!searchTerm.trim()) return [];

    const term = searchTerm.toLowerCase();
    const results: SearchResult[] = [];

    messages.forEach(message => {
      if (message.message.toLowerCase().includes(term)) {
        // Highlight the search term
        const regex = new RegExp(`(${searchTerm})`, 'gi');
        const highlightedText = message.message.replace(regex, '<mark>$1</mark>');
        
        results.push({
          message,
          highlightedText
        });
      }
    });

    return results.reverse(); // Show newest first
  }, [messages, searchTerm]);

  useEffect(() => {
    setCurrentResultIndex(0);
  }, [searchResults]);

  const handlePrevious = () => {
    if (searchResults.length > 0) {
      setCurrentResultIndex((prev) => 
        prev > 0 ? prev - 1 : searchResults.length - 1
      );
    }
  };

  const handleNext = () => {
    if (searchResults.length > 0) {
      setCurrentResultIndex((prev) => 
        prev < searchResults.length - 1 ? prev + 1 : 0
      );
    }
  };

  const handleResultClick = (messageId: string) => {
    onMessageSelect(messageId);
    onClose();
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  if (!isOpen) return null;

  return (
    <div className={`bg-white border-b border-gray-200 ${className}`}>
      {/* Search Header */}
      <div className="flex items-center space-x-3 p-4 border-b border-gray-100">
        <div className="flex-1 relative">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search messages..."
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            autoFocus
          />
        </div>
        
        {searchResults.length > 0 && (
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">
              {currentResultIndex + 1} of {searchResults.length}
            </span>
            <button
              onClick={handlePrevious}
              className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
              disabled={searchResults.length === 0}
            >
              <ChevronUpIcon className="h-4 w-4" />
            </button>
            <button
              onClick={handleNext}
              className="p-1 text-gray-400 hover:text-gray-600 disabled:opacity-50"
              disabled={searchResults.length === 0}
            >
              <ChevronDownIcon className="h-4 w-4" />
            </button>
          </div>
        )}
        
        <button
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-gray-600"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Search Results */}
      {searchTerm && (
        <div className="max-h-64 overflow-y-auto">
          {searchResults.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              No messages found for "{searchTerm}"
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {searchResults.map((result, index) => (
                <button
                  key={result.message.id}
                  onClick={() => handleResultClick(result.message.id)}
                  className={`w-full text-left p-3 hover:bg-gray-50 transition-colors ${
                    index === currentResultIndex ? 'bg-blue-50 border-l-2 border-blue-500' : ''
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center space-x-2 mb-1">
                        <span className="text-sm font-medium text-gray-900">
                          {result.message.senderId === 'current-user' ? 'You' : result.message.senderId}
                        </span>
                        <span className="text-xs text-gray-500">
                          {formatTime(result.message.ts)}
                        </span>
                      </div>
                      <div 
                        className="text-sm text-gray-700 truncate"
                        dangerouslySetInnerHTML={{ __html: result.highlightedText }}
                      />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        mark {
          background-color: #fef08a;
          color: #92400e;
          padding: 0 2px;
          border-radius: 2px;
        }
      `}</style>
    </div>
  );
}