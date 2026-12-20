import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';

const baseQuery = fetchBaseQuery({ 
  baseUrl: '/api',
  prepareHeaders: (headers) => {
    // Setup auth headers if needed
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  let result = await baseQuery(args, api, extraOptions);
  
  if (result.error && result.error.status === 401) {
    // Gracefully handle 401
    window.location.href = '/login';
  } else if (result.error && result.error.status === 403) {
    // Gracefully handle 403 - usually you'd dispatch a toast or redirect to unauthorized page
    console.error('403 Forbidden - Access Denied');
    window.location.href = '/unauthorized'; // Or dispatch a global error action
  }
  
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['User', 'Tenant', 'Order', 'Product'],
  endpoints: (builder) => ({
    getMetrics: builder.query({
      query: () => 'metrics',
      providesTags: ['Order', 'Product'],
    }),
  }),
});

export const { useGetMetricsQuery } = baseApi;
