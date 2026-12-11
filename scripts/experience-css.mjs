// Defer only explicitly hover-gated, non-layout interaction rules. Keep every normal
// layout, breakpoint, font and print rule render-blocking to avoid a flash or CLS.
export function splitInteractionCss(source){
 const deferred=[];
 const critical=source.replace(/@media\(hover:hover\)\{[^{}]*\{[^{}]*\}\}/g,rule=>{deferred.push(rule);return ''});
 return {critical,deferred:deferred.join('\n')+'\n'};
}
