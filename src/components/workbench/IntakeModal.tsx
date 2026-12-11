"use client";

import { useState } from "react";
import { FileUp, Globe, Plus, Sparkles, X } from "lucide-react";
import type { BusinessWorkspace } from "@/lib/types";

interface IntakeModalProps {
  open: boolean;
  placesConfigured?: boolean;
  onOpenSettings?: () => void;
  onClose: () => void;
  onCreated: (workspace: BusinessWorkspace) => void;
}

const SAMPLE_JSON = JSON.stringify(
  {
    name: "Summit Plumbing & Drain",
    primaryCategory: "Plumber",
    secondaryCategories: [],
    address: "482 Oakridge Ave",
    city: "Denver",
    state: "CO",
    postalCode: "80204",
    phone: "+1 (303) 555-0174",
    website: "https://summitplumbingdenver.example.com",
    description: "Licensed plumbing repairs and drain cleaning in Denver.",
    hours: {
      Mon: "07:00 - 19:00",
      Tue: "07:00 - 19:00",
      Wed: "07:00 - 19:00",
      Thu: "07:00 - 19:00",
      Fri: "07:00 - 19:00",
    },
    attributes: ["On-site services"],
    services: ["Emergency Leak Repair", "Water Heater Installation"],
    targetKeywords: [
      "emergency plumber Denver",
      "drain cleaning Denver",
      "water heater repair 80204",
    ],
    photosCount: 4,
    postsCount: 0,
    qnaCount: 0,
    averageRating: 4.4,
    reviewCount: 19,
    reviews: [
      {
        authorName: "Kieran Vance",
        rating: 5,
        comment:
          "Fixed our burst pipe in under two hours on a Friday morning. Transparent price!",
        reviewDate: "2026-12-05",
      },
    ],
  },
  null,
  2
);

export function IntakeModal({
  open,
  placesConfigured = false,
  onOpenSettings,
  onClose,
  onCreated,
}: IntakeModalProps) {
  const [mode, setMode] = useState<"upload" | "guided" | "places">("upload");
  const [uploadText, setUploadText] = useState("");
  const [placesQuery, setPlacesQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Guided form state
  const [name, setName] = useState("");
  const [primaryCategory, setPrimaryCategory] = useState("");
  const [city, setCity] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");
  const [servicesText, setServicesText] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [photosCount, setPhotosCount] = useState(5);
  const [reviewCount, setReviewCount] = useState(12);
  const [averageRating, setAverageRating] = useState(4.4);

  if (!open) return null;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setUploadText(text);
    setError(null);
  }

  async function handleSubmitUpload(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/businesses/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "upload", content: uploadText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload import failed");
      onCreated(data.workspace);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitGuided(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          primaryCategory,
          city,
          state: stateCode,
          address,
          phone,
          website,
          description,
          services: servicesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => ({ name: s })),
          targetKeywords: keywordsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          photosCount,
          reviewCount,
          averageRating,
          isVerified: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save business");
      onCreated(data.workspace);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save business");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitPlaces(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/businesses/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "places", query: placesQuery }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Google Places lookup failed");
      onCreated(data.workspace);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Places lookup failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4 overflow-y-auto">
      <div className="ledger-card w-full max-w-2xl bg-paper-elevated overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-[var(--rule)] flex items-center justify-between bg-paper-recessed">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-ink">
              Add a business
            </h2>
            <p className="text-xs text-ink-tertiary">
              The audit runs as soon as the listing is in.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 inline-flex items-center justify-center rounded-[4px] hover:bg-paper-inset text-ink-secondary cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 border-b border-[var(--rule)] flex items-center gap-2 bg-paper">
          {[
            { id: "upload", label: "Upload", icon: FileUp },
            { id: "guided", label: "Type it in", icon: Plus },
            { id: "places", label: "Search Google", icon: Globe },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id as typeof mode);
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 cursor-pointer ${
                  active
                    ? "border-[var(--signal)] text-[var(--signal)]"
                    : "border-transparent text-ink-tertiary hover:text-ink"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-5">
          {error && (
            <div className="mb-4 p-3 text-xs text-[var(--critical)] bg-[var(--critical-soft)] border border-[rgba(185,28,28,0.22)] rounded-[4px]">
              {error}
            </div>
          )}

          {mode === "upload" && (
            <form onSubmit={handleSubmitUpload} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-paper-recessed hover:bg-paper-inset border border-[var(--rule)] rounded-[4px] cursor-pointer">
                  <FileUp className="w-3.5 h-3.5 text-[var(--signal)]" />
                  <span>Choose .json / .csv / .txt file</span>
                  <input
                    type="file"
                    accept=".json,.csv,.txt"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setUploadText(SAMPLE_JSON)}
                  className="text-xs font-medium text-[var(--signal)] hover:underline cursor-pointer"
                >
                  Load sample GBP export
                </button>
              </div>

              <textarea
                rows={10}
                value={uploadText}
                onChange={(e) => setUploadText(e.target.value)}
                required
                placeholder={`Paste JSON, CSV (name,category,city,phone,website,description...), or key-value lines:\nName: Bright Smile Dental\nCategory: Dentist\nCity: Seattle\nPhone: (206) 555-0123`}
                className="w-full p-3 text-xs font-mono bg-paper-recessed border border-[var(--rule)] rounded-[4px] text-ink focus:outline-none focus:border-[var(--signal)]"
              />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 text-xs font-medium border border-[var(--rule)] rounded-[4px] text-ink-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !uploadText.trim()}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {busy ? "Auditing..." : "Import and audit"}
                </button>
              </div>
            </form>
          )}

          {mode === "guided" && (
            <form onSubmit={handleSubmitGuided} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Business Name *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
                <input
                  type="text"
                  required
                  placeholder="Primary Category (e.g. Dentist, Plumber) *"
                  value={primaryCategory}
                  onChange={(e) => setPrimaryCategory(e.target.value)}
                  className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
                <input
                  type="text"
                  placeholder="Street Address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={stateCode}
                    onChange={(e) => setStateCode(e.target.value)}
                    className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
                <input
                  type="text"
                  placeholder="Website URL"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="h-9 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
              </div>

              <textarea
                rows={3}
                placeholder="Current GBP Description (leave brief or empty to have the agent optimize)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-2.5 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Services (comma separated)"
                  value={servicesText}
                  onChange={(e) => setServicesText(e.target.value)}
                  className="h-9 px-3 text-xs bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
                <input
                  type="text"
                  placeholder="Target Local Keywords (comma separated)"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  className="h-9 px-3 text-xs bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="text-ink-tertiary font-mono">Photos</span>
                  <input
                    type="number"
                    min={0}
                    value={photosCount}
                    onChange={(e) => setPhotosCount(Number(e.target.value))}
                    className="w-full h-8 px-2.5 bg-paper-recessed border border-[var(--rule)] rounded-[4px] font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-tertiary font-mono">Reviews</span>
                  <input
                    type="number"
                    min={0}
                    value={reviewCount}
                    onChange={(e) => setReviewCount(Number(e.target.value))}
                    className="w-full h-8 px-2.5 bg-paper-recessed border border-[var(--rule)] rounded-[4px] font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-ink-tertiary font-mono">Avg Rating</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    step={0.1}
                    value={averageRating}
                    onChange={(e) => setAverageRating(Number(e.target.value))}
                    className="w-full h-8 px-2.5 bg-paper-recessed border border-[var(--rule)] rounded-[4px] font-mono"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 text-xs font-medium border border-[var(--rule)] rounded-[4px] text-ink-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {busy ? "Auditing..." : "Create and audit"}
                </button>
              </div>
            </form>
          )}

          {mode === "places" && !placesConfigured && (
            <div className="space-y-3">
              <p className="text-sm text-ink-secondary">
                Search needs a Google Places API key. You can still upload an export or type the listing in.
              </p>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="btn-transition inline-flex items-center h-10 px-3.5 text-sm font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer"
                >
                  Add Places key
                </button>
              )}
            </div>
          )}

          {mode === "places" && placesConfigured && (
            <form onSubmit={handleSubmitPlaces} className="space-y-3">
              <p className="text-sm text-ink-secondary">
                Search by business name and city.
              </p>
              <input
                type="text"
                required
                placeholder="e.g. Joe's Pizza Greenwich Village New York"
                value={placesQuery}
                onChange={(e) => setPlacesQuery(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-paper-recessed border border-[var(--rule)] rounded-[4px]"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 px-4 text-xs font-medium border border-[var(--rule)] rounded-[4px] text-ink-secondary cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-medium text-white bg-[var(--signal)] hover:bg-[var(--signal-hover)] rounded-[4px] cursor-pointer disabled:opacity-50"
                >
                  <Globe className="w-3.5 h-3.5" />
                  {busy ? "Fetching..." : "Fetch and audit"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
