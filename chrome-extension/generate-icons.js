#!/usr/bin/env node
// Generates minimal valid PNG icons for the Chrome extension.
// Uses only Node.js built-ins: fs, zlib, path — no npm install needed.
'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// CRC32 table for PNG chunk checksum computation
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.allocUnsafe(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.allocUnsafe(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function makePng(size) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR: width, height, bit depth 8, color type 2 (RGB), compression 0, filter 0, interlace 0
  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Build raw pixel data: each row prefixed with filter byte 0 (None)
  // Color: #1a73e8 (Google Blue) — R=26, G=115, B=232
  const R = 26, G = 115, B = 232;
  const rowSize = 1 + size * 3; // filter byte + RGB pixels
  const rawData = Buffer.allocUnsafe(size * rowSize);
  for (let y = 0; y < size; y++) {
    const rowOff = y * rowSize;
    rawData[rowOff] = 0; // filter type None
    for (let x = 0; x < size; x++) {
      rawData[rowOff + 1 + x * 3 + 0] = R;
      rawData[rowOff + 1 + x * 3 + 1] = G;
      rawData[rowOff + 1 + x * 3 + 2] = B;
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idat = pngChunk('IDAT', compressed);
  const iend = pngChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, pngChunk('IHDR', ihdr), idat, iend]);
}

const outDir = path.join(__dirname, 'icons');
fs.mkdirSync(outDir, { recursive: true });

for (const size of [16, 48, 128]) {
  const outPath = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(outPath, makePng(size));
  console.log(`Generated ${outPath}`);
}
