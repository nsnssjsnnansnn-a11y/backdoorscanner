import { RobloxBinaryParser } from './binaryParser';

export interface ScanIssue {
  severity: 'high' | 'medium' | 'low';
  line?: number;
  content: string;
  description: string;
  ruleId: string;
  scriptName?: string;
}

export interface ScanResult {
  fileName: string;
  fileType: string;
  timestamp: number;
  issues: ScanIssue[];
  stats: {
    linesScanned: number;
    suspiciousCount: number;
    clean: boolean;
    extractedCharCount?: number; // Debug info
    extractionMethod?: string; // 'binary_decompressed', 'binary_raw', 'text', 'xml'
    previewContent?: string; // First 500 chars of extracted text for debugging
    fullContent?: string; // Full extracted text for conversion
  };
  error?: string;
}

export type ScanMode = 'fast' | 'deep';

interface ScanRule {
  id: string;
  severity: 'high' | 'medium' | 'low';
  description: string;
  regex: RegExp;
  modes: ScanMode[]; // Which modes this rule applies to
}

const RULES: ScanRule[] = [
  // CRITICAL / FAST SCAN RULES
  {
    id: 'LUA_BYTECODE',
    severity: 'high',
    description: 'Lua Bytecode detected. This is compiled code that is unreadable and highly suspicious in Roblox resources.',
    regex: /(\\27Lua|\x1bLua)/g,
    modes: ['fast', 'deep']
  },
  {
    id: 'REQUIRE_ANY_NUMBER',
    severity: 'medium',
    description: 'Found "require" with a numeric ID. This is how 99% of backdoors load their code. Verify this ID is trusted.',
    regex: /require\s*[\(\s]['"]?(\d+)/gi,
    modes: ['fast', 'deep']
  },
  {
    id: 'REQUIRE_ASSET',
    severity: 'high',
    description: 'Suspicious "require()" detected. This loads external code. Backdoors often use this with an Asset ID.',
    // Relaxed regex: matches require followed by numbers, hex, or variable-like things
    regex: /require\s*[\(\s]['"]?(\d+|0x[0-9a-f]+)/gi,
    modes: ['fast', 'deep']
  },
  {
    id: 'LOADSTRING_EXEC',
    severity: 'high',
    description: 'Direct "loadstring" usage. Executes code from a string.',
    regex: /loadstring\s*[\(\"\']/g,
    modes: ['fast', 'deep']
  },
  {
    id: 'GETFENV_ABUSE',
    severity: 'high',
    description: 'Abuse of "getfenv". Used to break sandboxes. (Matches function calls or variable assignments)',
    regex: /getfenv\b/g, // Matches "getfenv" anywhere as a word
    modes: ['fast', 'deep']
  },
  {
    id: 'SETFENV_ABUSE',
    severity: 'high',
    description: 'Abuse of "setfenv". Used to inject malicious globals. (Matches function calls or variable assignments)',
    regex: /setfenv\b/g, // Matches "setfenv" anywhere as a word
    modes: ['fast', 'deep']
  },
  {
    id: 'INSERT_SERVICE_LOAD',
    severity: 'high',
    description: 'InsertService usage. Can force-load infected models.',
    regex: /InsertService/gi, // Just the presence of InsertService is suspicious enough in this context
    modes: ['fast', 'deep']
  },
  
  // DEEP SCAN / HEURISTIC RULES
  {
    id: 'OBFUSCATION_STRING_CHAR',
    severity: 'medium',
    description: 'Heavy obfuscation detected (string.char spam).',
    regex: /(string\.char|string\.byte)/g, // Just usage of these in bulk is sus, but let's keep it simple
    modes: ['deep']
  },
  {
    id: 'OBFUSCATION_HEX_ESCAPE',
    severity: 'medium',
    description: 'Hex escape sequence spam (\\xFF\\xA1...). Used to hide strings.',
    regex: /(\\[xX][0-9a-fA-F]{2}){3,}/g, // Reduced to 3
    modes: ['deep']
  },
  {
    id: 'REVERSE_STRING_HIDE',
    severity: 'medium',
    description: 'Reversed string function. Often used to hide keywords.',
    regex: /string\.reverse/g,
    modes: ['deep']
  },
  {
    id: 'HTTP_SERVICE_EXFIL',
    severity: 'low',
    description: 'HttpService usage. Check for external data sending.',
    regex: /HttpService/gi,
    modes: ['deep']
  },
  {
    id: 'TELEPORT_SERVICE_FORCE',
    severity: 'low',
    description: 'TeleportService usage.',
    regex: /TeleportService/gi,
    modes: ['deep']
  },
  {
    id: 'HIDDEN_GUI_OVERLAY',
    severity: 'medium',
    description: 'Attempt to create a hidden GUI (Transparency=1 or massive coordinates).',
    regex: /(UDim2\.new\s*\(\s*2,\s*0,\s*2,\s*0\s*\)|Transparency\s*=\s*1|BackgroundTransparency\s*=\s*1)/g,
    modes: ['deep']
  },
  {
    id: 'SUSPICIOUS_VAR_NAMES',
    severity: 'medium',
    description: 'Suspicious variable naming (lIl, IlI, etc). Common in obfuscators.',
    regex: /\b(lIl|Ill|IlI|Il1|1lI|jj|weld|virus|infected|Hacked|Pwned)\b/gi,
    modes: ['deep']
  },
  {
    id: 'SUSPICIOUS_KEYWORDS',
    severity: 'medium',
    description: 'Keywords often associated with backdoors or loaders.',
    regex: /\b(Loader|MainModule|Admin|Anti-Virus|Backdoor|Payload|Infection)\b/gi,
    modes: ['deep']
  },
  {
    id: 'DYNAMIC_CODE_EXEC',
    severity: 'high',
    description: 'Dynamic code execution detected (loadstring with getfenv).',
    regex: /(loadstring|getfenv|setfenv)\s*[\(\"\']\s*[\\]\d+/gi,
    modes: ['deep']
  },
  {
    id: 'SYNAPSE_EXECUTOR',
    severity: 'medium',
    description: 'Executor-specific keywords detected (Synapse, Krnl).',
    regex: /\b(syn|rconsole|rfilesystem|getgenv|getrenv)\b/gi,
    modes: ['deep']
  }
];


export class Scanner {
  static async scanFile(file: File, mode: ScanMode): Promise<ScanResult> {
    const extension = file.name.split('.').pop()?.toLowerCase();
    
    if (extension === 'lua' || extension === 'txt') {
      const text = await file.text();
      return this.analyzeText(text, file.name, 'text', file.name, mode);
    } else if (extension === 'rbxlx' || extension === 'rbxmx') {
      const text = await file.text();
      return this.analyzeXml(text, file.name, 'xml', mode);
    } else if (extension === 'rbxl' || extension === 'rbxm') {
      // Binary files (.rbxl = Place, .rbxm = Model)
      try {
        const buffer = await file.arrayBuffer();
        
        // Check if it's actually XML disguised as binary
        const firstChars = new Uint8Array(buffer.slice(0, 50));
        const headerStr = String.fromCharCode.apply(null, Array.from(firstChars));
        if (headerStr.includes('<roblox') && !headerStr.includes('<roblox!')) {
            // It's likely XML
            const text = await file.text();
            return this.analyzeXml(text, file.name, 'xml_misnamed', mode);
        }

        const strings = RobloxBinaryParser.parse(buffer);
        
        // Even if we got strings, we might have missed something if the parser is imperfect.
        // But if we got NOTHING, we definitely need to fallback.
        // Actually, let's just use the parsed strings if we have them, as they are cleaner.
        // The parser now includes a "BRUTE FORCE" step so it should catch everything anyway.
        
        if (strings.length > 0) {
           const text = strings.join('\n');
           const result = this.analyzeText(text, file.name, 'binary_decompressed', "Decompressed Content", mode);
           
           // Add debug stats
           result.stats.extractedCharCount = text.length;
           result.stats.extractionMethod = 'binary_decompressed';
           result.stats.previewContent = text.substring(0, 500);
           result.stats.fullContent = text;

           if (result.issues.length > 0) {
             result.issues.forEach(i => {
               i.line = undefined;
               i.description = `[Binary Extract] ${i.description}`;
             });
           }
           return result;
        } else {
           // Fallback
           console.warn("Binary parser returned no strings. Falling back to raw text scan.");
           const text = await this.readBinaryAsText(file);
           const result = this.analyzeText(text, file.name, 'binary', "Binary Content", mode);
           
           result.stats.extractedCharCount = text.length;
           result.stats.extractionMethod = 'binary_raw_fallback';
           result.stats.previewContent = text.substring(0, 500);
           result.stats.fullContent = text;
           
           result.error = "Could not decompress binary file. Scanning raw strings only. (Try saving as .rbxlx in Studio)";
           return result;
        }
      } catch (e) {
        console.error("Binary parse error:", e);
        const text = await this.readBinaryAsText(file);
        const result = this.analyzeText(text, file.name, 'binary', "Binary Content", mode);
        
        result.stats.extractedCharCount = text.length;
        result.stats.extractionMethod = 'binary_error_fallback';
        result.stats.previewContent = text.substring(0, 500);

        result.error = "Error parsing binary file. Scanning raw strings only.";
        return result;
      }
    } else {
      return {
        fileName: file.name,
        fileType: extension || 'unknown',
        timestamp: Date.now(),
        issues: [],
        stats: { linesScanned: 0, suspiciousCount: 0, clean: false },
        error: "File type not supported. Try .lua, .rbxl, .rbxm, .rbxlx, or .rbxmx."
      };
    }
  }

  private static async readBinaryAsText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const buffer = reader.result as ArrayBuffer;
        const view = new Uint8Array(buffer);
        let str = '';
        const CHUNK_SIZE = 10000;
        for (let i = 0; i < view.length; i += CHUNK_SIZE) {
          const end = Math.min(i + CHUNK_SIZE, view.length);
          for (let j = i; j < end; j++) {
             const charCode = view[j];
             if (charCode >= 32 && charCode <= 126 || charCode === 10 || charCode === 13) {
                 str += String.fromCharCode(charCode);
             }
          }
        }
        resolve(str);
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  private static analyzeXml(xmlContent: string, fileName: string, type: string, mode: ScanMode): ScanResult {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlContent, "text/xml");
    
    // Select Scripts
    const scripts = xmlDoc.querySelectorAll('Item[class="Script"], Item[class="LocalScript"], Item[class="ModuleScript"]');
    
    // Select StringValues (often used to store malicious payloads)
    const stringValues = xmlDoc.querySelectorAll('Item[class="StringValue"]');

    let allIssues: ScanIssue[] = [];
    let totalLines = 0;

    if (scripts.length === 0 && stringValues.length === 0) {
      return this.analyzeText(xmlContent, fileName, type, "Main File", mode);
    }

    // Scan Scripts
    scripts.forEach((scriptNode) => {
      const sourceNode = scriptNode.querySelector('ProtectedString[name="Source"]');
      const scriptName = scriptNode.querySelector('Properties > string[name="Name"]')?.textContent || "Unknown Script";
      
      if (sourceNode && sourceNode.textContent) {
        const source = sourceNode.textContent;
        const result = this.analyzeText(source, fileName, 'script_chunk', scriptName, mode);
        allIssues = [...allIssues, ...result.issues];
        totalLines += result.stats.linesScanned;
      }
    });

    // Scan StringValues
    stringValues.forEach((valNode) => {
      const valueNode = valNode.querySelector('string[name="Value"]');
      const valName = valNode.querySelector('Properties > string[name="Name"]')?.textContent || "Unknown Value";

      if (valueNode && valueNode.textContent) {
        const content = valueNode.textContent;
        // Only scan if it looks like code (contains typical lua keywords)
        if (content.length > 50 && (content.includes('require') || content.includes('getfenv') || content.includes('loadstring') || content.includes('function'))) {
           const result = this.analyzeText(content, fileName, 'script_chunk', `StringValue: ${valName}`, mode);
           if (result.issues.length > 0) {
             // Add a specific note that this was found in a StringValue
             result.issues.forEach(i => i.description = `[In StringValue] ${i.description}`);
             allIssues = [...allIssues, ...result.issues];
           }
        }
      }
    });

    return {
      fileName,
      fileType: type,
      timestamp: Date.now(),
      issues: allIssues,
      stats: {
        linesScanned: totalLines,
        suspiciousCount: allIssues.length,
        clean: allIssues.length === 0
      }
    };
  }

  private static analyzeText(content: string, fileName: string, type: string, scriptName: string, mode: ScanMode): ScanResult {
    const lines = content.split('\n');
    const issues: ScanIssue[] = [];

    RULES.forEach(rule => {
      // Skip deep rules if in fast mode
      if (mode === 'fast' && !rule.modes.includes('fast')) return;

      const regex = new RegExp(rule.regex);
      
      if (!regex.test(content)) return;

      lines.forEach((line, index) => {
        const lineRegex = new RegExp(rule.regex);
        if (lineRegex.test(line)) {
          issues.push({
            severity: rule.severity,
            line: index + 1,
            content: line.trim().substring(0, 100) + (line.length > 100 ? '...' : ''),
            description: rule.description,
            ruleId: rule.id,
            scriptName: scriptName
          });
        }
      });
    });

    // Only do long line check in Deep mode
    if (mode === 'deep') {
      lines.forEach((line, index) => {
        if (line.length > 2000) {
          issues.push({
            severity: 'medium',
            line: index + 1,
            content: line.substring(0, 50) + '... [Length: ' + line.length + ']',
            description: 'Super long line found. Usually means minified code or obfuscation.',
            ruleId: 'LONG_LINE',
            scriptName: scriptName
          });
        }
      });
    }

    return {
      fileName,
      fileType: type,
      timestamp: Date.now(),
      issues,
      stats: {
        linesScanned: lines.length,
        suspiciousCount: issues.length,
        clean: issues.length === 0
      }
    };
  }
}
