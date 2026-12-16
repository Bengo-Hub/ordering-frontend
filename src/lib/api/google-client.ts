import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "./base";

// The platform's Google OAuth client for Business Profiles, for platform owners only:
//   GET/PUT /api/v1/{tenant}/admin/google-client
// The secret is write-only; the API only says whether one is saved.

export interface GoogleClientStatus {
  configured: boolean;
  source: "saved" | "environment" | "";
  client_id: string;
  redirect_url: string;
  has_secret: boolean;
  /** Google Cloud project number the client belongs to. */
  project: string;
}

export interface SaveGoogleClientRequest {
  client_id: string;
  /** Empty keeps the saved secret. */
  client_secret: string;
  redirect_url: string;
}

const googleClientKey = (slug: string) => ["platform", "google-client", slug];

export function useGoogleClient(slug: string, enabled: boolean = true) {
  return useQuery<GoogleClientStatus>({
    queryKey: googleClientKey(slug),
    queryFn: async () => (await api.get(`${slug}/admin/google-client`)).data,
    enabled: enabled && !!slug,
    staleTime: 30_000,
  });
}

export function useSaveGoogleClient(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: SaveGoogleClientRequest): Promise<GoogleClientStatus> =>
      (await api.put(`${slug}/admin/google-client`, body)).data,
    onSuccess: (data) => qc.setQueryData(googleClientKey(slug), data),
  });
}
