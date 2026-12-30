import { auth } from './firebase';

export interface EmailStatusResponse {
  ok: boolean;
  configured: boolean;
  provider: 'gmail' | 'resend' | 'none';
  senderHint: string;
}

export interface SendOtpResponse {
  ok: boolean;
  configured?: boolean;
  requestId?: string;
  expiresAt?: number;
  sentTo?: string[];
  provider?: 'gmail' | 'resend';
  error?: string;
}

async function getAuthHeaders(): Promise<HeadersInit> {
  const token = await auth.currentUser?.getIdToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchEmailStatus(): Promise<EmailStatusResponse> {
  try {
    const res = await fetch('/api/email/status', { headers: await getAuthHeaders() });
    if (!res.ok) return { ok: false, configured: false, provider: 'none', senderHint: '' };
    return (await res.json()) as EmailStatusResponse;
  } catch {
    return { ok: false, configured: false, provider: 'none', senderHint: '' };
  }
}

export async function requestAutoEmailOtp(payload: {
  to: string;
  targetType: 'BILL' | 'PRODUCT' | 'PURCHASE';
  refNo: string;
  targetLabel: string;
  requestedBy: string;
  requestedRole: string;
}): Promise<SendOtpResponse> {
  try {
    const res = await fetch('/api/email/send-otp', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return (await res.json()) as SendOtpResponse;
  } catch {
    return {
      ok: false,
      configured: false,
      error: 'Could not reach the email server. Please try again.',
    };
  }
}

export async function verifyAutoEmailOtp(
  requestId: string,
  code: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/email/verify-otp', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ requestId, code }),
    });
    return (await res.json()) as { ok: boolean; error?: string };
  } catch {
    return { ok: false, error: 'Could not verify OTP right now. Please retry.' };
  }
}

export async function sendAutoAdminAlert(payload: {
  to: string;
  subject: string;
  refNo: string;
  summary: string;
  actor: string;
}): Promise<{ ok: boolean; configured?: boolean; sentTo?: string[]; error?: string }> {
  try {
    const res = await fetch('/api/email/send-alert', {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; configured?: boolean; sentTo?: string[]; error?: string };
  } catch {
    return { ok: false, configured: false, error: 'Could not reach email server.' };
  }
}
