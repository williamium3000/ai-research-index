// Reads what the validator and the site need from an MP4 header, without loading the video itself.
import fs from 'node:fs';

/** Returns { codec, width, height, duration, fastStart }, or null when the file is not a readable MP4. Duration is in seconds. */
export function probeMp4(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const { size } = fs.fstatSync(fd);
    const read = (at, n) => {
      const b = Buffer.alloc(Math.min(n, size - at));
      fs.readSync(fd, b, 0, b.length, at);
      return b;
    };
    let moov = null;
    let fastStart = null;
    for (let at = 0, n = 0; at + 8 <= size && n < 1000 && !moov; n++) {
      const head = read(at, 16);
      const type = head.toString('latin1', 4, 8);
      let length = head.readUInt32BE(0);
      if (length === 1 && head.length === 16) length = Number(head.readBigUInt64BE(8));
      if (length === 0) length = size - at;
      if (n === 0 && type !== 'ftyp') return null;
      if (length < 8 || at + length > size) return null;
      if (type === 'mdat') fastStart ??= false;
      if (type === 'moov') {
        fastStart ??= true;
        if (length > 32 * 1024 * 1024) return null;
        moov = read(at, length);
      }
      at += length;
    }
    if (!moov) return null;
    const entry = ['avc1', 'avc3', 'hvc1', 'hev1', 'av01', 'vp09', 'mp4v'].map((c) => [c, moov.indexOf(c, 0, 'latin1')]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])[0];
    const mvhd = moov.indexOf('mvhd', 0, 'latin1');
    if (!entry || mvhd < 0) return null;
    const long = moov[mvhd + 4] === 1;
    const scale = moov.readUInt32BE(mvhd + (long ? 24 : 16));
    const ticks = long ? Number(moov.readBigUInt64BE(mvhd + 28)) : moov.readUInt32BE(mvhd + 20);
    const codec = entry[0].startsWith('avc') ? 'h264' : entry[0];
    return { codec, width: moov.readUInt16BE(entry[1] + 28), height: moov.readUInt16BE(entry[1] + 30), duration: scale ? Math.round(ticks / scale) : 0, fastStart };
  } catch {
    return null;
  } finally {
    fs.closeSync(fd);
  }
}
