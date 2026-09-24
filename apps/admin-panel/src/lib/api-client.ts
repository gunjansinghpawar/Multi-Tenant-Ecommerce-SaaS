import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@commercex/auth";
import { getEnv } from "@commercex/config";

const env = getEnv();
const API_BASE_URL = env.NEXT_PUBLIC_APP_URL ? `${env.NEXT_PUBLIC_APP_URL}/api/v1` : 'http://localhost:3001/api/v1';

export async function fetchApi(endpoint: string, options: RequestInit = {}) {
  const cookieStore = await cookies();
  const client = createServerSupabaseClient(cookieStore);
  const { data: sessionData } = await client.auth.getSession();
  
  const token = sessionData?.session?.access_token;
  
  // To avoid having to query the DB for the tenant ID on every request in the UI,
  // we could store it in a cookie, but let's query it once if not provided in headers.
  // Actually, we should ideally get it from cookies.
  const tenantIdCookie = cookieStore.get('tenantId')?.value;
  
  // Alternatively we can use a hardcoded tenant ID just for development if it's missing,
  // but production requires the real one.
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  
  if (tenantIdCookie && !headers.has('x-tenant-id')) {
    headers.set('x-tenant-id', tenantIdCookie);
  }

  const url = `${API_BASE_URL}${endpoint}`;
  
  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.error?.message || `API error: ${res.status}`);
  }

  return res.json();
}
