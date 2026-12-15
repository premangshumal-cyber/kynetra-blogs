// Accept only a complete all-white grayscale raster. A faint mark, missing
// pixels or an unfamiliar PGM header leaves the sparse-page warning intact.
export function blankRaster(image){
 const header=/^P5\n([1-9]\d{0,3}) ([1-9]\d{0,3})\n255\n/.exec(image.subarray(0,32).toString('latin1'));
 if(!header || Math.max(+header[1],+header[2])!==1600)return false;
 const pixels=image.subarray(header[0].length);
 return pixels.length===header[1]*header[2] && pixels.every(x=>x===255);
}
