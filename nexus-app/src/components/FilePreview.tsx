import React from 'react';
import type { MessageAttachment } from '../types';
import { formatFileSize, getFileTypeCategory } from '../utils/supabase';
import {
  DocumentIcon,
  PhotoIcon,
  VideoCameraIcon,
  SpeakerWaveIcon,
  DocumentTextIcon,
  TableCellsIcon,
  PresentationChartBarIcon,
  PaperClipIcon,
  ArrowDownTrayIcon
} from '@heroicons/react/24/outline';

interface FilePreviewProps {
  attachment: MessageAttachment;
  showDownload?: boolean;
}

const FilePreview: React.FC<FilePreviewProps> = ({ attachment, showDownload = true }) => {
  const fileCategory = getFileTypeCategory(attachment.fileType);

  const getFileIcon = () => {
    switch (fileCategory) {
      case 'image':
        return <PhotoIcon className="w-8 h-8 text-blue-500" />;
      case 'video':
        return <VideoCameraIcon className="w-8 h-8 text-purple-500" />;
      case 'audio':
        return <SpeakerWaveIcon className="w-8 h-8 text-green-500" />;
      case 'pdf':
        return <DocumentIcon className="w-8 h-8 text-red-500" />;
      case 'document':
        return <DocumentTextIcon className="w-8 h-8 text-blue-600" />;
      case 'spreadsheet':
        return <TableCellsIcon className="w-8 h-8 text-green-600" />;
      case 'presentation':
        return <PresentationChartBarIcon className="w-8 h-8 text-orange-500" />;
      case 'text':
        return <DocumentTextIcon className="w-8 h-8 text-gray-500" />;
      default:
        return <PaperClipIcon className="w-8 h-8 text-gray-400" />;
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = attachment.url;
    link.download = attachment.fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderPreview = () => {
    if (fileCategory === 'image') {
      return (
        <div className="relative group">
          <img
            src={attachment.url}
            alt={attachment.fileName}
            className="max-w-xs max-h-48 rounded-lg object-cover cursor-pointer hover:opacity-90 transition-opacity"
            onClick={() => window.open(attachment.url, '_blank')}
          />
          {showDownload && (
            <button
              onClick={handleDownload}
              className="absolute top-2 right-2 p-1 bg-black bg-opacity-50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
              title="Download"
            >
              <ArrowDownTrayIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 max-w-xs">
        <div className="flex-shrink-0">
          {getFileIcon()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
            {attachment.fileName}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {formatFileSize(attachment.fileSize)}
          </p>
        </div>
        {showDownload && (
          <button
            onClick={handleDownload}
            className="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            title="Download"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mt-2">
      {renderPreview()}
    </div>
  );
};

export default FilePreview;