import React, { useState, useEffect } from 'react';
import { QrCode, Shield, Check, AlertCircle, Copy, RefreshCw } from 'lucide-react';
import { enterpriseAuth } from '../services/enterpriseAuth';
import type { MFASetup as MFASetupType, MFAVerification } from '../types';

interface MFASetupProps {
  user: any;
  onComplete: () => void;
  onCancel: () => void;
}

const MFASetup: React.FC<MFASetupProps> = ({ user, onComplete, onCancel }) => {
  const [step, setStep] = useState<'setup' | 'verify' | 'complete'>('setup');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mfaSetup, setMfaSetup] = useState<MFASetupType | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedBackup, setCopiedBackup] = useState(false);

  useEffect(() => {
    if (step === 'setup') {
      initializeMFA();
    }
  }, [step]);

  const initializeMFA = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const setup = await enterpriseAuth.setupMFA(user.id);
      setMfaSetup(setup);
    } catch (err) {
      setError('Failed to initialize MFA setup. Please try again.');
      console.error('MFA setup error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!verificationCode.trim() || !mfaSetup) {
      setError('Please enter a verification code.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const verification: MFAVerification = {
        user_id: user.id,
        token: verificationCode.trim(),
        backup_code: null
      };

      const result = await enterpriseAuth.verifyMFA(verification);
      
      if (result.success) {
        // Enable MFA for the user
        await enterpriseAuth.enableMFA(user.id, mfaSetup.secret);
        
        // Generate backup codes
        const codes = generateBackupCodes();
        setBackupCodes(codes);
        
        setStep('complete');
      } else {
        setError('Invalid verification code. Please try again.');
      }
    } catch (err) {
      setError('Verification failed. Please check your code and try again.');
      console.error('MFA verification error:', err);
    } finally {
      setLoading(false);
    }
  };

  const generateBackupCodes = (): string[] => {
    const codes: string[] = [];
    for (let i = 0; i < 10; i++) {
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      codes.push(code);
    }
    return codes;
  };

  const copyToClipboard = async (text: string, type: 'secret' | 'backup') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'secret') {
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2000);
      } else {
        setCopiedBackup(true);
        setTimeout(() => setCopiedBackup(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const handleComplete = () => {
    onComplete();
  };

  const SetupStep = () => (
    <div className="space-y-6">
      <div className="text-center">
        <Shield className="h-12 w-12 text-blue-600 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Set Up Multi-Factor Authentication
        </h3>
        <p className="text-sm text-gray-600">
          Secure your account with an additional layer of protection
        </p>
      </div>

      {loading ? (
        <div className="text-center py-8">
          <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Setting up MFA...</p>
        </div>
      ) : mfaSetup ? (
        <div className="space-y-6">
          {/* QR Code */}
          <div className="bg-white p-6 rounded-lg border text-center">
            <h4 className="text-md font-medium text-gray-900 mb-4">
              Step 1: Scan QR Code
            </h4>
            <div className="bg-gray-100 p-4 rounded-lg inline-block mb-4">
              {mfaSetup.qr_code ? (
                <img 
                  src={mfaSetup.qr_code} 
                  alt="MFA QR Code" 
                  className="w-48 h-48"
                />
              ) : (
                <div className="w-48 h-48 bg-gray-200 rounded-lg flex items-center justify-center">
                  <QrCode className="h-16 w-16 text-gray-400" />
                </div>
              )}
            </div>
            <p className="text-sm text-gray-600">
              Use your authenticator app (Google Authenticator, Authy, etc.) to scan this QR code
            </p>
          </div>

          {/* Manual Entry */}
          <div className="bg-white p-6 rounded-lg border">
            <h4 className="text-md font-medium text-gray-900 mb-4">
              Alternative: Manual Entry
            </h4>
            <p className="text-sm text-gray-600 mb-3">
              If you can't scan the QR code, enter this secret key manually:
            </p>
            <div className="flex items-center space-x-2">
              <code className="flex-1 bg-gray-100 px-3 py-2 rounded text-sm font-mono">
                {mfaSetup.secret}
              </code>
              <button
                onClick={() => copyToClipboard(mfaSetup.secret, 'secret')}
                className="p-2 text-gray-500 hover:text-gray-700"
                title="Copy secret key"
              >
                {copiedSecret ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Next Step */}
          <div className="flex justify-end space-x-3">
            <button
              onClick={onCancel}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => setStep('verify')}
              className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
            >
              Next: Verify Setup
            </button>
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <AlertCircle className="h-8 w-8 text-red-500 mx-auto mb-4" />
          <p className="text-red-600 mb-4">Failed to initialize MFA setup</p>
          <button
            onClick={initializeMFA}
            className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
          >
            Try Again
          </button>
        </div>
      )}
    </div>
  );

  const VerifyStep = () => (
    <div className="space-y-6">
      <div className="text-center">
        <Shield className="h-12 w-12 text-blue-600 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          Verify Your Setup
        </h3>
        <p className="text-sm text-gray-600">
          Enter the 6-digit code from your authenticator app
        </p>
      </div>

      <div className="bg-white p-6 rounded-lg border">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Verification Code
            </label>
            <input
              type="text"
              value={verificationCode}
              onChange={(e) => {
                setError(null);
                setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6));
              }}
              placeholder="000000"
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-center text-lg font-mono tracking-widest"
              maxLength={6}
              autoComplete="off"
            />
          </div>

          {error && (
            <div className="flex items-center space-x-2 text-red-600">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm">{error}</span>
            </div>
          )}

          <div className="text-sm text-gray-600">
            <p>• The code changes every 30 seconds</p>
            <p>• Make sure your device's time is synchronized</p>
          </div>
        </div>
      </div>

      <div className="flex justify-between">
        <button
          onClick={() => setStep('setup')}
          className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
        >
          Back
        </button>
        <div className="space-x-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleVerifyCode}
            disabled={loading || verificationCode.length !== 6}
            className="px-4 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <div className="flex items-center space-x-2">
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Verifying...</span>
              </div>
            ) : (
              'Verify & Enable MFA'
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const CompleteStep = () => (
    <div className="space-y-6">
      <div className="text-center">
        <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Check className="h-6 w-6 text-green-600" />
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">
          MFA Successfully Enabled!
        </h3>
        <p className="text-sm text-gray-600">
          Your account is now protected with multi-factor authentication
        </p>
      </div>

      {/* Backup Codes */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
        <div className="flex items-start space-x-3">
          <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
          <div className="flex-1">
            <h4 className="text-sm font-medium text-yellow-800 mb-2">
              Important: Save Your Backup Codes
            </h4>
            <p className="text-sm text-yellow-700 mb-4">
              Store these backup codes in a safe place. You can use them to access your account if you lose your authenticator device.
            </p>
            
            <div className="bg-white border border-yellow-300 rounded p-4">
              <div className="flex justify-between items-center mb-3">
                <span className="text-sm font-medium text-gray-900">Backup Codes</span>
                <button
                  onClick={() => copyToClipboard(backupCodes.join('\n'), 'backup')}
                  className="text-sm text-blue-600 hover:text-blue-800 flex items-center space-x-1"
                >
                  {copiedBackup ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy All</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {backupCodes.map((code, index) => (
                  <code key={index} className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
                    {code}
                  </code>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h4 className="text-sm font-medium text-blue-800 mb-2">
          What happens next?
        </h4>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>• You'll be prompted for a code when signing in</li>
          <li>• Use your authenticator app to generate codes</li>
          <li>• Keep your backup codes safe and accessible</li>
          <li>• You can disable MFA anytime in your security settings</li>
        </ul>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleComplete}
          className="px-6 py-2 border border-transparent rounded-md text-sm font-medium text-white bg-green-600 hover:bg-green-700"
        >
          Complete Setup
        </button>
      </div>
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-lg shadow-sm border p-8">
        {step === 'setup' && <SetupStep />}
        {step === 'verify' && <VerifyStep />}
        {step === 'complete' && <CompleteStep />}
      </div>
    </div>
  );
};

export default MFASetup;