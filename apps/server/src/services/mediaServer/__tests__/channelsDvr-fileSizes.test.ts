import { describe, expect, it } from 'vitest';
import { FileSizeReader, readFileSizes } from '../channelsDvr/fileSizes.js';

// Entries shaped like GET /dvr/files, with the awkward parts a real list has: nested objects
// and lists, quotes, backslashes and brackets inside strings, and non-ASCII text.
const FILES = [
  {
    ID: '586',
    FileSize: 548242169,
    Path: 'TV/The Addams Family (1964) {imdb-tt0057729}/S02E30.mkv',
    Airing: { Title: 'Ophelia\'s "Career" {x} [y] \\', ID: 'nested', FileSize: 1 },
    Commercials: [12.5, 40.1],
  },
  { ID: 1353, FileSize: 117440512, Path: 'TV/Café ☕ Mañana/a.mpg' },
  { ID: '9', FileSize: 0 },
  { ID: '10' },
  { id: '11', file_size: 5 },
];
const EXPECTED = [
  ['586', 548242169],
  ['1353', 117440512],
  ['11', 5],
];

function readInPieces(text: string, size: number): Map<string, number> {
  const reader = new FileSizeReader();
  for (let i = 0; i < text.length; i += size) reader.push(text.slice(i, i + size));
  return reader.sizes;
}

describe('FileSizeReader', () => {
  it('reads each file id and size, wherever the text is split', () => {
    const json = JSON.stringify(FILES, null, 2);
    for (const size of [1, 2, 3, 7, 64, json.length]) {
      expect([...readInPieces(json, size)]).toEqual(EXPECTED);
    }
  });

  it('reads nothing from a response that is not a list of files', () => {
    for (const body of [
      '{"error":{"ID":"1","FileSize":5}}',
      '[[{"ID":"1","FileSize":5}]]',
      '[1,"a",null]',
      '',
    ]) {
      expect(readInPieces(body, 4).size).toBe(0);
    }
  });

  it('keeps the complete entries of a list that was cut off', () => {
    const sizes = readInPieces('[{"ID":"1","FileSize":5},{"ID":"2","FileSize":', 4);
    expect([...sizes]).toEqual([['1', 5]]);
  });
});

describe('readFileSizes', () => {
  it('reads a response body that arrives in small pieces, splitting characters across them', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(FILES));
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < bytes.length; i += 3) controller.enqueue(bytes.slice(i, i + 3));
        controller.close();
      },
    });
    expect([...(await readFileSizes(body))]).toEqual(EXPECTED);
  });
});
