import React from 'react';

interface LoadingSkeletonProps {
  variant?: 'text' | 'avatar' | 'rectangular' | 'circular';
  width?: string | number;
  height?: string | number;
  className?: string;
  lines?: number;
}

const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  variant = 'text',
  width,
  height,
  className = '',
  lines = 1
}) => {
  const baseClasses = 'animate-pulse bg-gray-200';
  
  const getVariantClasses = () => {
    switch (variant) {
      case 'avatar':
      case 'circular':
        return 'rounded-full';
      case 'rectangular':
        return 'rounded-md';
      case 'text':
      default:
        return 'rounded';
    }
  };

  const getDefaultSize = () => {
    switch (variant) {
      case 'avatar':
        return { width: '2.5rem', height: '2.5rem' };
      case 'circular':
        return { width: '1rem', height: '1rem' };
      case 'text':
        return { width: '100%', height: '1rem' };
      case 'rectangular':
      default:
        return { width: '100%', height: '2rem' };
    }
  };

  const defaultSize = getDefaultSize();
  const style = {
    width: width || defaultSize.width,
    height: height || defaultSize.height
  };

  if (variant === 'text' && lines > 1) {
    return (
      <div className={`space-y-2 ${className}`}>
        {Array.from({ length: lines }).map((_, index) => (
          <div
            key={index}
            className={`${baseClasses} ${getVariantClasses()}`}
            style={{
              ...style,
              width: index === lines - 1 ? '75%' : style.width // Last line is shorter
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`${baseClasses} ${getVariantClasses()} ${className}`}
      style={style}
    />
  );
};

// Preset components for common use cases
export const TranscriptSkeleton: React.FC = () => (
  <div className="space-y-4 p-4">
    {Array.from({ length: 5 }).map((_, index) => (
      <div key={index} className="flex space-x-4 p-4 bg-white rounded-lg shadow-sm">
        <div className="flex-shrink-0">
          <LoadingSkeleton variant="rectangular" width="4rem" height="1.5rem" />
        </div>
        <div className="flex-1 space-y-2">
          <LoadingSkeleton variant="rectangular" width="6rem" height="1rem" />
          <LoadingSkeleton variant="text" lines={2} />
        </div>
      </div>
    ))}
  </div>
);

export const MeetingHeaderSkeleton: React.FC = () => (
  <div className="space-y-4">
    <LoadingSkeleton variant="text" height="2rem" width="60%" />
    <LoadingSkeleton variant="text" lines={2} />
    <div className="flex space-x-4">
      <LoadingSkeleton variant="rectangular" width="8rem" height="1.5rem" />
      <LoadingSkeleton variant="rectangular" width="6rem" height="1.5rem" />
    </div>
  </div>
);

export const AudioPlayerSkeleton: React.FC = () => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
    <div className="flex items-center space-x-4">
      <LoadingSkeleton variant="circular" width="3rem" height="3rem" />
      <div className="flex-1">
        <LoadingSkeleton variant="rectangular" width="100%" height="0.5rem" className="mb-2" />
        <div className="flex justify-between">
          <LoadingSkeleton variant="text" width="3rem" height="0.75rem" />
          <LoadingSkeleton variant="text" width="3rem" height="0.75rem" />
        </div>
      </div>
      <div className="flex space-x-2">
        <LoadingSkeleton variant="circular" width="2rem" height="2rem" />
        <LoadingSkeleton variant="circular" width="2rem" height="2rem" />
        <LoadingSkeleton variant="circular" width="2rem" height="2rem" />
      </div>
    </div>
  </div>
);

export default LoadingSkeleton;