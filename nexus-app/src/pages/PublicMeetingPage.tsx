import React from 'react';
import { useParams } from 'react-router-dom';

const PublicMeetingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-md mx-auto text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Public Meeting</h1>
        <p className="text-gray-600">
          This is a placeholder for the public meeting page with token: {token}
        </p>
        <div className="mt-4">
          <a href="/" className="text-blue-600 hover:text-blue-500">
            Back to Home
          </a>
        </div>
      </div>
    </div>
  );
};

export default PublicMeetingPage;