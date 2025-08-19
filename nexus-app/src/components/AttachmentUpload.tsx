import React, { useState, useRef, useCallback } from 'react';
import { PaperClipIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { uploadAttachment, formatFileSize } from '../utils/supabase';
import type { MessageAttachment } from '../types';

interface AttachmentUploadProps {
  onAttachmentsChange: (attachments: MessageAttachment[]) => void;
  maxFiles?: number;
  maxFileSize?: number; // in bytes
  acceptedTypes?: string[];
}

interface PendingAttachment {
  file: File;
  progress: number;
  uploading: boolean;
  error?: string;
  attachment?: MessageAttachment;
}

const AttachmentUpload: React.FC<AttachmentUploadProps> = ({
  onAttachmentsChange,
  maxFiles = 5,
  maxFileSize = 10 * 1024 * 1024, // 10MB
  acceptedTypes = []
}) => {
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateFile = (file: File): string | null => {
    if (file.size > maxFileSize) {
      return `File size exceeds ${formatFileSize(maxFileSize)} limit`;
    }
    
    if (acceptedTypes.length > 0 && !acceptedTypes.some(type => file.type.includes(type))) {
      return 'File type not supported';
    }
    
    return null;
  };

  const uploadFile = async (file: File, index: number) => {
    setPendingAttachments(prev => 
      prev.map((item, i) => 
        i === index ? { ...item, uploading: true, progress: 0 } : item
      )
    );

    try {
      const result = await uploadAttachment(file, (progress) => {
        setPendingAttachments(prev => 
          prev.map((item, i) => 
            i === index ? { ...item, progress } : item
          )
        );
      });

      if (result) {
        const attachment: MessageAttachment = {
          id: `${Date.now()}-${Math.random().toString(36).substring(2)}`,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          url: result.url,
          uploadedAt: new Date(),
          uploadedBy: 'current-user' // This should be replaced with actual user ID
        };

        setPendingAttachments(prev => 
          prev.map((item, i) => 
            i === index ? { ...item, uploading: false, attachment } : item
          )
        );

        // Update parent component with completed attachments
        const completedAttachments = pendingAttachments
          .map(item => item.attachment)
          .filter(Boolean) as MessageAttachment[];
        completedAttachments.push(attachment);
        onAttachmentsChange(completedAttachments);
      } else {
        setPendingAttachments(prev => 
          prev.map((item, i) => 
            i === index ? { ...item, uploading: false, error: 'Upload failed' } : item
          )
        );
      }
    } catch (error) {
      setPendingAttachments(prev => 
        prev.map((item, i) => 
          i === index ? { ...item, uploading: false, error: 'Upload failed' } : item
        )
      );
    }
  };

  const handleFiles = useCallback((files: FileList) => {
    const fileArray = Array.from(files);
    const currentCount = pendingAttachments.length;
    
    if (currentCount + fileArray.length > maxFiles) {
      alert(`Maximum ${maxFiles} files allowed`);
      return;
    }

    const newPendingAttachments: PendingAttachment[] = [];
    
    fileArray.forEach((file) => {
      const error = validateFile(file);
      if (error) {
        alert(`${file.name}: ${error}`);
        return;
      }
      
      newPendingAttachments.push({
        file,
        progress: 0,
        uploading: false
      });
    });

    setPendingAttachments(prev => [...prev, ...newPendingAttachments]);
    
    // Start uploading files
    newPendingAttachments.forEach((_, index) => {
      const actualIndex = pendingAttachments.length + index;
      uploadFile(newPendingAttachments[index].file, actualIndex);
    });
  }, [pendingAttachments, maxFiles, maxFileSize, acceptedTypes]);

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
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFiles(e.target.files);
    }
  };

  const removeAttachment = (index: number) => {
    setPendingAttachments(prev => prev.filter((_, i) => i !== index));
    
    // Update parent component
    const completedAttachments = pendingAttachments
      .filter((_, i) => i !== index)
      .map(item => item.attachment)
      .filter(Boolean) as MessageAttachment[];
    onAttachmentsChange(completedAttachments);
  };

  return (
    <div className="space-y-2">
      {/* File Input Button */}
      <div className="relative">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileInput}
          className="hidden"
          accept={acceptedTypes.join(',')}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
          title="Attach file"
        >
          <PaperClipIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Drag and Drop Area (when dragging) */}
      {dragActive && (
        <div
          className="fixed inset-0 bg-blue-500 bg-opacity-20 border-2 border-dashed border-blue-500 flex items-center justify-center z-50"
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <div className="text-center">
            <PaperClipIcon className="w-12 h-12 text-blue-500 mx-auto mb-2" />
            <p className="text-lg font-medium text-blue-700">Drop files here to attach</p>
          </div>
        </div>
      )}

      {/* Pending Attachments */}
      {pendingAttachments.length > 0 && (
        <div className="space-y-2 max-h-32 overflow-y-auto">
          {pendingAttachments.map((item, index) => (
            <div key={index} className="flex items-center space-x-2 p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                  {item.file.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {formatFileSize(item.file.size)}
                </p>
                {item.uploading && (
                  <div className="mt-1">
                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1">
                      <div 
                        className="bg-blue-500 h-1 rounded-full transition-all duration-300"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                )}
                {item.error && (
                  <p className="text-xs text-red-500 mt-1">{item.error}</p>
                )}
              </div>
              <button
                onClick={() => removeAttachment(index)}
                className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                title="Remove"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AttachmentUpload;