// Serve one byte range when the asset origin returns the complete representation.
function parseRange(value, size) {
  const parts = /^bytes=(\d*)-(\d*)$/.exec(value || '');
  if (!parts || (!parts[1] && !parts[2])) return null;
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  if (!Number.isSafeInteger(start) || start > end || start >= size) return false;
  return { start, end };
}

function sliceStream(body, start, end) {
  const reader = body.getReader();
  let offset = 0;
  return new ReadableStream({
    async pull(controller) {
      while (offset <= end) {
        const { value, done } = await reader.read();
        if (done) throw new Error('Truncated asset');
        const next = offset + value.length;
        if (next > start) {
          controller.enqueue(value.subarray(Math.max(0, start - offset), Math.min(value.length, end + 1 - offset)));
          offset = next;
          break;
        }
        offset = next;
      }
      if (offset > end) {
        controller.close();
        await reader.cancel();
      }
    },
    cancel(reason) { return reader.cancel(reason); }
  });
}

export async function serveMedia(request, assets, url, verifiedSize) {
  const assetRequest = new Request(url, request);
  const requestedRange = request.headers.get('Range');
  if (requestedRange) assetRequest.headers.set('Accept-Encoding', 'identity');
  const source = await assets.fetch(assetRequest);
  return rangeResponse(request,source,verifiedSize);
}

// Vercel has already checked the viewer and the object before passing its stream here.
export async function rangeResponse(request,source,verifiedSize) {
  const requestedRange = request.headers.get('Range');
  if (source.status !== 200) return source;
  const headers = new Headers(source.headers);
  headers.set('Accept-Ranges', 'bytes');
  const encoded = headers.get('Content-Encoding');
  const length = headers.get('Content-Length');
  const size = length !== null && /^\d+$/.test(length) ? Number(length) : verifiedSize;
  const validator = request.headers.get('If-Range');
  const current = !validator || validator === headers.get('ETag') || validator === headers.get('Last-Modified');
  if (request.method !== 'GET' || !requestedRange || !current || !Number.isSafeInteger(size) || (encoded && encoded !== 'identity')) {
    return new Response(source.body, { headers });
  }
  const range = parseRange(requestedRange, size);
  if (range === null) return new Response(source.body, { headers });
  if (range === false) {
    await source.body?.cancel();
    headers.set('Content-Range', 'bytes */' + size);
    headers.set('Content-Length', '0');
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', 'bytes ' + range.start + '-' + range.end + '/' + size);
  headers.set('Content-Length', String(range.end - range.start + 1));
  return new Response(sliceStream(source.body, range.start, range.end), { status: 206, headers });
}
