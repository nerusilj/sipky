// Přibalené a vygenerované WAV jsou dostupné i pro TV bez fetch(blob:), který může blokovat CSP WebView.
const blobs = new Map<string, Blob>();
export function createAudioBlob(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>): string {
  const blob = new Blob([bytes], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob); blobs.set(url, blob); return url;
}
export function releaseAudioBlob(url: string): void { blobs.delete(url); URL.revokeObjectURL(url); }
export const getAudioBlob = (url: string): Blob | undefined => blobs.get(url);
