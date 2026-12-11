import type { BusinessProfile, BusinessServiceItem } from "../types";

export interface VerticalKnowledge {
  schemaType: string;
  secondaryCategories: string[];
  recommendedAttributes: string[];
  defaultServices: BusinessServiceItem[];
  keywordTemplates: string[];
  qnaTemplates: Array<{ q: string; a: string; kw: string }>;
}

const VERTICAL_MAP: Array<{ match: RegExp; data: VerticalKnowledge }> = [
  {
    match: /dent|ortho|implant|endodont|dental/i,
    data: {
      schemaType: "Dentist",
      secondaryCategories: [
        "Cosmetic Dentist",
        "Dental Implants Periodontist",
        "Emergency Dental Service",
        "Teeth Whitening Service",
      ],
      recommendedAttributes: [
        "Wheelchair accessible entrance",
        "Accepts new patients",
        "Appointment required",
        "Credit cards accepted",
        "Financing available",
        "Restroom available",
      ],
      defaultServices: [
        {
          name: "Dental Implants",
          description:
            "Single-tooth and full-arch titanium dental implants with 3D CBCT guided placement and custom porcelain crowns.",
        },
        {
          name: "Invisalign Clear Aligners",
          description:
            "Discreet digital-scan clear aligner orthodontics tailored for teens and adults with flexible monthly plans.",
        },
        {
          name: "Emergency Dental Care",
          description:
            "Same-day appointments for severe toothaches, broken crowns, knocked-out teeth, and urgent dental infections.",
        },
        {
          name: "Porcelain Veneers & Whitening",
          description:
            "Custom shade-matched porcelain veneers and in-office sensitivity-free enamel whitening.",
        },
      ],
      keywordTemplates: [
        "dentist in {city}",
        "dental implants {city}",
        "emergency dentist {city}",
        "invisalign {city}",
        "cosmetic dentist near me",
      ],
      qnaTemplates: [
        {
          q: "Do you accept walk-ins or same-day dental emergencies in {city}?",
          a: "Yes, {name} reserves daily slots for same-day emergency dental care in {city}, including toothaches, chipped teeth, and lost crowns. Call {phone} before arriving so our clinical team can prepare.",
          kw: "emergency dentist {city}",
        },
        {
          q: "Do you offer payment plans or dental financing for implants and Invisalign?",
          a: "Yes, we accept major PPO dental insurance plans and offer 0% APR flexible monthly financing for dental implants, veneers, and Invisalign clear aligners.",
          kw: "dental implants {city}",
        },
      ],
    },
  },
  {
    match: /coffee|cafe|bakery|roast|restaurant|bistro|pizza|food/i,
    data: {
      schemaType: "CafeOrCoffeeShop",
      secondaryCategories: [
        "Espresso Bar",
        "Bakery",
        "Breakfast Restaurant",
        "Coffee Roasters",
      ],
      recommendedAttributes: [
        "Outdoor seating",
        "Free Wi-Fi",
        "Takeout",
        "Dine-in",
        "Wheelchair accessible entrance",
        "NFC mobile payments",
      ],
      defaultServices: [
        {
          name: "Single-Origin Pour Over & Espresso",
          description:
            "Small-batch ethically sourced espresso and hand-poured single-origin coffee roasted fresh weekly.",
        },
        {
          name: "Artisan Sourdough & Pastries",
          description:
            "Naturally leavened sourdough loaves, laminated croissants, and seasonal morning pastries baked at dawn.",
        },
        {
          name: "Office & Event Coffee Catering",
          description:
            "Insulated batch-brew coffee travelers and pastry platters delivered across {city} for team meetings.",
        },
      ],
      keywordTemplates: [
        "best coffee shop {city}",
        "specialty espresso {city}",
        "artisan bakery {city}",
        "coffee with wifi near me",
        "fresh sourdough {city}",
      ],
      qnaTemplates: [
        {
          q: "Do you have Wi-Fi and laptop-friendly seating?",
          a: "Yes! {name} offers complimentary high-speed Wi-Fi, power outlets along the main counter, and quiet indoor plus covered patio seating in {city}.",
          kw: "coffee with wifi near me",
        },
        {
          q: "Do you offer dairy-free milk alternatives or gluten-free pastries?",
          a: "Yes, we craft all espresso drinks with oat, almond, or soy milk at no extra surcharge and stock daily gluten-friendly baked options.",
          kw: "best coffee shop {city}",
        },
      ],
    },
  },
  {
    match: /hvac|heating|cooling|air conditioning|furnace/i,
    data: {
      schemaType: "HVACBusiness",
      secondaryCategories: [
        "Air Conditioning Repair Service",
        "Heating Contractor",
        "Furnace Repair Service",
        "Air Duct Cleaning Service",
      ],
      recommendedAttributes: [
        "24/7 emergency service",
        "Online estimates",
        "On-site services",
        "Financing available",
        "Credit cards accepted",
      ],
      defaultServices: [
        {
          name: "AC Repair & Diagnostics",
          description:
            "Same-day air conditioning diagnostics and refrigerant/compressor repair across {city} with upfront flat-rate quotes.",
        },
        {
          name: "Furnace & Heat Pump Installation",
          description:
            "High-efficiency HVAC system sizing, replacement, and seasonal heating tune-ups backed by multi-year warranties.",
        },
        {
          name: "24/7 Emergency HVAC Dispatch",
          description:
            "Rapid-response licensed technicians serving {city} homeowners nights and weekends.",
        },
      ],
      keywordTemplates: [
        "ac repair {city}",
        "hvac contractor {city}",
        "emergency heating repair {city}",
        "furnace installation near me",
      ],
      qnaTemplates: [
        {
          q: "Do you offer 24/7 emergency AC or heating repair in {city}?",
          a: "Yes, {name} dispatches licensed HVAC technicians across {city} 24/7 for no-cool and no-heat emergencies. Call {phone} for immediate dispatch.",
          kw: "ac repair {city}",
        },
        {
          q: "Do you provide upfront estimates and HVAC replacement financing?",
          a: "Yes, we provide written flat-rate quotes before any repair begins and offer monthly financing on new high-efficiency HVAC installations.",
          kw: "hvac contractor {city}",
        },
      ],
    },
  },
  {
    match: /clinic|medspa|med spa|medical|dermat|chiro|physio|urgent care|health/i,
    data: {
      schemaType: "MedicalClinic",
      secondaryCategories: [
        "Walk-In Clinic",
        "Medical Spa",
        "Wellness Center",
        "Diagnostic Center",
      ],
      recommendedAttributes: [
        "Accepts new patients",
        "Wheelchair accessible entrance",
        "Appointment required",
        "Telehealth available",
        "Credit cards accepted",
      ],
      defaultServices: [
        {
          name: "Primary & Preventive Consultation",
          description:
            "Comprehensive patient evaluation and personalized care plans in {city} with minimal wait times.",
        },
        {
          name: "Same-Day Acute Care Visit",
          description:
            "Prompt diagnostic appointments for urgent non-life-threatening symptoms and follow-up labs.",
        },
        {
          name: "Preventive Wellness & Aesthetics",
          description:
            "Evidence-based skin, metabolic, and preventive longevity treatments delivered by licensed clinicians.",
        },
      ],
      keywordTemplates: [
        "medical clinic {city}",
        "walk in clinic {city}",
        "med spa {city}",
        "clinic accepting new patients near me",
      ],
      qnaTemplates: [
        {
          q: "Is {name} accepting new patients and walk-in visits in {city}?",
          a: "Yes, {name} welcomes new patients in {city} with same-week consultations and limited daily same-day slots. Call {phone} or book online.",
          kw: "clinic accepting new patients near me",
        },
        {
          q: "Which insurance plans or HSA/FSA cards do you accept?",
          a: "We accept major PPO plans for covered medical visits and HSA/FSA cards for eligible treatments.",
          kw: "medical clinic {city}",
        },
      ],
    },
  },
  {
    match: /plumb|electric|roof|clean|repair|contractor|landscap|auto/i,
    data: {
      schemaType: "HomeAndConstructionBusiness",
      secondaryCategories: [
        "Emergency Service",
        "Water Heater Installation & Repair",
        "Drain Cleaning Service",
        "Maintenance Contractor",
      ],
      recommendedAttributes: [
        "On-site services",
        "Online estimates",
        "24/7 emergency service",
        "Licensed & insured",
        "Credit cards accepted",
      ],
      defaultServices: [
        {
          name: "24/7 Emergency Repair",
          description:
            "Rapid-dispatch licensed technicians serving {city} and surrounding neighborhoods with upfront flat-rate pricing.",
        },
        {
          name: "Preventive Inspection & Tune-Up",
          description:
            "Comprehensive 24-point safety and efficiency inspection to prevent costly breakdowns.",
        },
        {
          name: "Full System Replacement",
          description:
            "Energy-efficient equipment upgrades backed by multi-year parts and labor warranties.",
        },
      ],
      keywordTemplates: [
        "{cat} {city}",
        "emergency {cat} {city}",
        "licensed {cat} near me",
        "best {cat} in {city}",
      ],
      qnaTemplates: [
        {
          q: "Do you charge for estimates or dispatch across {city}?",
          a: "{name} provides transparent upfront quotes before any work begins across {city} and nearby suburbs. Call {phone} for same-day availability.",
          kw: "{cat} {city}",
        },
      ],
    },
  },
];

const DEFAULT_KNOWLEDGE: VerticalKnowledge = {
  schemaType: "LocalBusiness",
  secondaryCategories: [
    "Consultant",
    "Service Establishment",
    "Local Specialist",
  ],
  recommendedAttributes: [
    "Wheelchair accessible entrance",
    "Online appointments",
    "Credit cards accepted",
    "Free consultation",
    "Locally owned",
  ],
  defaultServices: [
    {
      name: "Core Consultation & Assessment",
      description:
        "Personalized 1-on-1 assessment in {city} tailored to your goals with transparent upfront pricing.",
    },
    {
      name: "Custom Full-Service Package",
      description:
        "End-to-end delivery handled by experienced local specialists with guaranteed turnaround times.",
    },
  ],
  keywordTemplates: [
    "{cat} {city}",
    "best {cat} in {city}",
    "{cat} near me",
    "top rated {cat} {city}",
  ],
  qnaTemplates: [
    {
      q: "How do I book an appointment or request a quote with {name}?",
      a: "You can book directly through our website or call us at {phone} during business hours. We proudly serve customers throughout {city}.",
      kw: "{cat} {city}",
    },
    {
      q: "What areas around {city} do you serve?",
      a: "{name} serves {city} and surrounding communities. Check our Google Business Profile hours or reach out for custom scheduling.",
      kw: "best {cat} in {city}",
    },
  ],
};

export function getVerticalKnowledge(primaryCategory: string): VerticalKnowledge {
  const found = VERTICAL_MAP.find((entry) => entry.match.test(primaryCategory));
  return found ? found.data : DEFAULT_KNOWLEDGE;
}

export function interpolateTemplate(
  template: string,
  business: Pick<BusinessProfile, "name" | "primaryCategory" | "city" | "phone">
): string {
  const city = business.city || "your area";
  const cat = business.primaryCategory.toLowerCase();
  const phone = business.phone || "our front desk";
  return template
    .replaceAll("{name}", business.name)
    .replaceAll("{city}", city)
    .replaceAll("{cat}", cat)
    .replaceAll("{phone}", phone);
}
