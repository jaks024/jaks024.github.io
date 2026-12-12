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
export type PondObject = "palette" | "laptop" | "bottle" | "hat";

export type Entry = {
  date?: string; // "YYYY-MM"; left out for things with no date, such as hobbies
  end?: string; // "YYYY-MM" or "present"
  when?: string; // overrides the date label
  title: string;
  org?: string;
  detail?: string;
  href?: string;
  placeholder?: boolean;
};

// The look the pond takes while a part is open: "day" is also the look for the intro.
export type PondTheme = "day" | "summer" | "fall" | "night" | "winter";

export type Branch = {
  id: string;
  object: PondObject;
  theme: PondTheme;
  title: string;
  summary: string;
  note?: string; // a short line shown above the entries
  noteLink?: { text: string; href: string }; // turns this part of the note into a link
  links?: { label: string; href: string }[]; // shown under the title
  images?: string[]; // shown as small prints in the panel; each opens full size
  entries: Entry[];
};

export const branches: Branch[] = [
  {
    id: "art",
    theme: "night",
    object: "palette",
    title: "Art",
    summary: "Drawing since 2019. Character illustration, fan art and commissions.",
    links: [
      { label: "x", href: "https://x.com/jaks024/" },
      { label: "instagram", href: "https://www.instagram.com/jaks024/" },
    ],
    images: [
      "/art/gu63s-8xaaaq-ae.jpg",
      "/art/gww20dyweaailns.jpg",
      "/art/piece-20e1b8b9.jpg",
      "/art/gvtctvfxaaas7be.jpg",
      "/art/gpmnt-xwyaatutq.jpg",
      "/art/piece-2b79e5d0.jpg",
      "/art/hmzsycnb0aalm1z.jpg",
      "/art/gp-i-1xwoaafxjr.jpg",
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
    entries: [],
  },
  {
    id: "work",
    theme: "summer",
    object: "laptop",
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
    theme: "winter",
    object: "bottle",
    title: "works",
    summary: "Tools for artists. refern organizes references. refdrop takes in commission requests.",
    note: "refern labs is what I have worked on in my spare time since 2023. These are its products.",
    noteLink: { text: "refern labs", href: "https://refern.app/labs" },
    entries: [
      { date: "2023-02", end: "2025-09", title: "refern web", href: "https://refern.app/origin" },
      { date: "2026-01", end: "present", title: "refern desktop", href: "https://refern.app" },
      { date: "2026-10", end: "present", title: "refdrop", href: "https://refdrop.to" },
    ],
  },
  {
    id: "hobby",
    theme: "fall",
    object: "hat",
    title: "Hobbies",
    summary: "Away from the desk.",
    // Hobbies have no dates. The panel shows entries last first, so this list is stored
    // in reverse of how it reads.
    entries: [
      { title: "learning languages" },
      { title: "cooking" },
      { title: "reading" },
      { title: "working out" },
      { title: "bouldering" },
      { title: "gaming" },
      { title: "art" },
    ],
  },
];
