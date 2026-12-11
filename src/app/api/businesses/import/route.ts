import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createBusiness, createReview } from "@/lib/db";
import { parseBusinessUpload } from "@/lib/parser";
import { lookupGooglePlace } from "@/lib/agents/gbp-connector";
import { runFullAuditAndGenerateFixes } from "@/lib/workspace-service";

const ImportSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("upload"),
    content: z.string().min(3),
  }),
  z.object({
    mode: z.literal("places"),
    query: z.string().min(2),
  }),
]);

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = ImportSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid import request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.mode === "places") {
      const lookup = await lookupGooglePlace(parsed.data.query);
      if (!lookup.found || !lookup.business) {
        return NextResponse.json({ error: lookup.message }, { status: 422 });
      }
      const created = createBusiness({
        name: lookup.business.name || parsed.data.query,
        primaryCategory: lookup.business.primaryCategory || "Local Business",
        secondaryCategories: [],
        address: lookup.business.address || "",
        city: lookup.business.city || "",
        state: lookup.business.state || "",
        postalCode: lookup.business.postalCode || "",
        country: "US",
        serviceArea: "",
        phone: lookup.business.phone || "",
        website: lookup.business.website || "",
        description: lookup.business.description || "",
        hours: {},
        attributes: [],
        services: [],
        targetKeywords: [],
        photosCount: 0,
        postsCount: 0,
        qnaCount: 0,
        averageRating: lookup.business.averageRating || 0,
        reviewCount: lookup.business.reviewCount || 0,
        isVerified: false,
        mapsUrl: lookup.business.mapsUrl || "",
        placeId: lookup.business.placeId || "",
        gbpLocationName: "",
        gbpConnected: false,
      });

      for (const rev of lookup.reviews || []) {
        createReview({
          id: crypto.randomUUID(),
          businessId: created.id,
          authorName: rev.authorName,
          rating: rev.rating,
          comment: rev.comment,
          reviewDate: rev.reviewDate,
          sentiment:
            rev.rating >= 4 ? "positive" : rev.rating === 3 ? "neutral" : "negative",
          replyText: "",
          draftReplyText: "",
          replyTone: rev.rating <= 3 ? "service_recovery" : "warm_local",
          replyStatus: "unanswered",
          keywordsUsed: [],
        });
      }

      const workspace = await runFullAuditAndGenerateFixes(created.id);
      return NextResponse.json(
        { workspace, sourceFormat: "places", message: lookup.message },
        { status: 201 }
      );
    }

    const extracted = parseBusinessUpload(parsed.data.content);
    const created = createBusiness(extracted.business);

    for (const rev of extracted.reviews) {
      createReview({
        id: crypto.randomUUID(),
        businessId: created.id,
        authorName: rev.authorName,
        rating: rev.rating,
        comment: rev.comment,
        reviewDate: rev.reviewDate || new Date().toISOString().slice(0, 10),
        sentiment:
          rev.rating >= 4 ? "positive" : rev.rating === 3 ? "neutral" : "negative",
        replyText: "",
        draftReplyText: "",
        replyTone: rev.rating <= 3 ? "service_recovery" : "warm_local",
        replyStatus: "unanswered",
        keywordsUsed: [],
      });
    }

    const workspace = await runFullAuditAndGenerateFixes(created.id);
    return NextResponse.json(
      { workspace, sourceFormat: extracted.sourceFormat },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import business" },
      { status: 400 }
    );
  }
}
