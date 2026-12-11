import crypto from "node:crypto";
import {
  createBusiness,
  createPost,
  createQna,
  createReview,
  listBusinesses,
  listReviews,
  replaceAgentFixes,
  saveAuditReport,
} from "./db";
import { runAuditAgent } from "./agents/audit-agent";
import { generateFixProposals } from "./agents/fix-agent";

let seedingPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (listBusinesses().length > 0) return;
  if (seedingPromise) return seedingPromise;

  seedingPromise = (async () => {
    if (listBusinesses().length > 0) return;

    // Demo Client 1: Apex Dental & Implant Studio (High opportunity, ~48 score)
    const dental = createBusiness({
      slug: "apex-dental-austin",
      name: "Apex Dental & Implant Studio",
      primaryCategory: "Dentist",
      secondaryCategories: [],
      address: "2410 South Lamar Blvd, Suite 120",
      city: "Austin",
      state: "TX",
      postalCode: "78704",
      country: "US",
      serviceArea: "South Austin, Zilker, Barton Hills",
      phone: "+1 (512) 555-0148",
      website: "https://apexdentalaustin.example.com",
      description:
        "Modern family and cosmetic dentistry clinic offering checkups, cleanings, and tooth replacements.",
      hours: {
        Mon: "08:00 - 17:00",
        Tue: "08:00 - 17:00",
        Wed: "08:00 - 17:00",
        Thu: "08:00 - 17:00",
        Fri: "08:00 - 14:00",
      },
      attributes: ["Accepts new patients"],
      services: [
        { name: "Dental Implants" },
        { name: "Routine Cleaning", price: "$129" },
      ],
      targetKeywords: [
        "dental implants Austin",
        "emergency dentist Austin",
        "cosmetic dentist 78704",
        "invisalign Austin",
      ],
      photosCount: 6,
      postsCount: 0,
      qnaCount: 1,
      averageRating: 4.3,
      reviewCount: 28,
      isVerified: true,
      mapsUrl: "https://maps.google.com/?cid=1029384756",
      placeId: "ChIJ_apex_dental_austin",
      gbpConnected: false,
    });

    createReview({
      id: crypto.randomUUID(),
      businessId: dental.id,
      authorName: "Elena Ramirez",
      rating: 5,
      comment:
        "Dr. Patel explained every step of my dental implant procedure and the front desk made insurance super easy.",
      reviewDate: "2026-12-04",
      sentiment: "positive",
      replyText: "",
      draftReplyText: "",
      replyTone: "warm_local",
      replyStatus: "unanswered",
      keywordsUsed: [],
    });

    createReview({
      id: crypto.randomUUID(),
      businessId: dental.id,
      authorName: "Marcus Thorne",
      rating: 2,
      comment:
        "Care was fine once I got in, but I waited 40 minutes past my 9am Invisalign consultation with no update.",
      reviewDate: "2026-12-01",
      sentiment: "negative",
      replyText: "",
      draftReplyText: "",
      replyTone: "service_recovery",
      replyStatus: "unanswered",
      keywordsUsed: [],
    });

    createReview({
      id: crypto.randomUUID(),
      businessId: dental.id,
      authorName: "Priya Nair",
      rating: 5,
      comment:
        "Got me in same-day for a chipped front tooth emergency. Painless fix and super clean studio on South Lamar.",
      reviewDate: "2026-11-22",
      sentiment: "positive",
      replyText:
        "Thank you Priya! We are glad our South Lamar team could restore your smile quickly.",
      draftReplyText: "",
      replyTone: "warm_local",
      replyStatus: "published",
      keywordsUsed: ["South Lamar", "emergency"],
    });

    createQna({
      id: crypto.randomUUID(),
      businessId: dental.id,
      question: "Is there parking behind the South Lamar building?",
      answer:
        "Yes, complimentary patient parking is available directly behind Suite 120 off Goodrich Ave.",
      targetKeyword: "dentist Austin",
      status: "published",
      createdAt: new Date().toISOString(),
    });

    const dentalReviews = listReviews(dental.id);
    const dentalAudit = await runAuditAgent({ business: dental, reviews: dentalReviews });
    saveAuditReport(dentalAudit);
    const dentalFixes = await generateFixProposals(dental, dentalAudit);
    replaceAgentFixes(dental.id, dentalFixes);

    // Demo Client 2: Harbor Roasters & Sourdough (Partially optimized, ~75 score)
    const cafe = createBusiness({
      slug: "harbor-roasters-seattle",
      name: "Harbor Roasters & Sourdough",
      primaryCategory: "Coffee Shop",
      secondaryCategories: ["Bakery", "Espresso Bar"],
      address: "118 Western Ave",
      city: "Seattle",
      state: "WA",
      postalCode: "98101",
      country: "US",
      serviceArea: "Downtown Seattle, Pike Place, Belltown",
      phone: "+1 (206) 555-0192",
      website:
        "https://harborroasters.example.com/?utm_source=google&utm_medium=organic&utm_campaign=gbp_profile",
      description:
        "Harbor Roasters & Sourdough is an independent specialty coffee shop and artisan bakery in downtown Seattle near Pike Place. We roast single-origin espresso weekly and bake naturally leavened sourdough loaves, croissants, and seasonal pastries every morning with fast Wi-Fi and patio seating.",
      hours: {
        Mon: "06:30 - 18:00",
        Tue: "06:30 - 18:00",
        Wed: "06:30 - 18:00",
        Thu: "06:30 - 18:00",
        Fri: "06:30 - 19:00",
        Sat: "07:00 - 19:00",
        Sun: "07:30 - 17:00",
      },
      attributes: ["Free Wi-Fi", "Outdoor seating", "Takeout", "NFC mobile payments"],
      services: [
        {
          name: "Single-Origin Espresso & Pour Over",
          description:
            "Small-batch ethically sourced espresso and hand-poured single-origin coffee roasted in Seattle.",
        },
        {
          name: "Artisan Sourdough Loaves",
          description:
            "Naturally fermented country sourdough and seeded rye loaves baked fresh every morning at 6am.",
        },
        {
          name: "Office Coffee Catering",
          description:
            "Insulated batch brew boxes and pastry platters delivered across downtown Seattle.",
        },
      ],
      targetKeywords: [
        "best coffee shop Seattle",
        "artisan sourdough Seattle",
        "coffee near Pike Place",
      ],
      photosCount: 22,
      postsCount: 1,
      qnaCount: 2,
      averageRating: 4.8,
      reviewCount: 142,
      isVerified: true,
      mapsUrl: "https://maps.google.com/?cid=5544332211",
      placeId: "ChIJ_harbor_roasters_sea",
      gbpConnected: true,
    });

    createReview({
      id: crypto.randomUUID(),
      businessId: cafe.id,
      authorName: "Hannah Brooks",
      rating: 5,
      comment:
        "Best cardamom bun and pour-over near Pike Place! Quiet corner tables for morning work.",
      reviewDate: "2026-12-06",
      sentiment: "positive",
      replyText: "",
      draftReplyText: "",
      replyTone: "warm_local",
      replyStatus: "unanswered",
      keywordsUsed: [],
    });

    createPost({
      id: crypto.randomUUID(),
      businessId: cafe.id,
      postType: "offer",
      title: "Winter Reserve Ethiopian Pour-Over Flight",
      body: "Stop by Harbor Roasters on Western Ave this week for our single-origin washed Ethiopian flight paired with warm sourdough focaccia.",
      ctaType: "LEARN_MORE",
      ctaUrl: cafe.website,
      targetKeyword: "best coffee shop Seattle",
      status: "published",
      scheduledFor: "2026-12-03",
      createdAt: new Date().toISOString(),
    });

    const cafeReviews = listReviews(cafe.id);
    const cafeAudit = await runAuditAgent({ business: cafe, reviews: cafeReviews });
    saveAuditReport(cafeAudit);
    const cafeFixes = await generateFixProposals(cafe, cafeAudit);
    replaceAgentFixes(cafe.id, cafeFixes);
  })();

  await seedingPromise;
  seedingPromise = null;
}
