import type {
  AuthSessionDto,
  MeResponse,
  PreferencesDto,
  UserDto,
} from '../types/api';
import { apiRequest, ensureCsrf, setCsrfToken } from './client';

export async function fetchMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/auth/me');
}

export async function register(input: {
  email: string;
  password: string;
  displayName: string;
  timeZone: string;
}): Promise<AuthSessionDto> {
  await ensureCsrf();
  const session = await apiRequest<AuthSessionDto>('/api/auth/register', {
    method: 'POST',
    body: input,
  });
  setCsrfToken(session.csrfToken);
  return session;
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthSessionDto> {
  await ensureCsrf();
  const session = await apiRequest<AuthSessionDto>('/api/auth/login', {
    method: 'POST',
    body: input,
  });
  setCsrfToken(session.csrfToken);
  return session;
}

export async function logout(): Promise<void> {
  await ensureCsrf();
  await apiRequest<void>('/api/auth/logout', { method: 'POST', body: {} });
  setCsrfToken(null);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await ensureCsrf();
  await apiRequest<{ ok: boolean }>('/api/auth/password-reset/request', {
    method: 'POST',
    body: { email },
  });
}

export async function confirmPasswordReset(token: string, newPassword: string): Promise<void> {
  await ensureCsrf();
  await apiRequest<void>('/api/auth/password-reset/confirm', {
    method: 'POST',
    body: { token, newPassword },
  });
}

export async function requestEmailChange(newEmail: string): Promise<void> {
  await ensureCsrf();
  await apiRequest<{ ok: boolean }>('/api/auth/email-change/request', {
    method: 'POST',
    body: { newEmail },
  });
}

export async function confirmEmailChange(token: string): Promise<UserDto> {
  await ensureCsrf();
  return apiRequest<UserDto>('/api/auth/email-change/confirm', {
    method: 'POST',
    body: { token },
  });
}

export async function getPreferences(): Promise<PreferencesDto> {
  return apiRequest<PreferencesDto>('/api/preferences');
}

export async function updatePreferences(
  body: PreferencesDto,
  opts?: { suppressConflictUi?: boolean },
): Promise<PreferencesDto> {
  await ensureCsrf();
  return apiRequest<PreferencesDto>('/api/preferences', {
    method: 'PUT',
    body,
    suppressConflictUi: opts?.suppressConflictUi,
  });
}

export async function updateProfile(body: {
  version: number;
  displayName: string;
}): Promise<UserDto> {
  await ensureCsrf();
  return apiRequest<UserDto>('/api/profile', { method: 'PUT', body });
}

export async function uploadPicture(file: File): Promise<UserDto> {
  await ensureCsrf();
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<UserDto>('/api/profile/picture', {
    method: 'POST',
    formData,
  });
}

export async function reauthenticate(email: string, password: string): Promise<{
  reauthToken: string;
  expiresAt: string;
}> {
  await ensureCsrf();
  return apiRequest('/api/auth/reauthenticate', {
    method: 'POST',
    body: { email, password },
  });
}

export async function deleteAccount(body: {
  email: string;
  password: string;
  confirm: true;
  reauthToken: string;
}): Promise<void> {
  await ensureCsrf();
  await apiRequest<void>('/api/account', { method: 'DELETE', body });
  setCsrfToken(null);
}
