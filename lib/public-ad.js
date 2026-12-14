export const activeAd=(a,now)=>a.enabled&&(!a.start||Date.parse(a.start)<=now)&&(!a.end||Date.parse(a.end)>now);
