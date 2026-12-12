// All site content. Edit here, not in components.
// Dates are "YYYY-MM". Entries marked `placeholder: true` are made up: replace them.

export const profile = {
  name: "Jackson Ye",
  roles: ["Software engineer", "Founder of refern", "Artist"],
  bio: "I build tools for artists at Refern Labs, and I draw characters in between.",
  email: "jacksonye24@gmail.com",
};

export const links = [
  { label: "Resume", href: "/resume.pdf" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/jacksonn-ye/" },
  { label: "GitHub", href: "https://github.com/jaks024" },
  { label: "Email", href: "mailto:jacksonye24@gmail.com" },
];

// The object that floats in the pond for each part of my life.
export type PondObject = "brush" | "boat" | "bottle" | "hat";

export type Entry = {
  date: string;
  end?: string; // "YYYY-MM" or "present"
  when?: string; // overrides the date label
  title: string;
  org?: string;
  detail?: string;
  href?: string;
  placeholder?: boolean;
};

// The look the pond takes while a part is open: "day" is also the look for the intro.
export type PondTheme = "day" | "summer" | "fall" | "night";

export type Branch = {
  id: string;
  object: PondObject;
  theme: PondTheme;
  title: string;
  summary: string;
  stats?: string[];
  images?: string[]; // shown as small prints in the panel
  entries: Entry[];
};

export const branches: Branch[] = [
  {
    id: "art",
    theme: "night",
    object: "brush",
    title: "Art",
    summary: "Drawing since 2019. Character illustration, fan art and commissions.",
    images: [
      "/art/gjawfwcwkae7hdp.jpg",
      "/art/miku-nice-boat.jpg",
      "/art/faz1eeiwqaes0hp.jpg",
      "/art/ffjrx2gwiaa6cu6.jpg",
      "/art/gkfu2nmxwaado5n.jpg",
      "/art/ahri-pool-party.jpg",
      "/art/nyancatv4.jpg",
      "/art/4-jan6.jpg",
      "/art/84-comms-chompy-character.jpg",
    ],
    entries: [
      {
        date: "2019-01",
        when: "2019",
        title: "Started drawing",
        detail: "Picked up a pen and a tablet and drew a little every day.",
      },
      {
        date: "2021-03",
        title: "First commission",
        detail: "Opened commissions for character illustrations.",
        placeholder: true,
      },
      {
        date: "2022-10",
        title: "Halloween series",
        detail: "A spooky set of illustrations with full backgrounds.",
        placeholder: true,
      },
      {
        date: "2024-01",
        title: "84th commission",
        detail: "Still taking character commissions between everything else.",
        placeholder: true,
      },
    ],
  },
  {
    id: "work",
    theme: "summer",
    object: "boat",
    title: "Professional work",
    summary: "Software engineering, from Waterloo math to growth teams in fintech.",
    entries: [
      {
        date: "2020-09",
        end: "2025-04",
        when: "2020 – 2025",
        title: "University of Waterloo",
        detail: "Bachelor of Mathematics, Computational Mathematics, minor in Computing.",
      },
      {
        date: "2021-09",
        end: "2021-12",
        title: "Software Engineering Intern",
        org: "Bell & Howell",
        detail: "Built a scriptable software updater in C# that cut remote update time by 48%.",
      },
      {
        date: "2022-05",
        end: "2022-08",
        title: "Software Engineering Intern",
        org: "Geotab",
        detail: "Built a sync service for 30K+ GO devices and REST endpoints for over-the-air firmware updates.",
      },
      {
        date: "2023-01",
        end: "2023-05",
        title: "Software Engineering Intern",
        org: "Castodia (YC W20)",
        detail:
          "Rebuilt the Database Connector end to end for ~44K users. Cut the runtime of ~490K scheduled queries by 23%.",
      },
      {
        date: "2023-09",
        end: "2023-12",
        title: "Full Stack Software Engineering Intern",
        org: "Autodesk",
        detail: "Built new Project Design cards for the Insight platform with React and TypeScript.",
      },
      {
        date: "2025-08",
        end: "2026-06",
        title: "Software Engineer (L3), Growth & Onboarding",
        org: "Kikoff",
        detail:
          "Designed Kikoff's AI-assisted coding interview, closed a billing exploit, and ran 12+ A/B tests on onboarding and payments.",
      },
      {
        date: "2026-06",
        end: "2026-08",
        title: "Software Engineer (L4), Growth & Frontend",
        org: "Kikoff",
        detail:
          "Led the onboarding migration from SolidJS back to React and launched cash referrals across backend, web and mobile.",
      },
    ],
  },
  {
    id: "refern",
    theme: "day",
    object: "bottle",
    title: "refern & refdrop",
    summary: "Tools for artists. refern organizes references. refdrop takes in commission requests.",
    stats: ["23K+ users on v1", "400+ paying customers", "10 languages"],
    entries: [
      {
        date: "2023-02",
        end: "2025-09",
        title: "refern web (v1)",
        detail:
          "A web app for saving and organizing art references. Grew to 23K+ users and 300+ paying customers, with visual similarity search over 200K+ images.",
        href: "https://refern.app",
      },
      {
        date: "2025-09",
        title: "Started the refern desktop app",
        detail: "Rebuilt refern as a fast, local-first desktop app in Tauri, Rust and SQLite.",
      },
      {
        date: "2026-01",
        end: "present",
        title: "Founded Refern Labs",
        detail:
          "Desktop, web, clipper and cloud sharing. 400+ paying customers in 10 languages, 55+ releases.",
        href: "https://refern.app",
      },
      {
        date: "2026-10",
        end: "present",
        title: "Launched refdrop",
        detail:
          "Commission intake for artists: clients drop references through a link, no account needed.",
        href: "https://refdrop.to",
      },
    ],
  },
  {
    id: "hobby",
    theme: "fall",
    object: "hat",
    title: "Hobbies",
    summary: "Away from the desk: lifting, climbing, and slowly learning music.",
    entries: [
      {
        date: "2021-05",
        title: "Started lifting",
        detail: "Three days a week, most weeks.",
        placeholder: true,
      },
      {
        date: "2022-08",
        title: "First bouldering session",
        detail: "Fell off a V1 a lot. Came back the next week.",
        placeholder: true,
      },
      {
        date: "2024-06",
        title: "Sent a first V5",
        detail: "Took a whole summer of projecting.",
        placeholder: true,
      },
      {
        date: "2026-03",
        title: "Learning guitar",
        detail: "Chords first, then songs. Piano is next on the list.",
        placeholder: true,
      },
    ],
  },
];
