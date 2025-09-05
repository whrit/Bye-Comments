/**
 * Language Detection Module
 * Determines programming language from file extensions and content analysis
 */

export interface LanguageInfo {
    name: string;
    extensions: string[];
    singleLineComment?: string[];
    multiLineComment?: { start: string; end: string; }[];
    stringDelimiters: string[];
    allowsNestedComments?: boolean;
    hasTemplateStrings?: boolean;
    hasRawStrings?: boolean;
}

/**
 * Comprehensive language definitions based on the implementation blueprint
 */
export const LANGUAGE_DEFINITIONS: LanguageInfo[] = [
    // C-style languages with // comments
    {
        name: 'javascript',
        extensions: ['.js', '.jsx', '.mjs', '.cjs'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'", '`'],
        hasTemplateStrings: true
    },
    {
        name: 'typescript',
        extensions: ['.ts', '.tsx'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'", '`'],
        hasTemplateStrings: true
    },
    {
        name: 'java',
        extensions: ['.java'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'c',
        extensions: ['.c', '.h'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'cpp',
        extensions: ['.cpp', '.hpp', '.cc', '.cxx'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'csharp',
        extensions: ['.cs'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'go',
        extensions: ['.go'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'", '`'],
        hasRawStrings: true
    },
    {
        name: 'rust',
        extensions: ['.rs'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"],
        allowsNestedComments: true,
        hasRawStrings: true
    },
    {
        name: 'swift',
        extensions: ['.swift'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"],
        allowsNestedComments: true
    },
    {
        name: 'kotlin',
        extensions: ['.kt', '.kts'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'php',
        extensions: ['.php', '.phtml'],
        singleLineComment: ['//', '#'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'scala',
        extensions: ['.scala', '.sc'],
        singleLineComment: ['//'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },

    // Shell-style languages with # comments
    {
        name: 'python',
        extensions: ['.py', '.pyw', '.pyi'],
        singleLineComment: ['#'],
        multiLineComment: [{ start: '"""', end: '"""' }, { start: "'''", end: "'''" }],
        stringDelimiters: ['"', "'"],
        hasRawStrings: true
    },
    {
        name: 'ruby',
        extensions: ['.rb', '.rbw'],
        singleLineComment: ['#'],
        multiLineComment: [{ start: '=begin', end: '=end' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'shell',
        extensions: ['.sh', '.bash', '.zsh'],
        singleLineComment: ['#'],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'perl',
        extensions: ['.pl', '.pm'],
        singleLineComment: ['#'],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'r',
        extensions: ['.r', '.R'],
        singleLineComment: ['#'],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'yaml',
        extensions: ['.yaml', '.yml'],
        singleLineComment: ['#'],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'dockerfile',
        extensions: ['.dockerfile', 'Dockerfile'],
        singleLineComment: ['#'],
        stringDelimiters: ['"', "'"]
    },

    // SQL-style languages with -- comments
    {
        name: 'sql',
        extensions: ['.sql'],
        singleLineComment: ['--'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'haskell',
        extensions: ['.hs', '.lhs'],
        singleLineComment: ['--'],
        multiLineComment: [{ start: '{-', end: '-}' }],
        stringDelimiters: ['"', "'"],
        allowsNestedComments: true
    },
    {
        name: 'lua',
        extensions: ['.lua'],
        singleLineComment: ['--'],
        multiLineComment: [{ start: '--[[', end: ']]' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'ada',
        extensions: ['.ada', '.adb', '.ads'],
        singleLineComment: ['--'],
        stringDelimiters: ['"', "'"]
    },

    // Assembly with ; comments
    {
        name: 'assembly',
        extensions: ['.asm', '.s'],
        singleLineComment: [';'],
        stringDelimiters: ['"', "'"]
    },

    // MATLAB-style with % comments
    {
        name: 'matlab',
        extensions: ['.m'],
        singleLineComment: ['%'],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'erlang',
        extensions: ['.erl'],
        singleLineComment: ['%'],
        stringDelimiters: ['"', "'"]
    },

    // VB-style with ' comments
    {
        name: 'vb',
        extensions: ['.vb', '.vbs'],
        singleLineComment: ["'"],
        stringDelimiters: ['"']
    },

    // Markup languages
    {
        name: 'html',
        extensions: ['.html', '.htm'],
        multiLineComment: [{ start: '<!--', end: '-->' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'xml',
        extensions: ['.xml'],
        multiLineComment: [{ start: '<!--', end: '-->' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'svg',
        extensions: ['.svg'],
        multiLineComment: [{ start: '<!--', end: '-->' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'vue',
        extensions: ['.vue'],
        multiLineComment: [{ start: '<!--', end: '-->' }],
        stringDelimiters: ['"', "'"]
    },
    {
        name: 'svelte',
        extensions: ['.svelte'],
        multiLineComment: [{ start: '<!--', end: '-->' }],
        stringDelimiters: ['"', "'"]
    },

    // CSS
    {
        name: 'css',
        extensions: ['.css'],
        multiLineComment: [{ start: '/*', end: '*/' }],
        stringDelimiters: ['"', "'"]
    },

    // Pascal-style
    {
        name: 'pascal',
        extensions: ['.pas', '.pp'],
        multiLineComment: [{ start: '(*', end: '*)' }, { start: '{', end: '}' }],
        stringDelimiters: ['"', "'"]
    },

    // PowerShell
    {
        name: 'powershell',
        extensions: ['.ps1', '.psm1'],
        singleLineComment: ['#'],
        multiLineComment: [{ start: '<#', end: '#>' }],
        stringDelimiters: ['"', "'"]
    }
];

/**
 * Cache for language detection results
 */
const languageCache: Map<string, LanguageInfo> = new Map();

/**
 * Detect language from file extension
 */
export function detectLanguageByExtension(filePath: string): LanguageInfo | null {
    if (languageCache.has(filePath)) {
        return languageCache.get(filePath)!;
    }

    const extension = getFileExtension(filePath).toLowerCase();
    
    // Special case for files without extensions
    const fileName = getFileName(filePath);
    if (fileName === 'dockerfile' || fileName.toLowerCase() === 'dockerfile') {
        const dockerLang = LANGUAGE_DEFINITIONS.find(lang => lang.name === 'dockerfile');
        if (dockerLang) {
            languageCache.set(filePath, dockerLang);
            return dockerLang;
        }
    }

    // Find language by extension
    const language = LANGUAGE_DEFINITIONS.find(lang => 
        lang.extensions.includes(extension)
    );

    if (language) {
        languageCache.set(filePath, language);
    }

    return language || null;
}

/**
 * Detect language from content analysis (fallback method)
 */
export function detectLanguageByContent(content: string): LanguageInfo | null {
    // Simple heuristics for content-based detection
    const lines = content.split('\n').slice(0, 10); // Check first 10 lines
    
    for (const line of lines) {
        const trimmed = line.trim();
        
        // Shebang detection
        if (trimmed.startsWith('#!')) {
            if (trimmed.includes('python')) {return LANGUAGE_DEFINITIONS.find(l => l.name === 'python') || null;}
            if (trimmed.includes('node')) {return LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript') || null;}
            if (trimmed.includes('bash') || trimmed.includes('sh')) {return LANGUAGE_DEFINITIONS.find(l => l.name === 'shell') || null;}
            if (trimmed.includes('ruby')) {return LANGUAGE_DEFINITIONS.find(l => l.name === 'ruby') || null;}
        }

        // Language-specific patterns
        if (trimmed.includes('import ') && trimmed.includes(' from ')) {
            return LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript') || null;
        }
        if (trimmed.startsWith('package ') || trimmed.includes('public class ')) {
            return LANGUAGE_DEFINITIONS.find(l => l.name === 'java') || null;
        }
        if (trimmed.includes('def ') && trimmed.endsWith(':')) {
            return LANGUAGE_DEFINITIONS.find(l => l.name === 'python') || null;
        }
        if (trimmed.includes('<?php')) {
            return LANGUAGE_DEFINITIONS.find(l => l.name === 'php') || null;
        }
    }

    return null;
}

/**
 * Get the primary language detection result
 */
export function detectLanguage(filePath: string, content?: string): LanguageInfo | null {
    // Try extension-based detection first
    let language = detectLanguageByExtension(filePath);
    
    // Fall back to content-based detection if needed and content is provided
    if (!language && content) {
        language = detectLanguageByContent(content);
    }
    
    return language;
}

/**
 * Clear the language detection cache
 */
export function clearLanguageCache(): void {
    languageCache.clear();
}

/**
 * Utility functions
 */
function getFileExtension(filePath: string): string {
    const lastDot = filePath.lastIndexOf('.');
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    
    if (lastDot > lastSlash) {
        return filePath.substring(lastDot);
    }
    return '';
}

function getFileName(filePath: string): string {
    const lastSlash = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'));
    return filePath.substring(lastSlash + 1);
}