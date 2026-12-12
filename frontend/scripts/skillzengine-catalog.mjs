// SkillzEngine integration files, built from the same kata index and categories.json the
// app uses, so they can't drift from it. build-content.mjs writes them next to index.html:
//   kata-catalog.json             every kata, for SkillzEngine's sidebar and admin picker
//   learning-path-metadata.json   a ready-made path (Admin > Manage Paths > Autofill)
// The contract is in docs/skillzengine-embedded-mode.md.

/** Where the site is hosted. KATA_APP_URL overrides it, e.g. for a local preview. */
export const HOSTED_URL = "https://algorisys-oss.github.io/design-patterns-katas/";

// Same headings as the sidebar (src/components/sidebar.tsx).
const TRACK_NAME = { foundations: "Principles", gof: "Gang of Four", modern: "Modern Patterns" };

/** Families that have katas, in order, each with its katas in reading order. */
function sections(katas, categories) {
  return categories
    .map((category) => ({
      ...category,
      katas: katas.filter((k) => k.category === category.slug).sort((a, b) => a.sequence - b.sequence),
    }))
    .filter((section) => section.katas.length > 0)
    .map((section, i) => ({ ...section, number: i + 1 }));
}

export function buildKataCatalog(katas, categories) {
  const all = sections(katas, categories);
  return {
    version: 1,
    app: "design-patterns-katas",
    // A static site: progress goes through postMessage only, so SkillzEngine should not
    // put the learner's token in the iframe URL.
    capabilities: { needs_token: false },
    tracks: [...new Set(all.map((s) => s.track))].map((key) => ({
      key,
      name: TRACK_NAME[key] ?? key,
      prefix: "/kata",
    })),
    katas: all.flatMap((s) =>
      s.katas.map((k) => ({
        id: k.id,
        title: k.title,
        track: s.track,
        track_name: TRACK_NAME[s.track] ?? s.track,
        section: `${s.number}. ${s.label}`,
        path: `#/kata/${k.id}`,
        description: k.intent,
      })),
    ),
  };
}

/** One phase per family. Admins can trim or merge phases after autofilling the form. */
export function buildLearningPathMetadata(katas, categories, kataAppUrl = HOSTED_URL) {
  return {
    name: "Design Patterns Path",
    description:
      "Design patterns from first principles: SOLID, the 23 Gang of Four patterns, then modern concurrency, architecture, distributed, data, UI, deployment and AI patterns, compared side by side across languages.",
    role: "software-engineer",
    tech_stack: ["Design Patterns", "Software Architecture", "Object-Oriented Design"],
    kata_app_url: kataAppUrl,
    is_active: true,
    phases: sections(katas, categories).map((s) => ({
      id: `design-patterns-phase-${s.number}-${s.slug}`,
      name: `Phase ${s.number}: ${s.label}`,
      description: s.blurb,
      kata_ids: s.katas.map((k) => k.id),
      passing_score: 60,
      order: s.number,
    })),
  };
}
