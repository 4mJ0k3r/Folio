/** All styles are embedded in the standalone document; no requests are needed. */
export const styles = `
:root {
  color-scheme: light;
  --ink: #142039; --muted: #526079; --accent: #2349D8;
  --paper: #FAFAF6; --surface: #fff; --tint: #E8EEFF;
  --divider: #D6DBE5; --lime: #DBF593;
  --focus: var(--accent);
  --display: "Folio Fraunces", Georgia, serif;
  --body: "Folio DM Sans", Arial, sans-serif;
  --gutter: 20px;
}
*, *::before, *::after { box-sizing: border-box; }
html { scroll-padding-top: 16px; }
body { margin: 0; background: var(--paper); color: var(--ink); font: 400 16px/1.5 var(--body); overflow-wrap: anywhere; }
a { color: inherit; text-decoration: none; }
a:hover { text-decoration: underline; text-underline-offset: .2em; }
a:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; border-radius: 4px; }
h1,h2,h3,p,ul { margin: 0; }
h2 { font-weight: 750; font-size: clamp(1.625rem, 3.5vw, 2rem); line-height: 1.15; letter-spacing: -.038em; }
h3 { font-weight: 750; font-size: 1.25rem; line-height: 1.24; letter-spacing: -.025em; }
svg { display: block; }
.wrap { width: min(1120px, calc(100% - 2 * var(--gutter))); margin-inline: auto; min-width: 0; }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
.skip { position: fixed; z-index: 4; top: 8px; left: 8px; padding: 10px 16px; background: var(--surface); border: 2px solid var(--ink); transform: translateY(calc(-100% - 16px)); }
.skip:focus { transform: none; }
.bar { min-height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid var(--divider); }
.mark { color: var(--accent); font-size: 1.375rem; font-weight: 800; line-height: 1.1; letter-spacing: -.07em; display: inline-flex; align-items: center; min-height: 44px; }
.mark.neutral { font-size: 1.0625rem; letter-spacing: -.035em; }
.navigation { min-width: 0; }
.navigation ul { padding: 0; list-style: none; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0 16px; }
.navigation li:not(.priority) { display: none; }
.action { display: inline-flex; min-height: 44px; align-items: center; gap: .42em; width: fit-content; max-width: 100%; font-size: .9375rem; line-height: 1.3; font-weight: 750; }
.navigation .action { font-size: .875rem; }
.arrow { display: inline-block; flex: none; width: 1em; height: 1em; vertical-align: -.11em; }
.hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 16px; align-items: center; align-content: center; position: relative; padding-block: 40px 42px; }
.hero-head { min-width: 0; grid-column: 1; grid-row: 1; }
.eyebrow { color: var(--accent); font-size: clamp(.9375rem, 2vw, 1.5rem); font-weight: 750; line-height: 1.25; margin-bottom: 12px; }
.hero h1 { font: 520 clamp(2.75rem, 13.1vw, 6.95rem)/1.02 var(--display); letter-spacing: -.046em; }
.hero.long-name { grid-template-columns: minmax(0, 1fr); }
.hero.long-name .hero-art { display: none; }
.hero.long-name h1 { font-size: clamp(2.55rem, 7.6vw, 5.65rem); }
.hero-art { grid-column: 2; grid-row: 1; width: clamp(49px, 22vw, 98px); justify-self: end; align-self: end; }
.hero-art svg { width: 100%; height: auto; overflow: visible; }
.about { grid-column: 1 / -1; grid-row: 2; margin-top: 20px; max-width: 53ch; color: var(--muted); font-size: clamp(1rem, 2vw, 1.5rem); line-height: 1.42; white-space: pre-line; }
.hero-actions { grid-column: 1 / -1; grid-row: 3; display: flex; align-items: center; flex-wrap: wrap; gap: 0 25px; margin-top: 16px; min-width: 0; }
.hero-actions .primary { color: var(--accent); }
.content { padding-bottom: 52px; }
.section, .details { border-top: 1px solid var(--divider); padding-block: 28px; min-width: 0; }
.content > :first-child { padding-top: 28px; }
.cards { display: grid; grid-template-columns: minmax(0,1fr); gap: 30px 24px; margin-top: 24px; }
.project { min-width: 0; }
.project-art { height: clamp(114px, 15vw, 132px); border-radius: 12px; overflow: hidden; }
.project-art svg { width: 100%; height: 100%; }
.project-head { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 12px; justify-content: space-between; padding-top: 9px; }
.project-head h3 { padding-block: 6px; }
.project-links { display: flex; gap: 0 12px; flex-wrap: wrap; color: var(--accent); }
.project-head + p { color: var(--muted); margin-top: 1px; white-space: pre-line; }
.project .tags { margin-top: 13px; }
.tags { padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 6px 8px; }
.tags li { border-radius: 999px; padding: 5px 12px; background: var(--tint); font-weight: 660; font-size: .875rem; line-height: 1.3; max-width: 100%; }
.split { display: grid; gap: 16px; }
.entries, .qualifications, .achievements { list-style: none; padding: 0; display: grid; gap: 20px; }
.entries > li + li { border-top: 1px solid var(--divider); padding-top: 18px; }
.experience-head { display: grid; align-items: start; justify-items: start; gap: 4px 16px; }
.experience-head h3 { padding-block: 0; }
.organisation { margin-top: 4px; color: var(--accent); font-weight: 720; }
.aux { color: var(--muted); }
.period { font: 400 .875rem/1.4 ui-monospace, Consolas, monospace; color: var(--muted); margin-top: 3px; }
.highlights { color: var(--muted); padding-left: 1.1em; margin-top: 7px; }
.highlights.single { padding: 0; list-style: none; }
.highlights li + li { margin-top: 4px; }
.details { display: grid; grid-template-columns: minmax(0,1fr); gap: 25px; }
.details > section { min-width: 0; }
.details > section + section { padding-top: 26px; border-top: 1px solid var(--divider); }
.details h3 { font-size: 1.125rem; margin-bottom: 5px; }
.qualifications, .achievements { margin-top: 20px; }
.achievements { color: var(--muted); gap: 7px; }
.certifications .achievements { margin-top: 8px; }
.footer { background: var(--ink); color: var(--paper); --focus: var(--lime); padding-block: 36px 44px; }
.footer h2 { color: var(--lime); font: 750 1.125rem/1.4 var(--body); letter-spacing: 0; margin-bottom: 16px; }
.contact-body { display: grid; gap: 14px; }
.contact-methods, .footer-links { list-style: none; padding: 0; display: flex; gap: 0 20px; flex-wrap: wrap; }
.contact-methods { display: grid; }
.email { display: inline-flex; min-height: 44px; align-items: center; font: italic 500 clamp(1.75rem, 5vw, 3.25rem)/1.15 var(--display); letter-spacing: -.04em; }
.footer-links .arrow { color: var(--lime); }
@media (max-width: 767px) {
  .banner-accent { cx: 374px; }
}
@media (min-width: 768px) {
  :root { --gutter: 32px; }
  .bar { min-height: 80px; }
  .mark { font-size: 1.75rem; }
  .navigation li:not(.priority) { display: list-item; }
  .navigation ul { gap: 0 26px; }
  .hero { grid-template-columns: minmax(0,1.55fr) minmax(0,1fr); column-gap: 28px; min-height: 345px; padding-block: 44px; }
  .hero.long-name { grid-template-columns: minmax(0,1.55fr) minmax(0,1fr); }
  .hero.long-name .hero-art { display: block; }
  .hero h1 { font-size: clamp(3.6rem, 8.45vw, 6.95rem); }
  .hero.long-name h1 { font-size: clamp(3rem, 6.3vw, 5.65rem); }
  .hero-art { position: absolute; right: max(0px, calc(19% - 165px)); top: 50%; transform: translateY(-50%); width: min(38%, 330px); }
  .about, .hero-actions { grid-column: 1; }
  .about { margin-top: 20px; }
  .hero-actions { margin-top: 19px; gap: 0 30px; }
  .section, .details { padding-block: 30px; }
  .content > :first-child { padding-top: 30px; }
  .cards { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 32px 26px; }
  .project:only-child { grid-column: 1 / -1; }
  .split { grid-template-columns: minmax(160px,29%) minmax(0,1fr); gap: 16px; align-items: start; }
  .experience-head { grid-template-columns: minmax(0,1fr) auto; }
  .period { max-width: 22ch; text-align: right; }
  .details { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 24px; }
  .details > section:only-child { grid-column: 1 / -1; }
  .details > section + section { padding-top: 0; border-top: 0; }
  .contact-body { grid-template-columns: minmax(0,1fr) auto; max-width: 100%; align-items: end; }
  .footer-links { max-width: 34ch; justify-content: flex-end; }
  .footer-links:only-child { justify-content: flex-start; grid-column: 1 / -1; }
}
@media (min-width: 1024px) {
  :root { --gutter: 48px; }
  .bar { min-height: 88px; }
  .navigation ul { gap: 0 36px; }
  .hero { min-height: 420px; padding-block: 52px; }
  .content { padding-bottom: 38px; }
  .content > :first-child { padding-top: 30px; }
  .project-art { height: 130px; }
  .footer { padding-block: 39px 45px; }
}
/* CSS-only enhancements ship in the standalone export without scripts. */
@media (prefers-reduced-motion: no-preference) {
  @keyframes folio-portfolio-in {
    from { opacity: .68; transform: translateY(6px); }
    to { opacity: 1; transform: none; }
  }
  @keyframes folio-line-art-in {
    from { opacity: .55; scale: .96; rotate: -5deg; }
    to { opacity: 1; scale: 1; rotate: 0deg; }
  }
  .hero h1 { animation: folio-portfolio-in .38s ease-out both; }
  .hero .about, .hero-actions { animation: folio-portfolio-in .38s .07s ease-out both; }
  .hero-art svg { animation: folio-line-art-in .55s .02s cubic-bezier(.2,.7,.25,1) both; }
  .project-art svg { transition: transform 160ms ease-out; }
  .project:focus-within .project-art svg { transform: scale(1.025); }
}
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .project:hover .project-art svg { transform: scale(1.025); }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { scroll-behavior: auto !important; animation: none !important; transition: none !important; }
}
`;
