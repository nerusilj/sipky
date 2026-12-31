// Odstraňuje pouze přesné digitální nuly na okrajích řeči. Žádný práh
// hlasitosti, změna vzorků, frekvence ani ztrátové kódování.
export const SPEECH_EDGE_PADDING_MS = 80;

export function trimSpeechWav(input) {
  if (input.byteLength < 44) return input;
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const tag = offset => String.fromCharCode(...input.subarray(offset, offset + 4));
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE' || view.getUint32(4, true) !== input.byteLength - 8) return input;
  let format, data;
  for (let offset = 12; offset < input.byteLength;) {
    if (offset + 8 > input.byteLength) return input;
    const id = tag(offset), length = view.getUint32(offset + 4, true);
    const end = offset + 8 + length, next = end + length % 2;
    if (next > input.byteLength) return input;
    if (id === 'fmt ') {
      if (format || length < 16) return input;
      format = { kind: view.getUint16(offset + 8, true), channels: view.getUint16(offset + 10, true),
        rate: view.getUint32(offset + 12, true), byteRate: view.getUint32(offset + 16, true),
        align: view.getUint16(offset + 20, true), bits: view.getUint16(offset + 22, true) };
    } else if (id === 'data') {
      if (data) return input;
      data = { start: offset + 8, end, length };
    } else if (!['LIST', 'JUNK', 'PAD '].includes(id)) {
      // Nezasahovat do souborů s časovanými cue / smpl / fact nebo neznámou
      // strukturou, jejíž metadata by vyžadovala přepočet pozic vzorků.
      return input;
    }
    offset = next;
  }
  if (!format || !data || format.kind !== 1 || format.channels !== 1 || format.bits !== 16
    || format.align !== 2 || !format.rate || format.byteRate !== format.rate * 2 || data.length % 2) return input;
  const frames = data.length / 2;
  let first = 0, last = frames;
  while (first < frames && view.getInt16(data.start + first * 2, true) === 0) first++;
  if (first === frames) return input;
  while (last > first && view.getInt16(data.start + (last - 1) * 2, true) === 0) last--;
  const padding = Math.ceil(format.rate * SPEECH_EDGE_PADDING_MS / 1000);
  const start = Math.max(0, first - padding), end = Math.min(frames, last + padding);
  const removed = (start + frames - end) * 2;
  if (!removed) return input;
  const length = (end - start) * 2;
  const output = new Uint8Array(input.byteLength - removed);
  output.set(input.subarray(0, data.start));
  output.set(input.subarray(data.start + start * 2, data.start + end * 2), data.start);
  output.set(input.subarray(data.end), data.start + length);
  const result = new DataView(output.buffer);
  result.setUint32(4, output.byteLength - 8, true);
  result.setUint32(data.start - 4, length, true);
  return output;
}
