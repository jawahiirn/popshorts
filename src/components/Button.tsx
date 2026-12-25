import type { ButtonHTMLAttributes } from "react";

type Tone = "plain" | "ink" | "accent";

const tones: Record<Tone, string> = {
  plain: "bg-paper text-ink border-ink",
  ink: "bg-ink text-paper border-ink",
  accent: "bg-accent text-ink border-accent",
};

const base = "inline-flex min-h-12 items-center justify-center rounded-block border-3 px-5 font-bold";

export function Button({ tone = "plain", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return <button type="button" className={`${base} ${tones[tone]} ${className}`} {...rest} />;
}

/** A link that looks like a button. */
export function ButtonLink({ tone = "plain", className = "", ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { tone?: Tone }) {
  // eslint-disable-next-line jsx-a11y/anchor-has-content -- content arrives through rest.children
  return <a className={`${base} ${tones[tone]} ${className}`} {...rest} />;
}
