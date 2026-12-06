// Quick Dial NG — background page: downloads from the sites on the dial, for Refresh (siteinfos.js) and Use site
// icon (siteicons.js). One time limit for all of them, a size limit per use, and pages read as text as a browser reads them.
app.Download = {};

app.Download.TIMEOUT = 10000; // How long a download may take, its body included (ms)

/**
 * Downloads href. An answer larger than maxBytes stops downloading as soon as that is known: at once when its
 * Content-Length says so, else when more than maxBytes have come in.
 * @param {string} href
 * @param {{ maxBytes: number, request?: RequestInit, errorPages?: boolean }} options
 *   request: fetch's own options (the user's cookies, the referrer); errorPages: an answer with an error status
 *   (a 404 page) counts as an answer too
 * @returns {Promise<{ url: string, type: string, bytes: Uint8Array }|null>} the address the answer came from (after
 *   redirects), its Content-Type and its body; null when the download failed, took too long or is larger than maxBytes
 */
app.Download.get = async function(href, { maxBytes, request = {}, errorPages = false }){
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), app.Download.TIMEOUT);
	try {
		const response = await fetch(href, { ...request, signal: controller.signal });
		const fits = (response.ok || errorPages) && !(+response.headers.get('content-length') > maxBytes);
		const bytes = fits ? await app.Download._readBody(response, maxBytes) : null;
		if(!bytes){
			controller.abort();
			return null;
		}
		return { url: response.url || href, type: response.headers.get('content-type') || '', bytes };
	} catch(e) { // Not a valid address after all (e.g. "http://a b"), no answer, or too slow
		return null;
	} finally {
		clearTimeout(timer);
	}
};
// The body of a response as bytes, read piece by piece: null as soon as it is larger than maxBytes (the rest is not read)
app.Download._readBody = async function(response, maxBytes){
	if(!response.body) return new Uint8Array(0);
	const reader = response.body.getReader(), pieces = [];
	let length = 0;
	for(let piece = await reader.read(); !piece.done; piece = await reader.read()){
		length += piece.value.byteLength;
		if(length > maxBytes){
			reader.cancel().catch(() => {});
			return null;
		}
		pieces.push(piece.value);
	}
	const bytes = new Uint8Array(length);
	let offset = 0;
	for(const piece of pieces){
		bytes.set(piece, offset);
		offset += piece.byteLength;
	}
	return bytes;
};

// The text of a downloaded page (buffer: its bytes), read as a browser reads it: in the encoding of its byte order
// mark, else of its Content-Type header, else of a <meta> tag among its first bytes, else UTF-8. An encoding the
// browser doesn't know is passed over.
app.Download.META_SCAN_BYTES = 1024;
app.Download.decodePage = function(buffer, contentType){
	const bytes = new Uint8Array(buffer);
	const marks = { 'utf-8': [0xEF, 0xBB, 0xBF], 'utf-16be': [0xFE, 0xFF], 'utf-16le': [0xFF, 0xFE] };
	const marked = Object.keys(marks).find(encoding => marks[encoding].every((byte, index) => bytes[index] == byte));
	const named = text => (/charset\s*=\s*["']?([\w.:-]+)/i.exec(text) || [])[1];
	// The tags are ASCII in every encoding a page can name this way, so any one-byte encoding reads them
	const start = new TextDecoder('windows-1252').decode(bytes.subarray(0, app.Download.META_SCAN_BYTES));
	const metaTag = /<meta\s[^>]*charset[^>]*>/i.exec(start);
	for(const encoding of [marked, named(contentType || ''), metaTag && named(metaTag[0])]){
		if(!encoding) continue;
		try { return new TextDecoder(encoding).decode(bytes); } catch(e) {} // not an encoding: the next one
	}
	return new TextDecoder().decode(bytes);
};
