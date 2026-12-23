import { Section } from './DetailShell'

interface SourceLinksProps {
  sources: string[]
}

export function SourceLinks({ sources }: SourceLinksProps) {
  if (sources.length === 0) return null

  return (
    <Section title="Sources">
      <ul className="space-y-1.5 text-[15px]">
        {sources.map((src) => (
          <li key={src} className="truncate">
            {/^https?:/.test(src) ? (
              <a
                href={src}
                target="_blank"
                rel="noopener noreferrer"
                className="text-gold underline-offset-4 hover:underline"
              >
                {src.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            ) : (
              <span className="text-ivory-soft">{src}</span>
            )}
          </li>
        ))}
      </ul>
    </Section>
  )
}
