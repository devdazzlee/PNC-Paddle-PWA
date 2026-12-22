import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export const backend = process.env.BACKEND_URL || 'http://localhost:4000';
export const COOKIE_NAME = 'pnc_token';
const TOKEN_MAX_AGE = 60 * 60 * 24 * 7;

export async function getAuthToken() {
  const store = await cookies();
  return store.get(COOKIE_NAME)?.value || null;
}

export function withAuthCookie(data, status, token) {
  const response = NextResponse.json(data, { status });
  if (token) {
    response.cookies.set({
      name: COOKIE_NAME,
      value: token,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: TOKEN_MAX_AGE,
    });
  }
  return response;
}

export function clearAuthCookie(data = { ok: true }, status = 200) {
  const response = NextResponse.json(data, { status });
  response.cookies.set({
    name: COOKIE_NAME,
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export async function backendFetch(path, { method = 'GET', body, auth = false, admin = false, formData } = {}) {
  const headers = {};
  if (!formData) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getAuthToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  if (admin) {
    const store = await cookies();
    const adminToken = store.get('pnc_admin')?.value;
    if (adminToken) headers.Authorization = `Admin ${adminToken}`;
  }
  return fetch(`${backend}${path}`, {
    method,
    headers,
    body: formData || (body ? JSON.stringify(body) : undefined),
    cache: 'no-store',
  });
}

export function withAdminCookie(data, status, token) {
  const response = NextResponse.json(data, { status });
  if (token) {
    response.cookies.set({
      name: 'pnc_admin',
      value: token,
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
  }
  return response;
}

export function clearAdminCookie(data = { ok: true }, status = 200) {
  const response = NextResponse.json(data, { status });
  response.cookies.set({
    name: 'pnc_admin',
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
