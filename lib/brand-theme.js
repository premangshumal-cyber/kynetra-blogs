// This module is shared with Studio. Only compile-time CSS ever reaches a page.
export const brandTheme=value=>value==='red'?'red':'blue';
const dark='--brand:#ffadb4;--brand-ink:#260810;--tint:#461d29;--bg:#151316;--surface:#211d21;--line:#473b41';
const red=`
:root:root:root{
 --bg:#fff;--brand:#b20e25;--brand-deep:#720b19;--tint:#ffedef;--line:#e6dee1;
 --hero-start:#570815;--hero-middle:#900d20;--hero-end:#ae1229;
 --hero-light:rgba(255,174,166,.16);--hero-caption:#fff0f1;--hero-crumb:#ffe8ea;
 --search-icon:#aa0d24;--suggestion-hover:#720b19;--shortcut-start:#fff3f4;
 --shortcut-end:#ffd9df;--shortcut-ink:#990e21;--related-accent:#e74455;
 --shadow:0 1px 2px #40101a0f,0 6px 20px #40101a12;
 --brand-mark:hue-rotate(131deg) saturate(1.35);--campus-art:hue-rotate(131deg)
}
:root:root[data-theme="dark"]{${dark}}
@media(prefers-color-scheme:dark){:root:root:not([data-theme="light"]){${dark}}}
.hero :focus-visible,.btn:focus-visible{outline:3px solid white;box-shadow:0 0 0 7px #720b19}
`;
export const paletteCSS=value=>brandTheme(value)==='red'?red:'';
