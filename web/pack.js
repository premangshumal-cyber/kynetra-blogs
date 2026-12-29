import { ZipWriter, BlobReader, BlobWriter } from '@zip.js/zip.js';
export async function pack(files) {
  const z = new ZipWriter(new BlobWriter('application/zip'), {
    useWebWorkers: false,
    level: 0,
  });
  for (const [name, b] of files)
    await z.add(name, new BlobReader(b), { level: 0, useWebWorkers: false });
  return z.close();
}
