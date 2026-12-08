import katex from 'katex';
export function mathHTML(tex){
 const formula=String(tex||'').slice(0,2000);
 return katex.renderToString(formula,{output:'mathml',throwOnError:false,trust:false,strict:'ignore',maxExpand:100,maxSize:10});
}
