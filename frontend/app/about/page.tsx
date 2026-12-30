import { TryExampleButton } from "@/components/TryExampleButton";
import { pageWidth } from "@/components/messageStyles";
import { about, appTitle } from "@/lib/about";

const headingStyle = "text-xl font-semibold text-ink";

export default function AboutPage() {
  return (
    <div className={`${pageWidth} space-y-10 py-10`}>
      <header>
        <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">
          {appTitle}
        </h1>
        <p className="mt-3 mb-5">{about.summary}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <TryExampleButton label={about.exampleButton} />
          <a
            href={about.code.url}
            className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4"
          >
            {about.code.label}
          </a>
        </div>
      </header>

      <section aria-labelledby="team">
        <h2 id="team" className={headingStyle}>
          {about.teamTitle}
        </h2>
        <ul className="mt-3 grid gap-3 @2xl:grid-cols-3">
          {about.team.map(({ name, role, work }) => (
            <li key={name} className="border-t border-line pt-3">
              <h3 className="text-lg font-medium">{name}</h3>
              <p className="font-medium text-ink">{role}</p>
              <p className="mt-2 text-muted">{work}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-10 @2xl:grid-cols-2">
        {about.lists.map(({ title, lines }) => (
          <section key={title} aria-label={title}>
            <h2 className={headingStyle}>{title}</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
