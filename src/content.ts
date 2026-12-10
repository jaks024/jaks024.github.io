// Site content, carried over from the old site. Edit here, not in components.

export const profile = {
  name: "Jackson Ye",
  greeting: "Hi there! 👋",
  bio: [
    "Thanks for visiting my page! Here are my personal projects and artworks. Feel free to check them out!",
    "I'm currently a 4th year student (4A) at the University of Waterloo majoring in Computational Mathematics with minors in Computing and Combinatorics & Optimization.",
    "Current main hobbies/focus: working out, drawing, bouldering, and working on refern. (check it out in the projects section!)",
    "Want to (in the future): learn piano/guitar, singing, dancing, and produce music.",
    "Feel free to shoot me a message via any of the contacts below. I'm down to chat about anything! 😄",
  ],
};

export const links = [
  { label: "Email", href: "mailto:jackson.ye@uwaterloo.ca" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/jacksonn-ye/" },
  { label: "GitHub", href: "https://github.com/jaks024/" },
];

export type Project = {
  name: string;
  description: string;
  tech: string[];
  href: string;
};

export const projects: Project[] = [
  {
    name: "refern. (current focus)",
    description:
      "Refern lets you save, create, find, organize, moodboard & share curated art references so that you can focus on creating your best work.",
    tech: ["React", "TypeScript", "Express", "Tailwind CSS", "MongoDB", "GCP"],
    href: "https://github.com/jaks024/refern-client",
  },
  {
    name: "ExpV2",
    description:
      "Simplified and redesigned personal monthly income & expense manager with Google Cloud integration (Mflow successor)",
    tech: ["React", "TypeScript", "HTML", "CSS", "Firebase", "Google OAuth"],
    href: "https://github.com/jaks024/expv2",
  },
  {
    name: "gwagon",
    description: "A containerized, serverless backend to access Google Drive API",
    tech: ["Express", "TypeScript", "Docker", "Google Cloud Run"],
    href: "https://github.com/jaks024/gwagon",
  },
  {
    name: "rain",
    description: "2D game engine for creating games where every pixel is simulated!",
    tech: ["C++", "SDL2"],
    href: "https://github.com/jaks024/rain",
  },
  {
    name: "mflow",
    description: "A spreadsheet-like web app used for tracking income and expense",
    tech: ["React", "JavaScript", "Express", "Google Drive API V3", "Heroku"],
    href: "https://github.com/jaks024/mflow",
  },
  {
    name: "this website",
    description: "A website to display all of my works",
    tech: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
    href: "https://github.com/jaks024/jaks024.github.io",
  },
  {
    name: "twit-media-gallery",
    description:
      "Electron desktop app to amass, view, and organize tweet media attachments from multiple Twitter users",
    tech: ["Electron", "HTML", "CSS", "JavaScript", "Twitter API V2"],
    href: "https://github.com/jaks024/twit-media-gallery",
  },
  {
    name: "my-todo-list",
    description:
      "Implementation of Google Calendar day view as a to-do list with scalable UI based on time",
    tech: ["Electron", "HTML", "CSS", "JavaScript"],
    href: "https://github.com/jaks024/my-todo-list",
  },
  {
    name: "osu! Song Player",
    description:
      "A music organizer and player to aggregate and play songs from the rhythm game called osu!.",
    tech: ["WPF", "C#", "CSCore"],
    href: "https://github.com/jaks024/osu-song-player",
  },
  {
    name: "Minesweeper Multiplayer",
    description:
      "Versus your friends online in a head to head classic Minesweeper battle for the fastest clear time.",
    tech: ["Unity", "C#", "Pun"],
    href: "https://jaks.itch.io/minesweeper-multiplayer",
  },
  {
    name: "My Watch List",
    description:
      "An Android app that allows you to keep track of your entertainment (1500+ downloads on Google Play Store).",
    tech: ["Android Studio", "Java"],
    href: "https://play.google.com/store/apps/details?id=com.jy.mywatchlist&hl=en_CA",
  },
];

export const art = [
  "https://storage.googleapis.com/art-imgs/art/GJAWFWCWkAE7hdp.jfif.jpg",
  "https://storage.googleapis.com/art-imgs/art/GKFu2nMXwAADO5n.jfif.jpg",
  "https://storage.googleapis.com/art-imgs/art/miku-nice-boat.jpg",
  "https://storage.googleapis.com/art-imgs/art/ahri-pool-party.jpg",
  "https://storage.googleapis.com/art-imgs/art/4-jan6.jpg",
  "https://storage.googleapis.com/art-imgs/art/nyancatv4.jpg",
  "https://storage.googleapis.com/art-imgs/art/Faz1eeIWQAEs0hp.jfif.jpg",
  "https://storage.googleapis.com/art-imgs/art/FfjrX2gWIAA6Cu6.jfif.jpg",
  "https://storage.googleapis.com/art-imgs/art/84-comms-chompy-character.jpg",
];
