/**
 * File sizes from Channels DVR's full file list, `GET /dvr/files`.
 *
 * The list has every file in the DVR library, imports included, and it is the only place
 * Channels gives a file's size. With a large import it can pass 600 MB, more than Node can hold
 * as one string, so reading it with `response.json()` fails. Instead the list is read in pieces
 * as it downloads: each file's entry is cut out on its own, parsed, and only its id and size
 * are kept. Memory use stays at about one entry, however long the list is.
 */

/**
 * Collects `ID` and `FileSize` from a JSON array of file entries fed to it in pieces of any size.
 * Anything that isn't an array of objects gives no sizes.
 */
export class FileSizeReader {
  readonly sizes = new Map<string, number>();
  /** Nesting depth: 1 inside the top-level array, 2 inside one file's entry. */
  private depth = 0;
  private inString = false;
  private escaped = false;
  /** False once the response turns out not to be an array. */
  private isList: boolean | null = null;
  /** The current file entry, collected so far. */
  private entry: string[] = [];

  push(text: string): void {
    if (this.isList === false) return;
    let start = this.depth >= 2 ? 0 : -1;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      if (this.inString) {
        if (this.escaped) this.escaped = false;
        else if (c === 0x5c)
          this.escaped = true; // backslash
        else if (c === 0x22) this.inString = false; // quote
        continue;
      }
      if (this.isList === null) {
        if (c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09) continue;
        this.isList = c === 0x5b; // [
        if (!this.isList) return;
      }
      if (c === 0x22) {
        this.inString = true;
      } else if (c === 0x7b || c === 0x5b) {
        // { or [
        if (this.depth === 1) {
          // A list inside the list is not a file list.
          if (c === 0x5b) return this.stop();
          start = i;
        }
        this.depth++;
      } else if (c === 0x7d || c === 0x5d) {
        // } or ]
        this.depth--;
        if (this.depth === 1 && start !== -1) {
          this.entry.push(text.slice(start, i + 1));
          this.read(this.entry.join(''));
          this.entry = [];
          start = -1;
        }
      }
      if (this.depth < 0) return this.stop();
    }
    if (start !== -1) this.entry.push(text.slice(start));
  }

  private stop(): void {
    this.isList = false;
    this.entry = [];
  }

  private read(json: string): void {
    let file: unknown;
    try {
      file = JSON.parse(json);
    } catch {
      return;
    }
    if (!file || typeof file !== 'object') return;
    const entry = file as Record<string, unknown>;
    const id = entry.ID ?? entry.id;
    const size = entry.FileSize ?? entry.file_size;
    if (
      (typeof id === 'string' || typeof id === 'number') &&
      typeof size === 'number' &&
      size > 0
    ) {
      this.sizes.set(String(id), size);
    }
  }
}

/** Read a `/dvr/files` response body into file sizes keyed by file id. */
export async function readFileSizes(
  body: ReadableStream<Uint8Array>
): Promise<Map<string, number>> {
  const reader = new FileSizeReader();
  const decoder = new TextDecoder();
  for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
    reader.push(decoder.decode(chunk, { stream: true }));
  }
  reader.push(decoder.decode());
  return reader.sizes;
}
