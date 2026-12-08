// Klientbaserad skärminspelning (WebM via MediaRecorder + getDisplayMedia) för laggfri presentation & demo.
// Kör video/ljudkodning i webbläsarens nativa media-tråd för minimal UI-påverkan.

const PREFERRED_MIME_TYPES = Object.freeze([
 'video/webm;codecs=vp9,opus',
 'video/webm;codecs=vp9',
 'video/webm;codecs=vp8,opus',
 'video/webm;codecs=vp8',
 'video/webm'
]);

/**
 * Kontrollerar om webbläsaren stödjer skärminspelning via `getDisplayMedia` och `MediaRecorder`.
 * @param {typeof globalThis} [win]
 * @returns {boolean}
 */
export function isScreenRecordingSupported(win = globalThis) {
 if (!win || typeof win !== 'object') return false;
 const nav = /** @type {{ mediaDevices?: { getDisplayMedia?: unknown } }} */ (win.navigator);
 const rec = /** @type {{ MediaRecorder?: unknown }} */ (win).MediaRecorder;
 return Boolean(typeof nav?.mediaDevices?.getDisplayMedia === 'function' && typeof rec === 'function');
}

/**
 * Väljer hårdvaruvänligaste stödda MIME-typ för MediaRecorder.
 * @param {{ isTypeSupported?: (mime: string) => boolean } | null | undefined} [mediaRecorderCtor]
 * @returns {string}
 */
export function selectPreferredRecordingMimeType(mediaRecorderCtor = globalThis.MediaRecorder) {
 if (!mediaRecorderCtor || typeof mediaRecorderCtor.isTypeSupported !== 'function') {
  return '';
 }
 for (const mime of PREFERRED_MIME_TYPES) {
  try {
   if (mediaRecorderCtor.isTypeSupported(mime)) return mime;
  } catch {
   // Ignorera webbläsarspecifika exceptions vid MIME-probning
  }
 }
 return '';
}

/**
 * Formaterar millisekunder till kompakt `MM:SS`.
 * @param {number} ms
 * @returns {string}
 */
export function formatRecordingDuration(ms) {
 const safeSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
 const mins = Math.floor(safeSeconds / 60);
 const secs = safeSeconds % 60;
 return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Triggar ren lokal nedladdning av en färdig inspelning och städar objekt-URL.
 * @param {{ blob: Blob, filename: string }} result
 * @param {Document} [doc]
 */
export function downloadRecording(result, doc = globalThis.document) {
 if (!result?.blob || !doc || typeof URL?.createObjectURL !== 'function') return false;
 const url = URL.createObjectURL(result.blob);
 try {
  const link = doc.createElement('a');
  link.href = url;
  link.download = result.filename || 'concept-inspelning.webm';
  link.style.display = 'none';
  doc.body?.appendChild?.(link);
  link.click();
  link.remove();
  return true;
 } finally {
  setTimeout(() => {
   try {
    URL.revokeObjectURL(url);
   } catch {
    // Ignorera vid redan städad URL
   }
  }, 1500);
 }
}

/**
 * Skapar en kontroller för skärminspelning med ren state-maskin och automatisk spårstädning.
 * @param {{
 *  includeMic?: boolean,
 *  filePrefix?: string,
 *  onStateChange?: ((snapshot: { status: 'idle' | 'requesting' | 'recording' | 'saving' | 'error', elapsedMs: number, error?: string | null, lastResult?: { blob: Blob, filename: string, mimeType: string, durationMs: number } | null }) => void) | null,
 *  getMediaDevices?: (() => { getDisplayMedia: (constraints: Record<string, unknown>) => Promise<MediaStream>, getUserMedia?: (constraints: Record<string, unknown>) => Promise<MediaStream> }) | null,
 *  MediaRecorderCtor?: typeof MediaRecorder | null
 * }} [opts]
 */
export function createScreenRecorder({
 includeMic = false,
 filePrefix = 'concept-inspelning',
 onStateChange = null,
 getMediaDevices = null,
 MediaRecorderCtor = null
} = {}) {
 /** @type {'idle' | 'requesting' | 'recording' | 'saving' | 'error'} */
 let status = 'idle';
 let startedAt = 0;
 let elapsedMs = 0;
 /** @type {string | null} */
 let error = null;
 /** @type {{ blob: Blob, filename: string, mimeType: string, durationMs: number } | null} */
 let lastResult = null;
 /** @type {MediaStream | null} */
 let displayStream = null;
 /** @type {MediaStream | null} */
 let micStream = null;
 /** @type {MediaStream | null} */
 let combinedStream = null;
 /** @type {MediaRecorder | null} */
 let recorder = null;
 /** @type {Blob[]} */
 let chunks = [];
 /** @type {ReturnType<typeof setInterval> | null} */
 let tickTimer = null;
 /** @type {((result: { blob: Blob, filename: string, mimeType: string, durationMs: number }) => void) | null} */
 let pendingResolve = null;
 /** @type {((err: Error) => void) | null} */
 let pendingReject = null;
 /** @type {Promise<{ blob: Blob, filename: string, mimeType: string, durationMs: number }> | null} */
 let finalizePromise = null;

 const emit = () => {
  onStateChange?.({
   status,
   elapsedMs,
   error,
   lastResult
  });
 };

 const clearTicker = () => {
  if (tickTimer !== null) {
   clearInterval(tickTimer);
   tickTimer = null;
  }
 };

 const stopAllTracks = () => {
  for (const s of [displayStream, micStream, combinedStream]) {
   if (!s || typeof s.getTracks !== 'function') continue;
   for (const track of s.getTracks()) {
    try {
     track.stop();
    } catch {
     // Ignorera redan stoppade spår
    }
   }
  }
  displayStream = null;
  micStream = null;
  combinedStream = null;
 };

 const buildFilename = mimeType => {
  const iso = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const ext = String(mimeType || '').includes('mp4') ? 'mp4' : 'webm';
  return `${filePrefix}-${iso}.${ext}`;
 };

 const finishRecording = () => {
  clearTicker();
  const durationMs = startedAt > 0 ? Math.max(0, Date.now() - startedAt) : elapsedMs;
  elapsedMs = durationMs;
  const mimeType = recorder?.mimeType || 'video/webm';
  const BlobCtor = globalThis.Blob;
  const blob = typeof BlobCtor === 'function' ? new BlobCtor(chunks, {type: mimeType}) : /** @type {Blob} */ ({size: 0, type: mimeType});
  const result = {
   blob,
   filename: buildFilename(mimeType),
   mimeType,
   durationMs
  };
  chunks = [];
  recorder = null;
  stopAllTracks();
  status = 'idle';
  startedAt = 0;
  lastResult = result;
  finalizePromise = null;
  emit();
  pendingResolve?.(result);
  pendingResolve = null;
  pendingReject = null;
  return result;
 };

 /**
  * Startar skärminspelning (föredrar aktuell flik utan extra lagg).
  * @param {{ includeMic?: boolean }} [startOpts]
  */
 async function start(startOpts = {}) {
  if (status === 'recording' || status === 'requesting') {
   return false;
  }
  const md = getMediaDevices ? getMediaDevices() : globalThis.navigator?.mediaDevices;
  const RecCtor = MediaRecorderCtor ?? globalThis.MediaRecorder;
  if (!md || typeof md.getDisplayMedia !== 'function' || typeof RecCtor !== 'function') {
   status = 'error';
   error = 'Skärminspelning stöds inte i denna webbläsare.';
   emit();
   return false;
  }

  status = 'requesting';
  error = null;
  elapsedMs = 0;
  chunks = [];
  emit();

  try {
   const stream = await md.getDisplayMedia({
    video: {frameRate: {ideal: 30, max: 30}},
    audio: false,
    preferCurrentTab: true
   });
   displayStream = stream;

   const wantMic = Boolean(startOpts.includeMic ?? includeMic);
   const tracks = [...(typeof stream.getTracks === 'function' ? stream.getTracks() : [])];
   if (wantMic && typeof md.getUserMedia === 'function') {
    try {
     micStream = await md.getUserMedia({audio: true, video: false});
     if (typeof micStream.getAudioTracks === 'function') {
      tracks.push(...micStream.getAudioTracks());
     }
    } catch {
     // Fortsätt inspelningen med enbart video om mikrofon nekas
    }
   }

   const StreamCtor = globalThis.MediaStream;
   combinedStream = typeof StreamCtor === 'function' ? new StreamCtor(tracks) : stream;

   const mimeType = selectPreferredRecordingMimeType(RecCtor);
   const rec = mimeType ? new RecCtor(combinedStream, {mimeType}) : new RecCtor(combinedStream);
   recorder = rec;

   rec.ondataavailable = ev => {
    if (ev?.data && ev.data.size > 0) {
     chunks.push(ev.data);
    }
   };

   rec.onstop = () => {
    finishRecording();
   };

   rec.onerror = () => {
    clearTicker();
    stopAllTracks();
    const err = new Error('Skärminspelningen avbröts.');
    status = 'error';
    error = err.message;
    recorder = null;
    finalizePromise = null;
    emit();
    pendingReject?.(err);
    pendingResolve = null;
    pendingReject = null;
   };

   const videoTracks = typeof stream.getVideoTracks === 'function' ? stream.getVideoTracks() : [];
   for (const vt of videoTracks) {
    if (typeof vt.addEventListener === 'function') {
     vt.addEventListener(
      'ended',
      () => {
       if (status === 'recording') {
        void stop();
       }
      },
      {once: true}
     );
    }
   }

   rec.start(1000);
   startedAt = Date.now();
   status = 'recording';
   emit();

   tickTimer = setInterval(() => {
    if (status === 'recording' && startedAt > 0) {
     elapsedMs = Math.max(0, Date.now() - startedAt);
     emit();
    }
   }, 500);

   return true;
  } catch (err) {
   clearTicker();
   stopAllTracks();
   recorder = null;
   const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
   if (name === 'NotAllowedError' || name === 'AbortError') {
    status = 'idle';
    error = null;
   } else {
    status = 'error';
    error = err instanceof Error ? err.message : 'Kunde inte starta skärminspelningen.';
   }
   emit();
   return false;
  }
 }

 /**
  * Stoppar pågående inspelning och returnerar den färdiga videon.
  * @returns {Promise<{ blob: Blob, filename: string, mimeType: string, durationMs: number } | null>}
  */
 async function stop() {
  if (!recorder || status !== 'recording') {
   return finalizePromise;
  }
  status = 'saving';
  emit();

  finalizePromise = new Promise((resolve, reject) => {
   pendingResolve = resolve;
   pendingReject = reject;
   try {
    recorder?.stop();
   } catch (err) {
    clearTicker();
    stopAllTracks();
    recorder = null;
    finalizePromise = null;
    status = 'error';
    error = err instanceof Error ? err.message : 'Kunde inte avsluta skärminspelningen.';
    emit();
    reject(err instanceof Error ? err : new Error(error));
   }
  });
  return finalizePromise;
 }

 function dispose() {
  clearTicker();
  try {
   if (recorder && recorder.state !== 'inactive') {
    recorder.onstop = null;
    recorder.onerror = null;
    recorder.stop();
   }
  } catch {
   // Ignorera vid nedstängning
  }
  recorder = null;
  stopAllTracks();
  chunks = [];
  status = 'idle';
  startedAt = 0;
  elapsedMs = 0;
  finalizePromise = null;
  pendingResolve = null;
  pendingReject = null;
 }

 return {
  getState: () => ({status, elapsedMs, error, lastResult}),
  start,
  stop,
  dispose
 };
}
