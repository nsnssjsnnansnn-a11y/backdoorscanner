// Removed lz4js import
// import lz4js from 'lz4js';

export interface ExtractedScript {
  type: string;
  name: string;
  source: string;
}

export class RobloxBinaryParser {
  static parse(buffer: ArrayBuffer): string[] {
    const results: Set<string> = new Set();

    // 1. Try structured extraction (best for context)
    try {
        const scripts = this.extractScripts(buffer);
        if (scripts.length > 0) {
            scripts.forEach(s => results.add(`-- Script: ${s.name} (${s.type})\n${s.source}`));
        }
    } catch (e) {
        console.warn("Structured extraction failed", e);
    }

    // 2. Try chunk-based string extraction (good for properties)
    try {
        const chunkStrings = this.extractAllStrings(buffer);
        chunkStrings.forEach(s => results.add(s));
    } catch (e) {
        console.warn("Chunk extraction failed", e);
    }

    // 3. BRUTE FORCE: Extract all printable strings from the RAW buffer
    // This catches anything that wasn't compressed or was missed by the parser
    // We ALWAYS do this now to ensure we don't miss anything
    try {
        const rawStrings = this.extractStringsFromBytes(new Uint8Array(buffer));
        rawStrings.forEach(s => {
            // Only add if not already present (approximate check to save memory/time)
            // Actually, for a Set, exact match is fast.
            // But we want to avoid adding "require" if we already have "require(123)"? 
            // No, just add everything. The scanner regexes will find them.
            results.add(s);
        });
    } catch (e) {
        console.warn("Raw extraction failed", e);
    }

    return Array.from(results);
  }

  static extractScripts(buffer: ArrayBuffer): ExtractedScript[] {
    try {
      const uint8 = new Uint8Array(buffer);
      
      // Check Header (relaxed)
      const headerStr = String.fromCharCode.apply(null, Array.from(uint8.slice(0, 8)));
      if (!headerStr.startsWith('<roblox!')) {
        return [];
      }

      const typeMap = new Map<number, string>();
      const typeCounts = new Map<number, number>();
      const typeProps = new Map<number, { names: string[], sources: string[] }>();

      // Robust Chunk Scanning
      // We scan the file for chunk signatures instead of assuming contiguous layout
      const chunks = this.scanForChunks(buffer);

      for (const chunk of chunks) {
          // Process Chunk
          if (chunk.type === 'INST') {
              this.processInstChunk(chunk.data, typeMap, typeCounts, typeProps);
          } else if (chunk.type === 'PROP') {
              this.processPropChunk(chunk.data, typeMap, typeCounts, typeProps);
          }
      }

      // Reconstruct Scripts
      const results: ExtractedScript[] = [];
      typeMap.forEach((className, typeId) => {
          if (className === 'Script' || className === 'LocalScript' || className === 'ModuleScript') {
              const props = typeProps.get(typeId);
              if (props && props.sources.length > 0) {
                  // We assume sources and names are aligned by index if they exist
                  // This is generally true for Roblox binary format as properties are stored in SoA (Struct of Arrays)
                  for (let i = 0; i < props.sources.length; i++) {
                      const name = props.names[i] || `${className}_${i}`;
                      results.push({
                          type: className,
                          name: name,
                          source: props.sources[i]
                      });
                  }
              }
          }
      });

      return results;
    } catch (e) {
      console.error("Script extraction error:", e);
      return [];
    }
  }

  static extractAllStrings(buffer: ArrayBuffer): string[] {
    try {
      const allStrings: string[] = [];
      
      // Robust Chunk Scanning
      const chunks = this.scanForChunks(buffer);

      for (const chunk of chunks) {
          const strings = this.extractStringsFromBytes(chunk.data);
          allStrings.push(...strings);
      }
      
      return allStrings;
    } catch (e) {
      console.error("String extraction error:", e);
      return [];
    }
  }

  // Scans the buffer for valid chunks, skipping garbage/unknown data
  private static scanForChunks(buffer: ArrayBuffer): { type: string, data: Uint8Array }[] {
      const chunks: { type: string, data: Uint8Array }[] = [];
      const view = new DataView(buffer);
      const uint8 = new Uint8Array(buffer);
      const len = buffer.byteLength;
      
      // Known chunk types
      const validTypes = new Set(["INST", "PROP", "PRNT", "META", "SSTR", "SIGN", "END\0"]);
      
      let offset = 8; // Skip magic
      
      while (offset <= len - 16) { // Min chunk header size is ~16 bytes
          // Check for valid tag
          const type = String.fromCharCode(uint8[offset], uint8[offset+1], uint8[offset+2], uint8[offset+3]);
          
          if (validTypes.has(type)) {
              // Potential chunk found
              const compressedSize = view.getUint32(offset + 4, true);
              const uncompressedSize = view.getUint32(offset + 8, true);
              // const reserved = view.getUint32(offset + 12, true);

              // Sanity check sizes
              if (compressedSize > len - offset) {
                  // Invalid size, probably false positive
                  offset++;
                  continue;
              }

              // Extract data
              const chunkHeaderSize = 16;
              const chunkData = new Uint8Array(buffer, offset + chunkHeaderSize, compressedSize);
              
              let data: Uint8Array | null = null;
              
              if (compressedSize > 0) {
                  try {
                      // Try to decompress
                      data = this.decompressLZ4(chunkData, uncompressedSize);
                  } catch (e) {
                      // Decompression failed. 
                      // Fallback: Use the raw compressed data!
                      // LZ4 literals are stored raw, so we might still find keywords like "require" 
                      // or script sources inside the compressed stream.
                      data = chunkData;
                  }
              } else {
                  data = chunkData;
              }

              if (data) {
                  chunks.push({ type, data });
                  // Advance offset
                  offset += chunkHeaderSize + compressedSize;
                  continue;
              }
          }
          
          // If we didn't find a valid chunk or failed to process it, advance by 1 byte
          // This is the "brute force" part to find the next valid header
          offset++;
      }
      
      return chunks;
  }

  // Custom LZ4 Decompressor for raw blocks (Roblox uses raw LZ4 blocks, not frames)
  private static decompressLZ4(input: Uint8Array, outputSize: number): Uint8Array {
      const output = new Uint8Array(outputSize);
      let i = 0;
      let o = 0;

      while (i < input.length && o < outputSize) {
          const token = input[i++];
          let literalLen = token >> 4;
          let matchLen = (token & 0x0F) + 4;

          // Parse literal length
          if (literalLen === 15) {
              let byte = 0;
              do {
                  if (i >= input.length) break;
                  byte = input[i++];
                  literalLen += byte;
              } while (byte === 255);
          }

          // Copy literals
          if (i + literalLen > input.length) {
              // Partial copy if we run out of input (shouldn't happen in valid blocks)
              const safeLen = input.length - i;
              output.set(input.subarray(i, i + safeLen), o);
              break; 
          }
          
          // Safety check for output buffer
          if (o + literalLen > output.length) {
             // console.warn("LZ4 Output buffer overflow (literals)");
             // Copy what fits
             const safeLen = output.length - o;
             output.set(input.subarray(i, i + safeLen), o);
             break;
          }
          
          output.set(input.subarray(i, i + literalLen), o);
          i += literalLen;
          o += literalLen;

          if (i >= input.length || o >= outputSize) break;

          // Parse match offset
          if (i + 1 >= input.length) break;
          const offset = input[i] | (input[i + 1] << 8);
          i += 2;
          if (offset === 0) break; // Invalid offset

          // Parse match length
          if (matchLen === 19) { // 15 + 4
              let byte = 0;
              do {
                  if (i >= input.length) break;
                  byte = input[i++];
                  matchLen += byte;
              } while (byte === 255);
          }

          // Copy match
          // Safety check for output buffer
          if (o + matchLen > output.length) {
              // console.warn("LZ4 Output buffer overflow (match)");
              matchLen = output.length - o;
          }
          
          // Manual copy for overlap safety (LZ4 matches can overlap with current output)
          // e.g. repeat previous byte
          for (let j = 0; j < matchLen; j++) {
              // Check if offset is valid
              if (o - offset + j < 0) continue; 
              output[o + j] = output[o - offset + j];
          }
          o += matchLen;
      }

      return output;
  }

  private static processInstChunk(data: Uint8Array, typeMap: Map<number, string>, typeCounts: Map<number, number>, typeProps: Map<number, any>) {
      try {
        const instView = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const typeId = instView.getUint32(0, true);
        const typeNameLen = instView.getUint32(4, true);
        const typeName = String.fromCharCode.apply(null, Array.from(data.slice(8, 8 + typeNameLen)));
        const objectCount = instView.getUint32(8 + typeNameLen, true);
        
        typeMap.set(typeId, typeName);
        typeCounts.set(typeId, objectCount);
        
        if (!typeProps.has(typeId)) {
            typeProps.set(typeId, { names: [], sources: [] });
        }
      } catch (e) {}
  }

  private static processPropChunk(data: Uint8Array, typeMap: Map<number, string>, typeCounts: Map<number, number>, typeProps: Map<number, any>) {
      try {
        const propView = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const typeId = propView.getUint32(0, true);
        const propNameLen = propView.getUint32(4, true);
        const propName = String.fromCharCode.apply(null, Array.from(data.slice(8, 8 + propNameLen)));
        const dataType = data[8 + propNameLen];
        
        // We used to only check "Name" and "Source", but backdoors can hide in "Value" (StringValue),
        // "Tags", "Attributes", or even "TextureId".
        // To be safe, we extract ALL string data (Type 0x1) and ProtectedString data (Type 0x2).
        if (dataType === 0x1 || dataType === 0x2) {
            const valuesStart = 8 + propNameLen + 1;
            const valuesData = data.slice(valuesStart);
            const strings = this.parseStringBlock(valuesData, typeCounts.get(typeId) || 0);
            
            const props = typeProps.get(typeId);
            if (props) {
                if (propName === "Name") {
                    props.names = strings;
                } else if (propName === "Source") {
                    props.sources = strings;
                } else {
                    // Store other strings in sources too so they get scanned, but maybe prefix them?
                    // For now, let's just append them to sources to ensure they are scanned.
                    // But wait, if we append them, they won't align with names!
                    // We should only use "Source" for the structured script extraction.
                    // Other strings should be returned via the chunkStrings fallback or a separate mechanism.
                    // Let's NOT add them to props.sources here to avoid misalignment.
                    // The extractAllStrings method (chunk-based extraction) will catch these anyway!
                }
            }
        }
      } catch (e) {}
  }

  private static parseStringBlock(data: Uint8Array, count: number): string[] {
      const strings: string[] = [];
      let offset = 0;
      const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
      
      for (let i = 0; i < count; i++) {
          if (offset + 4 > data.length) break;
          const len = view.getUint32(offset, true);
          offset += 4;
          
          if (offset + len > data.length) break;
          const str = String.fromCharCode.apply(null, Array.from(data.slice(offset, offset + len)));
          strings.push(str);
          offset += len;
      }
      return strings;
  }

  private static extractStringsFromBytes(data: Uint8Array): string[] {
      const found: string[] = [];
      let currentStr = '';
      
      for (let i = 0; i < data.length; i++) {
          const char = data[i];
          // Allow printable ASCII (32-126) AND some extended ASCII (128-255) often used in obfuscation
          // Also allow tab (9), newline (10), return (13)
          if ((char >= 32 && char <= 126) || (char >= 128) || char === 10 || char === 13 || char === 9) {
              currentStr += String.fromCharCode(char);
          } else {
              if (currentStr.length > 3) { // Reduced from 6 to 3 to catch short keywords
                  found.push(currentStr);
              }
              currentStr = '';
          }
      }
      if (currentStr.length > 3) {
          found.push(currentStr);
      }
      return found;
  }
}
