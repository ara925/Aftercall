import CryptoJS from 'crypto-js';
import { supabase } from '../utils/supabase';

interface EncryptionKey {
  id: string;
  key_id: string;
  algorithm: string;
  created_at: string;
  expires_at: string;
  is_active: boolean;
}

interface EncryptedData {
  data: string;
  iv: string;
  key_id: string;
  algorithm: string;
}

class EncryptionService {
  private currentKey: string | null = null;
  private keyRotationInterval: number = 90 * 24 * 60 * 60 * 1000; // 90 days

  constructor() {
    this.initializeEncryption();
  }

  private async initializeEncryption() {
    try {
      await this.loadCurrentKey();
      await this.scheduleKeyRotation();
    } catch (error) {
      console.error('Failed to initialize encryption:', error);
    }
  }

  private async loadCurrentKey(): Promise<void> {
    try {
      // In production, this would fetch from a secure key management service
      const storedKey = localStorage.getItem('encryption_key');
      if (storedKey) {
        this.currentKey = storedKey;
      } else {
        await this.generateNewKey();
      }
    } catch (error) {
      console.error('Failed to load encryption key:', error);
      throw error;
    }
  }

  private async generateNewKey(): Promise<string> {
    try {
      // Generate a new 256-bit key
      const key = CryptoJS.lib.WordArray.random(256/8).toString();
      
      // In production, store this in a secure key management service
      localStorage.setItem('encryption_key', key);
      localStorage.setItem('key_created_at', new Date().toISOString());
      
      this.currentKey = key;
      
      // Log key rotation event
      await this.logKeyRotation(key);
      
      return key;
    } catch (error) {
      console.error('Failed to generate new key:', error);
      throw error;
    }
  }

  private async checkAuditLogsTable(): Promise<boolean> {
    try {
      const { error: tableError } = await supabase
        .from('audit_logs')
        .select('id')
        .limit(1);
      
      return !tableError || !tableError.message.includes('does not exist');
    } catch (error) {
      return false;
    }
  }

  private async logKeyRotation(keyId: string): Promise<void> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Check if audit_logs table exists before attempting to log
      const auditLogsExists = await this.checkAuditLogsTable();
      
      if (!auditLogsExists) {
        console.warn('audit_logs table does not exist, skipping key rotation logging');
        return;
      }

      // Get user's organization_id from user_profiles
      const { data: userProfile } = await supabase
        .from('user_profiles')
        .select('organization_id')
        .eq('id', user.id)
        .single();

      if (!userProfile?.organization_id) {
        console.warn('User has no organization_id, skipping audit log');
        return;
      }

      const ip = await this.getClientIP();

      // Generate a proper UUID for resource_id instead of using the hex key
      const resourceId = crypto.randomUUID();

      await supabase.from('audit_logs').insert({
        user_id: user.id,
        organization_id: userProfile.organization_id,
        action: 'key_rotation',
        resource_type: 'encryption_key',
        resource_id: resourceId,
        details: {
          algorithm: 'AES-256',
          rotation_reason: 'scheduled_rotation',
          key_id: keyId.substring(0, 16) // Store truncated key ID in details for reference
        },
        ip_address: ip,
        user_agent: navigator.userAgent
      });
    } catch (error) {
      console.warn('Failed to log key rotation (table may not exist):', error);
    }
  }

  private async getClientIP(): Promise<string | null> {
    try {
      const response = await fetch('https://api.ipify.org?format=json');
      const data = await response.json();
      const ip = data?.ip as string | undefined;
      if (!ip) return null;
      // Basic validation for IPv4 or IPv6
      const ipv4 = /^(25[0-5]|2[0-4]\d|[0-1]?\d?\d)(\.(25[0-5]|2[0-4]\d|[0-1]?\d?\d)){3}$/;
      const ipv6 = /:/; // simple check for presence of ':'
      return ipv4.test(ip) || ipv6.test(ip) ? ip : null;
    } catch {
      return null;
    }
  }

  private async scheduleKeyRotation(): Promise<void> {
    // Only schedule rotation if audit_logs table exists
    const auditLogsExists = await this.checkAuditLogsTable();
    if (!auditLogsExists) {
      console.warn('Encryption key rotation disabled: audit_logs table not found');
      return;
    }

    const keyCreatedAt = localStorage.getItem('key_created_at');
    if (keyCreatedAt) {
      const createdDate = new Date(keyCreatedAt);
      const nextRotation = new Date(createdDate.getTime() + this.keyRotationInterval);
      const timeUntilRotation = nextRotation.getTime() - Date.now();
      
      if (timeUntilRotation > 0) {
        setTimeout(() => {
          this.rotateKey();
        }, timeUntilRotation);
      } else {
        // Key is overdue for rotation, but don't rotate immediately to avoid loops
        // Schedule rotation for next hour instead
        setTimeout(() => {
          this.rotateKey();
        }, 60 * 60 * 1000); // 1 hour
      }
    }
  }

  public async rotateKey(): Promise<void> {
    try {
      console.log('Rotating encryption key...');
      await this.generateNewKey();
      console.log('Key rotation completed successfully');
    } catch (error) {
      console.error('Key rotation failed:', error);
    }
  }

  public encryptData(data: string): EncryptedData {
    if (!this.currentKey) {
      throw new Error('Encryption key not available');
    }

    try {
      const iv = CryptoJS.lib.WordArray.random(128/8);
      const encrypted = CryptoJS.AES.encrypt(data, this.currentKey, {
        iv: iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      return {
        data: encrypted.toString(),
        iv: iv.toString(),
        key_id: this.getKeyId(),
        algorithm: 'AES-256-CBC'
      };
    } catch (error) {
      console.error('Encryption failed:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  public decryptData(encryptedData: EncryptedData): string {
    if (!this.currentKey) {
      throw new Error('Encryption key not available');
    }

    try {
      const decrypted = CryptoJS.AES.decrypt(encryptedData.data, this.currentKey, {
        iv: CryptoJS.enc.Hex.parse(encryptedData.iv),
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
      });

      return decrypted.toString(CryptoJS.enc.Utf8);
    } catch (error) {
      console.error('Decryption failed:', error);
      throw new Error('Failed to decrypt data');
    }
  }

  public encryptFile(file: File): Promise<EncryptedData> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        try {
          const fileData = event.target?.result as string;
          const encrypted = this.encryptData(fileData);
          resolve(encrypted);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  public async encryptSensitiveFields(data: Record<string, any>, sensitiveFields: string[]): Promise<Record<string, any>> {
    const encryptedData = { ...data };
    
    for (const field of sensitiveFields) {
      if (encryptedData[field]) {
        const encrypted = this.encryptData(JSON.stringify(encryptedData[field]));
        encryptedData[field] = encrypted;
      }
    }
    
    return encryptedData;
  }

  public async decryptSensitiveFields(data: Record<string, any>, sensitiveFields: string[]): Promise<Record<string, any>> {
    const decryptedData = { ...data };
    
    for (const field of sensitiveFields) {
      if (decryptedData[field] && typeof decryptedData[field] === 'object' && decryptedData[field].data) {
        try {
          const decrypted = this.decryptData(decryptedData[field]);
          decryptedData[field] = JSON.parse(decrypted);
        } catch (error) {
          console.error(`Failed to decrypt field ${field}:`, error);
        }
      }
    }
    
    return decryptedData;
  }

  private getKeyId(): string {
    const keyCreatedAt = localStorage.getItem('key_created_at');
    return keyCreatedAt ? CryptoJS.SHA256(keyCreatedAt).toString().substring(0, 16) : 'unknown';
  }

  public getEncryptionStatus() {
    return {
      isInitialized: !!this.currentKey,
      keyId: this.getKeyId(),
      keyCreatedAt: localStorage.getItem('key_created_at'),
      algorithm: 'AES-256-CBC',
      keyRotationInterval: this.keyRotationInterval
    };
  }

  public async validateDataIntegrity(data: any, expectedHash: string): Promise<boolean> {
    try {
      const dataString = JSON.stringify(data);
      const computedHash = CryptoJS.SHA256(dataString).toString();
      return computedHash === expectedHash;
    } catch (error) {
      console.error('Data integrity validation failed:', error);
      return false;
    }
  }

  public generateDataHash(data: any): string {
    const dataString = JSON.stringify(data);
    return CryptoJS.SHA256(dataString).toString();
  }
}

export const encryptionService = new EncryptionService();
export type { EncryptedData, EncryptionKey };