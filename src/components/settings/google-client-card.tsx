"use client";

import { Building2, Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGoogleClient, useSaveGoogleClient } from "@/lib/api/google-client";
import { toast } from "@/lib/toast";

const DEFAULT_REDIRECT =
  "https://orderingapi.codevertexafrica.com/api/v1/integrations/google/callback";

type GoogleClient = NonNullable<ReturnType<typeof useGoogleClient>["data"]>;

function apiError(err: unknown, fallback: string): string {
  const e = err as { response?: { data?: { error?: string; message?: string } } };
  return e?.response?.data?.error || e?.response?.data?.message || fallback;
}

/** The Google OAuth client every business uses to connect its Business Profile. */
export function GoogleClientCard({ orgSlug, enabled }: { orgSlug: string; enabled: boolean }) {
  const { data, isLoading, isError, refetch } = useGoogleClient(orgSlug, enabled);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          <Building2 className="size-5 text-primary" />
          Google Business Profile client
          {data && (
            <Badge variant={data.configured ? "default" : "outline"}>
              {data.configured
                ? data.source === "saved"
                  ? "Saved here"
                  : "From the server environment"
                : "Not set up"}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isError ? (
          <div className="space-y-3 text-sm">
            <p className="text-destructive">The Google client could not be loaded.</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Try again
            </Button>
          </div>
        ) : isLoading || !data ? (
          <Loader2 className="mx-auto my-12 size-8 animate-spin text-primary" />
        ) : (
          <GoogleClientForm
            key={`${data.client_id}|${data.redirect_url}`}
            orgSlug={orgSlug}
            data={data}
          />
        )}
      </CardContent>
    </Card>
  );
}

function GoogleClientForm({ orgSlug, data }: { orgSlug: string; data: GoogleClient }) {
  const save = useSaveGoogleClient(orgSlug);
  const [clientId, setClientId] = useState(data.client_id);
  const [secret, setSecret] = useState("");
  const [redirect, setRedirect] = useState(data.redirect_url || DEFAULT_REDIRECT);

  const keepsSecret = data.source === "saved" && clientId.trim() === data.client_id;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // mutateAsync, not mutate callbacks: a saved change remounts this form.
    save
      .mutateAsync({
        client_id: clientId.trim(),
        client_secret: secret.trim(),
        redirect_url: redirect.trim(),
      })
      .then(() => {
        setSecret("");
        toast.success("Google client saved. Businesses can connect their profiles now.");
      })
      .catch((err: unknown) => toast.error(apiError(err, "The Google client was not saved")));
  };

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <p className="text-sm text-muted-foreground">
        Use a web client from the Google Cloud project that Google approved for the Business Profile
        APIs. In that project, add the redirect address below to the client and the business.manage
        scope to the consent screen.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="google-client-id">Client ID</Label>
        <Input
          id="google-client-id"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          placeholder="1234567890-abc.apps.googleusercontent.com"
          autoComplete="off"
          spellCheck={false}
          required
        />
        {data.project && (
          <p className="text-xs text-muted-foreground">In use from project {data.project}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="google-client-secret">Client secret</Label>
        <Input
          id="google-client-secret"
          type="password"
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
          placeholder={keepsSecret ? "Saved. Leave empty to keep it" : ""}
          autoComplete="new-password"
          required={!keepsSecret}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="google-redirect">Redirect address</Label>
        <Input
          id="google-redirect"
          type="url"
          value={redirect}
          onChange={(e) => setRedirect(e.target.value)}
          required
        />
      </div>
      <Button type="submit" disabled={save.isPending}>
        {save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        Save
      </Button>
    </form>
  );
}
