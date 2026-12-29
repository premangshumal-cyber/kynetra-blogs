import { pixels } from './pixels.js';
export async function run(files, o, emit) {
  if (o.count) return (await import('/documents.js')).count(files[0].file);
  if (o.pdf) return (await import('/documents.js')).documents(files, o, emit);
  return pixels(files, o, emit);
}
if (typeof document === 'undefined')
  onmessage = async ({ data: { files, o } }) => {
    try {
      const done = await run(files, o, (...result) => postMessage({ result }));
      postMessage({ done });
    } catch (e) {
      postMessage({ error: e.message });
    }
  };
