// Shared by Studio's browser extractor and the isolated indexing worker.
export const pageText=parts=>parts.items.map(item=>(item.str||'')+(item.hasEOL?'\n':' ')).join('');
