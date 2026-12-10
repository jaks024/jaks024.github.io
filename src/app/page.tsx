import { art, links, profile, projects } from "@/content";

// Plain starting page that shows all the content. Replace with the redesign.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-16 px-6 py-16">
      <section className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold">{profile.name}</h1>
        <p className="text-xl">{profile.greeting}</p>
        {profile.bio.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <nav className="flex gap-4">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="underline">
              {link.label}
            </a>
          ))}
        </nav>
      </section>

      <section className="flex flex-col gap-6">
        <h2 className="text-2xl font-semibold">Works</h2>
        {projects.map((project) => (
          <article key={project.name} className="flex flex-col gap-1">
            <a href={project.href} className="font-medium underline">
              {project.name}
            </a>
            <p>{project.description}</p>
            <p className="text-sm opacity-60">{project.tech.join(" · ")}</p>
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-6">
        <h2 className="text-2xl font-semibold">Art</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {art.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={src} src={src} alt="" loading="lazy" className="w-full rounded" />
          ))}
        </div>
      </section>
    </main>
  );
}
