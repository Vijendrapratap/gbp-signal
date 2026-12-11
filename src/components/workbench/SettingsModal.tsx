"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, X } from "lucide-react";
import type { BusinessProfile, BusinessWorkspace, IntegrationConfigStatus } from "@/lib/types";
import { KeywordResearchPanel } from "./KeywordResearchPanel";

interface GbpLocationChoice {
  name: string;
  title: string;
  account: string;
}

interface SettingsModalProps {
  open: boolean;
  businessId: string;
  businessName: string;
  locationName: string;
  business: BusinessProfile;
  placesKey: boolean;
  modelConfigured: boolean;
  onClose: () => void;
  onUpdated: (status: IntegrationConfigStatus) => void;
  onLocationBound: (workspace: BusinessWorkspace) => void;
}

export function SettingsModal({
  open,
  businessId,
  businessName,
  locationName,
  business,
  placesKey,
  modelConfigured,
  onClose,
  onUpdated,
  onLocationBound,
}: SettingsModalProps) {
  const [status, setStatus] = useState<IntegrationConfigStatus | null>(null);
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");
  const [googlePlacesApiKey, setGooglePlacesApiKey] = useState("");
  const [gbpAccessToken, setGbpAccessToken] = useState("");
  const [googleClientId, setGoogleClientId] = useState("");
  const [googleClientSecret, setGoogleClientSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [locations, setLocations] = useState<GbpLocationChoice[] | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [binding, setBinding] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/integrations")
      .then((r) => r.json())
      .then((d) => setStatus(d.status))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    const payload: Record<string, string> = {};
    if (geminiApiKey.trim()) payload.geminiApiKey = geminiApiKey.trim();
    if (openaiApiKey.trim()) payload.openaiApiKey = openaiApiKey.trim();
    if (googlePlacesApiKey.trim())
      payload.googlePlacesApiKey = googlePlacesApiKey.trim();
    if (gbpAccessToken.trim()) payload.gbpAccessToken = gbpAccessToken.trim();
    if (googleClientId.trim()) payload.googleClientId = googleClientId.trim();
    if (googleClientSecret.trim())
      payload.googleClientSecret = googleClientSecret.trim();

    const res = await fetch("/api/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setStatus(data.status);
    onUpdated(data.status);
    setGeminiApiKey("");
    setOpenaiApiKey("");
    setGooglePlacesApiKey("");
    setGbpAccessToken("");
    setGoogleClientId("");
    setGoogleClientSecret("");
    setSaving(false);
    setSavedMsg("Saved securely (AES-256-GCM encrypted) on this server.");
  }

  async function handleFindLocations() {
    setFinding(true);
    setLocationError(null);
    setLocations(null);
    try {
      const res = await fetch("/api/integrations/gbp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "locations" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLocationError(data.error || "Google did not return locations.");
        return;
      }
      setLocations(data.locations ?? []);
    } catch {
      setLocationError("Could not reach the server.");
    } finally {
      setFinding(false);
    }
  }

  async function handleBindLocation(name: string) {
    setBinding(name);
    setLocationError(null);
    try {
      const res = await fetch(`/api/businesses/${businessId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gbpLocationName: name }),
      });
      const data = await res.json();
      if (!res.ok || !data.workspace) {
        setLocationError(data.error || "Could not link that location.");
        return;
      }
      onLocationBound(data.workspace);
      setSavedMsg(`Linked ${name} to ${businessName}.`);
    } catch {
      setLocationError("Could not link that location.");
    } finally {
      setBinding(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
      <div className="ledger-card w-full max-w-xl max-h-[90vh] overflow-y-auto bg-paper-elevated">
        <div className="px-5 py-4 border-b border-[var(--rule)] flex items-center justify-between bg-paper-recessed">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--signal)]" />
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              AI &amp; Google Connectors
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 inline-flex items-center justify-center rounded-[4px] hover:bg-paper-inset text-ink-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {status && (
            <div className="p-3 bg-paper-recessed border border-[var(--rule)] rounded-[4px] space-y-1.5 text-xs">
              <div className="font-mono text-[11px] uppercase text-ink-tertiary">
                Active Engine: {status.activeAiEngine}
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-ink-secondary">
                <span>Gemini AI: {status.geminiConfigured ? "Connected" : "Optional"}</span>
                <span>OpenAI: {status.openaiConfigured ? "Connected" : "Optional"}</span>
                <span>
                  Google Places: {status.googlePlacesConfigured ? "Connected" : "Optional"}
                </span>
                <span>
                  Google token: {status.gbpOAuthConfigured ? "Saved" : "Missing"}
                </span>
              </div>
            </div>
          )}

          <div className="text-sm text-ink-secondary leading-relaxed space-y-2">
            <p>The score and the fixes run on this desk with no keys.</p>
            <p>
              Editing the live listing needs a Google Cloud project with Business Profile API
              access approved, then an OAuth token for an owner or manager using the{" "}
              <span className="font-mono text-xs">business.manage</span> scope. Access tokens
              expire in about an hour. A refresh token is what keeps the link.
            </p>
            <p>
              A Places API key only searches public listings. It cannot change one. The id to
              link is <span className="font-mono text-xs">locations/…</span>, not a Places id.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-ink-secondary">
                Gemini API Key
              </span>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder={status?.geminiConfigured ? "Configured (enter to replace)" : "AIza..."}
                className="w-full h-9 px-3 font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-ink-secondary">
                OpenAI API Key
              </span>
              <input
                type="password"
                value={openaiApiKey}
                onChange={(e) => setOpenaiApiKey(e.target.value)}
                placeholder={status?.openaiConfigured ? "Configured (enter to replace)" : "sk-..."}
                className="w-full h-9 px-3 font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-ink-secondary">
                Google Places API Key
              </span>
              <input
                type="password"
                value={googlePlacesApiKey}
                onChange={(e) => setGooglePlacesApiKey(e.target.value)}
                placeholder={
                  status?.googlePlacesConfigured ? "Configured (enter to replace)" : "AIza..."
                }
                className="w-full h-9 px-3 font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium text-ink-secondary">
                Business Profile access token
              </span>
              <input
                type="password"
                value={gbpAccessToken}
                onChange={(e) => setGbpAccessToken(e.target.value)}
                placeholder={
                  status?.gbpOAuthConfigured ? "Saved (enter to replace)" : "ya29…"
                }
                autoComplete="off"
                className="w-full h-9 px-3 font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="font-medium text-ink-secondary">
                  Google OAuth Client ID
                </span>
                <input
                  type="text"
                  value={googleClientId}
                  onChange={(e) => setGoogleClientId(e.target.value)}
                  placeholder={
                    status?.googleOAuthClientConfigured
                      ? "Configured (enter to replace)"
                      : "123...apps.googleusercontent.com"
                  }
                  className="w-full h-9 px-3 font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-ink-secondary">
                  Google OAuth Client Secret
                </span>
                <input
                  type="password"
                  value={googleClientSecret}
                  onChange={(e) => setGoogleClientSecret(e.target.value)}
                  placeholder={
                    status?.googleOAuthClientConfigured
                      ? "Configured (enter to replace)"
                      : "GOCSPX-..."
                  }
                  className="w-full h-9 px-3 font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
              </label>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-ink-secondary">
                  Location for {businessName}
                </span>
                <div className="flex items-center gap-2">
                  {status?.googleOAuthClientConfigured && (
                    <a
                      href={`/api/auth/google?businessId=${encodeURIComponent(businessId)}&redirect=1`}
                      className="inline-flex items-center h-8 px-2.5 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px]"
                    >
                      Connect Google OAuth
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleFindLocations}
                    disabled={finding || !status?.gbpOAuthConfigured}
                    className="h-8 px-2.5 text-xs font-medium border border-[var(--rule)] rounded-[4px] text-ink cursor-pointer disabled:opacity-50"
                  >
                    {finding ? "Looking..." : "Find locations"}
                  </button>
                </div>
              </div>
              <p className="font-mono text-[11px] text-ink-tertiary">
                {locationName || "No location linked"}
              </p>
              {locationError && (
                <p className="text-[var(--critical)] leading-relaxed">{locationError}</p>
              )}
              {locations && locations.length === 0 && (
                <p>The token can see no Business Profile locations.</p>
              )}
              {locations && locations.length > 0 && (
                <ul className="border border-[var(--rule)] rounded-[4px] divide-y divide-[var(--rule)]">
                  {locations.map((location) => (
                    <li key={location.name} className="px-2.5 py-2 flex items-center justify-between gap-2">
                      <span>
                        <span className="block text-ink">{location.title}</span>
                        <span className="font-mono text-[11px] text-ink-muted">{location.name}</span>
                      </span>
                      <button
                        type="button"
                        disabled={binding === location.name}
                        onClick={() => handleBindLocation(location.name)}
                        className="h-8 px-2.5 text-xs font-medium text-white bg-[var(--signal)] rounded-[4px] cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {locationName === location.name ? "Linked" : "Link"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <KeywordResearchPanel
            business={business}
            placesKey={placesKey}
            modelConfigured={modelConfigured}
          />

          <div className="text-xs text-ink-secondary leading-relaxed space-y-2 border border-[var(--rule)] rounded-[4px] p-3 bg-[var(--map-soft)]">
            <p className="font-medium text-ink">Agency MCP</p>
            <p>
              With the app running, an agent can list clients, read the desk, run an audit, and
              pull the keyword brief. Add this server from the project folder. Use the full path
              to <span className="font-mono">mcp/server.mjs</span> if the agent does not start there.
            </p>
            <pre className="font-mono text-[11px] leading-relaxed text-ink bg-paper-elevated border border-[var(--rule)] rounded-[4px] p-2.5 overflow-x-auto">{`{
  "mcpServers": {
    "gbp-signal": {
      "command": "node",
      "args": ["mcp/server.mjs"],
      "env": { "GBP_SIGNAL_URL": "http://127.0.0.1:3000" }
    }
  }
}`}</pre>
          </div>

          {savedMsg && (
            <div className="flex items-center gap-1.5 text-xs text-[var(--signal)] font-medium">
              <CheckCircle2 className="w-4 h-4" />
              {savedMsg}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 text-xs font-medium border border-[var(--rule)] rounded-[4px] text-ink-secondary cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Connectors"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
