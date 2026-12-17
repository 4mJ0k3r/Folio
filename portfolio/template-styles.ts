export const templateStyles = `
:root{color-scheme:light;--paper:#f7f7f2;--sheet:#fff;--text:#202827;--muted:#53605b;--line:#d8dfd8;--sans:"Folio DM Sans",system-ui,sans-serif;--serif:"Folio Fraunces",Georgia,serif;--mono:"Consolas","Courier New",monospace}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scroll-padding-block-start:1rem}
body{margin:0;background:var(--paper);color:var(--text);font:400 1rem/1.65 var(--sans);overflow-wrap:anywhere}
a{color:inherit;text-underline-offset:.25em}
a:hover{color:var(--accent-ink)}
.external-arrow{vertical-align:-.12em;margin-left:.24em}
a:focus-visible{outline:2px solid var(--accent-ink);outline-offset:5px;border-radius:3px}
h1,h2,h3,p{margin:0}
p+p{margin-top:.8rem}
h1,h2,h3{line-height:1.08;letter-spacing:-.035em}
h1{font-size:clamp(2.75rem,7.7vw,7.25rem);font-weight:680}
h2{font-size:clamp(1.65rem,3vw,2.65rem)}
h3{font-size:clamp(1.12rem,1.8vw,1.44rem);font-weight:680}
ul{margin:0;padding-left:1.2rem}
.skip{position:fixed;z-index:10;left:1rem;top:1rem;padding:.6rem 1rem;background:var(--sheet);transform:translateY(-180%)}
.skip:focus{transform:none}
.wrap{width:min(1130px,calc(100% - 3.5rem));margin-inline:auto}
.top{min-height:5rem;display:flex;align-items:center;justify-content:space-between;gap:1.25rem;border-bottom:1px solid var(--line)}
.monogram{display:grid;place-items:center;min-width:2.7rem;height:2.7rem;padding-inline:.42rem;font-size:.87rem;font-weight:800;letter-spacing:-.045em;text-decoration:none;border:1px solid var(--line);border-radius:50%}
.section-nav ul,.links,.pills{list-style:none;padding:0;margin:0}
.section-nav ul{display:flex;flex-wrap:wrap;gap:.38rem 1rem}
.section-nav a{color:var(--text);text-decoration:none;font-size:.82rem;font-weight:650}
.section-nav a:hover{color:var(--accent-ink);text-decoration:underline}
.eyebrow,.section-number,.mast-label,.index,.period{font-size:.76rem;font-weight:700;letter-spacing:.11em;text-transform:uppercase;color:var(--muted)}
.eyebrow,.section-number,.index{color:var(--accent-ink)}
.intro{position:relative;min-width:0}
.intro-copy{position:relative;z-index:1}
.intro-tag{margin-bottom:1.25rem}
.headline{max-width:45ch;font-size:clamp(1.15rem,2.3vw,1.6rem);line-height:1.35;color:var(--muted);margin-top:1.05rem}
.intro-actions{display:flex;align-items:center;flex-wrap:wrap;gap:.9rem;margin-top:1.6rem}
.intro-link,.quiet-link{display:inline-flex;align-items:center;gap:.5rem;min-height:2.65rem;font-size:.83rem;font-weight:750}
.intro-link{border-radius:100px;background:var(--accent);color:var(--accent-contrast);padding:.35rem 1.05rem;text-decoration:none;transition:transform .2s ease}
.intro-link:hover{color:var(--accent-contrast);transform:translateY(-2px)}
.folio-section{scroll-margin-top:1rem;min-width:0}
.section-head{margin-bottom:1.25rem}
.section-number{display:block;margin-bottom:.38rem}
.section-body{min-width:0}
.about-text,.section-body p{white-space:pre-line}
.about-text{font-size:clamp(1rem,1.65vw,1.25rem);max-width:65ch}
.work-item,.history-item{min-width:0}
.work-item h3+p,.history-item h3+p{margin-top:.55rem}
.work-item p,.history-item p{color:var(--muted);font-size:.94rem;max-width:68ch}
.affiliation{font-weight:650}
.work-list,.history{display:grid;gap:1rem}
.work-copy{min-width:0}
.pills,.links{display:flex;flex-wrap:wrap;gap:.45rem .55rem;margin-top:.7rem}
.pills li{border:1px solid var(--line);border-radius:100px;padding:.22rem .64rem;font-size:.81rem;color:var(--text);line-height:1.35}
.links{gap:.45rem 1rem}
.links a,.contact-details a{font-size:.86rem;font-weight:720;color:var(--accent-ink)}
.links a:hover,.contact-details a:hover{text-decoration-thickness:2px}
.contact-details{display:flex;flex-wrap:wrap;align-items:baseline;gap:.7rem 1.4rem}
.contact-details .links{margin-top:0;flex:1 1 100%}
.details-list{font-size:.92rem;margin-top:.55rem}
.details-list li+li,.achievements li+li{margin-top:.45rem}
.page-end{border-top:1px solid var(--line);padding:1.35rem 0 2.3rem;margin-top:3rem;display:flex;justify-content:space-between;gap:1rem;color:var(--muted);font-size:.82rem}

/* Minimal: centered literary masthead, two-column editorial sections and a restrained index. */
.minimal{--paper:#f7f8f4;--text:#202a26;--muted:#505e55;--line:#d6ded6}
.minimal .wrap{width:min(1010px,calc(100% - 3.5rem))}
.minimal .intro{text-align:center;padding:clamp(4.2rem,11vw,8.4rem) 0 clamp(3.8rem,8vw,6.6rem)}
.minimal h1,.minimal h2{font-family:var(--serif);font-weight:500;letter-spacing:-.055em}
.minimal .headline{margin-inline:auto}
.minimal .intro-actions{justify-content:center}
.minimal .folio-section{display:grid;grid-template-columns:minmax(9rem,1fr) minmax(0,2.65fr);gap:2rem;padding:clamp(1.5rem,4vw,2.55rem) 0;border-top:1px solid var(--line)}
.minimal .section-head{margin:0}
.minimal .work-item,.minimal .history-item{padding-bottom:.8rem}
.minimal .work-item+.work-item,.minimal .history-item+.history-item{border-top:1px dashed var(--line);padding-top:1.05rem}
.minimal .index{display:block;margin-bottom:.45rem}
.minimal .period{margin-bottom:.42rem;letter-spacing:.06em}

/* Developer: sticky document-like navigation, terminal masthead, technical project cards. */
.developer{color-scheme:dark;--paper:#0d141d;--sheet:#151d28;--text:#f2f6fb;--muted:#b1becb;--line:#354455}
.developer .github-link{font:700 .85rem var(--mono);color:var(--accent-ink)}
.developer .monogram{background:var(--sheet);color:var(--accent-ink);border-radius:.45rem;font-family:var(--mono)}
.developer .layout{display:grid;grid-template-columns:minmax(0,1fr);align-items:start}
.developer .layout:has(.rail){grid-template-columns:minmax(9.3rem,12.5rem) minmax(0,1fr);gap:clamp(1.2rem,3vw,3.7rem)}
.developer .rail{position:sticky;top:1.5rem;padding:2.2rem .3rem 2rem 0}
.developer .rail .section-nav ul{display:grid;gap:.2rem;margin-top:.6rem}
.developer .rail .section-nav a{display:flex;align-items:center;gap:.64rem;padding:.58rem .6rem .58rem 0;border-bottom:1px solid var(--line);font-size:.87rem}
.developer .nav-index{font:400 .7rem var(--mono);opacity:.7}
.developer .intro{margin-top:2.2rem;border:1px solid var(--line);border-radius:.85rem;background:var(--sheet);overflow:hidden}
.developer .intro-copy{padding:clamp(1.4rem,5vw,3.4rem)}
.developer .terminal-mark{min-height:2.1rem;background:#1e2937;border-bottom:1px solid var(--line);padding:.5rem .8rem;display:flex;align-items:center;gap:.4rem}
.terminal-mark i{width:.45rem;height:.45rem;background:#8596aa;border-radius:50%}
.terminal-mark i:first-child{background:var(--accent)}
.terminal-mark span{margin-left:auto;font:400 .7rem var(--mono);color:var(--muted)}
.developer .intro-tag,.developer .section-number,.developer .eyebrow,.developer .period,.developer .index{font-family:var(--mono)}
.developer h1{font-size:clamp(2.65rem,6.4vw,5.5rem);letter-spacing:-.07em}
.developer .sections{display:grid;gap:2.1rem;margin-top:2rem}
.developer .section-head{display:flex;align-items:baseline;gap:.65rem;padding-bottom:.8rem;border-bottom:1px solid var(--line)}
.developer .work-list{grid-template-columns:repeat(2,minmax(0,1fr))}
.developer .work-item,.developer .history-item{border:1px solid var(--line);border-radius:.65rem;background:var(--sheet);padding:1.05rem}
.developer .work-item h3{margin-top:.43rem}
.developer .period{margin-bottom:.45rem}
.developer .pills li{border-radius:.25rem;font-family:var(--mono);background:var(--sheet)}

/* Creative: poster-style masthead, an expressive index, illustrated project tiles. */
.creative{--paper:#f8f1e8;--sheet:#fff9f1;--text:#21201f;--muted:#60574f;--line:#cfc1b0}
.creative .top{min-height:4.4rem;border-color:var(--text)}
.creative .monogram{background:var(--text);color:#fff;border:0;border-radius:0}
.creative .intro{min-height:clamp(20rem,52vw,36rem);display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:center;gap:1.9rem;border-bottom:1px solid var(--text);padding:2.25rem 0}
.creative .intro-tag{display:inline-block;border:1px solid currentColor;padding:.2rem .6rem;transform:rotate(-3deg)}
.creative h1{font-family:var(--serif);font-size:clamp(3.25rem,8vw,8.2rem);letter-spacing:-.08em;font-weight:700}
.creative .headline{color:var(--text);font-weight:550}
.creative-art{min-height:16rem;aspect-ratio:1;position:relative;display:grid;place-items:center;overflow:hidden;background:var(--accent);color:var(--accent-contrast)}
.creative-art i{position:absolute;inset:12%;border:1px solid currentColor;border-radius:50%;transform:rotate(42deg) scaleY(.48)}
.creative-art i:nth-child(2){transform:rotate(-42deg) scaleY(.48)}
.creative-art i:nth-child(3){transform:rotate(90deg) scaleY(.55)}
.creative-art span{position:relative;font-size:clamp(3rem,10vw,8rem);line-height:1;animation:poster-in .65s cubic-bezier(.22,.7,.3,1) both}

.creative-art span svg{width:1em;height:1em;display:block}
@keyframes poster-in{from{opacity:0;transform:rotate(-18deg) scale(.88)}to{opacity:1;transform:none}}
.creative .section-nav{padding:.95rem 0;border-bottom:1px solid var(--text)}
.creative .section-nav ul{gap:.65rem 1.35rem}
.creative .section-nav a{display:inline-flex;gap:.35rem}
.creative .nav-index{color:var(--accent-ink);font-size:.7rem}
.creative .folio-section{padding:2.3rem 0;border-bottom:1px solid var(--line)}
.creative .section-head{display:flex;align-items:baseline;gap:.55rem}
.creative h2{font-family:var(--serif);font-weight:630;font-size:clamp(2rem,4.5vw,3.65rem);letter-spacing:-.065em}
.creative .work-list{grid-template-columns:repeat(2,minmax(0,1fr))}
.creative .work-item{border:1px solid var(--line);background:var(--sheet)}
.creative .work-copy{padding:1.15rem}
.work-art{position:relative;overflow:hidden;min-height:7rem;background:var(--accent);color:var(--accent-contrast);padding:.5rem .75rem;font:700 .8rem var(--mono)}
.work-art i,.work-art b{position:absolute;width:80%;height:165%;top:-30%;left:20%;border:1px solid currentColor;border-radius:50%;transform:rotate(-26deg) scaleY(.75);transition:transform .28s ease}
.work-art b{left:58%;transform:rotate(39deg) scaleY(.6)}
.work-item:hover .work-art i{transform:rotate(-16deg) scaleY(.85)}
.work-item:hover .work-art b{transform:rotate(19deg) scaleY(.84)}
.creative .work-item:nth-child(3n+2) .work-art{background:#25201f;color:#fff4e7}
.creative .history-item{display:grid;grid-template-columns:minmax(0,8.5rem) minmax(0,1fr);gap:.75rem;padding-bottom:1rem;border-bottom:1px dashed var(--line)}

/* Professional: executive masthead, vertically linked timeline, and table-like credentials. */
.professional{--paper:#f3f6f8;--sheet:#fff;--text:#182b3b;--muted:#485e6f;--line:#cfd9e0}
.professional .top{min-height:4.55rem}
.professional .monogram{border-radius:.2rem;background:#182b3b;color:#fff}
.professional .intro{border:1px solid var(--line);border-top:6px solid var(--accent);margin-top:1.5rem;background:var(--sheet);padding:clamp(1.7rem,6vw,4.8rem)}
.professional .intro-copy{max-width:850px}
.professional h1,.professional h2{font-family:var(--serif);font-weight:590}
.professional h1{font-size:clamp(2.6rem,7vw,5.8rem)}
.professional .headline{font-weight:580}
.professional .folio-section{background:var(--sheet);border:1px solid var(--line);padding:clamp(1.25rem,3vw,2.05rem)}
.professional .sections{display:grid;gap:1rem;margin-top:1rem}
.professional .section-head{border-bottom:1px solid var(--line);padding-bottom:.8rem;display:flex;align-items:baseline;gap:.75rem}
.professional .history-item{display:grid;grid-template-columns:minmax(0,9rem) minmax(0,1fr);gap:.8rem;padding-block:.65rem}
.professional .history-item+.history-item,.professional .work-item+.work-item{border-top:1px solid var(--line);padding-top:1.1rem}
.professional .area-experience .history{position:relative;margin-left:.32rem;padding-left:1.25rem;border-left:1px solid var(--accent)}
.professional .area-experience .history-item{position:relative}
.professional .area-experience .history-item::before{content:"";position:absolute;left:-1.56rem;top:1.1rem;background:var(--accent);width:.55rem;aspect-ratio:1;border-radius:50%;box-shadow:0 0 0 .24rem var(--sheet)}
.professional .area-experience .history-item:not(:first-child)::before{top:1.5rem}
.professional .period{letter-spacing:.04em;color:var(--accent-ink)}

/* Bento: modular visual system, alternating proportions, cards grow naturally with content. */
.bento{--paper:#f2f0f8;--sheet:#fff;--text:#231e34;--muted:#574c69;--line:#d9d3e7}
.bento .top{border-bottom:0}
.bento .top .section-nav a{border-radius:100px;padding:.24rem .43rem}
.bento .top .section-nav a:hover{background:var(--sheet)}
.bento .monogram{background:var(--text);border-radius:.68rem;color:#fff}
.bento .intro{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(8rem,1fr);gap:1rem}
.bento .intro-copy,.bento-art,.bento .folio-section{border-radius:1.4rem;border:1px solid var(--line);min-width:0}
.bento .intro-copy{padding:clamp(1.2rem,5vw,3.85rem);background:#e3dcf3}
.bento h1{font-size:clamp(2.6rem,6.7vw,6rem);letter-spacing:-.072em}
.bento .intro-tag{display:inline-block;background:#f9f6ff;padding:.21rem .57rem;border-radius:100px}
.bento-art{position:relative;isolation:isolate;overflow:hidden;display:grid;place-items:center;min-height:9rem;background:var(--accent);color:var(--accent-contrast)}
.bento-art span{position:relative;display:grid;place-items:center;font-size:clamp(2.8rem,6vw,5rem);font-weight:800;letter-spacing:-.1em;line-height:1;border:1px solid currentColor;width:clamp(5rem,15vw,9rem);aspect-ratio:1;border-radius:50%}
.bento-art i,.bento-art b{position:absolute;inset:-20% 20%;border:1px solid currentColor;border-radius:50%;transform:rotate(36deg);opacity:.5}
.bento-art b{transform:rotate(-36deg)}
.bento .sections{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:1rem;margin-top:1rem}
.bento .folio-section{grid-column:span 3;background:var(--sheet);padding:clamp(1rem,3vw,1.65rem)}
.bento .area-about,.bento .area-experience,.bento .area-projects,.bento .area-contact,.bento .folio-section:last-child:nth-child(odd){grid-column:1/-1}
.bento .area-skills{background:#ede7f7}
.bento .area-contact{background:#e4dcf2}
.bento .section-head{display:flex;align-items:baseline;gap:.65rem}
.bento .section-number{order:2;font-variant-numeric:tabular-nums}
.bento .work-list{grid-template-columns:repeat(3,minmax(0,1fr))}
.bento .work-item{border:1px solid var(--line);overflow:hidden;border-radius:.9rem}
.bento .work-copy{padding:.85rem}
.bento .work-art{min-height:5.4rem}
.bento .work-item:nth-child(even) .work-art{background:#255c58;color:#fff}
.bento .history-item+.history-item{border-top:1px solid var(--line);padding-top:1rem}
.bento .period{margin-bottom:.4rem}
.bento .pills li{background:var(--sheet)}

@media(max-width:800px){
  .wrap,.minimal .wrap{width:min(100% - 2rem,1130px)}
  .developer .layout:has(.rail){grid-template-columns:minmax(0,1fr);gap:0}
  .developer .rail{position:static;padding:1rem 0 0}
  .developer .rail .section-nav ul{display:flex;gap:.35rem 1rem}
  .developer .rail .section-nav a{padding:.3rem 0;border:0}
  .developer .intro{margin-top:.9rem}
  .bento .work-list{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:550px){
  .top{padding:.8rem 0;align-items:flex-start;gap:.72rem}
  .top .section-nav ul{gap:.35rem .62rem}
  .section-nav a{font-size:.78rem}
  .top .monogram{flex:none}
  .minimal .folio-section{display:block}
  .minimal .section-head{margin-bottom:1rem}
  .creative .intro{grid-template-columns:1fr;gap:1.4rem}
  .creative-art{min-height:0;aspect-ratio:2.35}
  .creative .work-list,.developer .work-list,.bento .work-list{grid-template-columns:minmax(0,1fr)}
  .creative .history-item,.professional .history-item{display:block}
  .creative .period,.professional .period{margin-bottom:.35rem}
  .bento .intro{grid-template-columns:minmax(0,1fr)}
  .bento-art{min-height:7rem}
  .bento .sections{display:flex;flex-direction:column;gap:.8rem}
  .page-end{padding-bottom:1.4rem}
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;transition:none!important;animation:none!important}}
@media print{body,.folio-section,.intro,.intro-copy{background:#fff!important;color:#111!important}body{font-size:10.5pt}.wrap{width:100%!important}.top,.rail,.page-end,.intro-actions,.creative-art,.bento-art,.terminal-mark,.work-art,.section-nav{display:none!important}.layout{display:block!important}.intro{border:0!important;padding:1rem 0!important;min-height:0!important}.folio-section{break-inside:avoid}.sections{display:block!important}.contact-details a,.links a,.eyebrow,.section-number,.period,.headline{color:inherit!important}}
`;
