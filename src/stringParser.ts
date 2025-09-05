/**
 * String Parser Module
 * Detects and maps string literal boundaries to protect content from comment removal
 */

import { LanguageInfo } from './languageDetector';

export interface StringRegion {
    start: number;
    end: number;
    delimiter: string;
    isTemplate?: boolean;
    isRaw?: boolean;
    line: number;
    column: number;
}

export interface StringLiteralPattern {
    startPattern: string;
    endPattern: string;
    escapeChar: string;
    allowsLineBreaks: boolean;
    isTemplate?: boolean;
    isRaw?: boolean;
}

/**
 * Get string literal patterns for a given language
 */
export function getStringPatterns(language: LanguageInfo): StringLiteralPattern[] {
    const patterns: StringLiteralPattern[] = [];

    // Language-specific patterns FIRST (longer patterns should come first)
    switch (language.name) {
        case 'python':
            // Triple-quoted strings (can be multiline)
            patterns.push(
                {
                    startPattern: '"""',
                    endPattern: '"""',
                    escapeChar: '\\',
                    allowsLineBreaks: true
                },
                {
                    startPattern: "'''",
                    endPattern: "'''",
                    escapeChar: '\\',
                    allowsLineBreaks: true
                }
            );
            // Raw strings
            if (language.hasRawStrings) {
                patterns.push(
                    {
                        startPattern: 'r"',
                        endPattern: '"',
                        escapeChar: '',
                        allowsLineBreaks: false,
                        isRaw: true
                    },
                    {
                        startPattern: "r'",
                        endPattern: "'",
                        escapeChar: '',
                        allowsLineBreaks: false,
                        isRaw: true
                    },
                    {
                        startPattern: 'r"""',
                        endPattern: '"""',
                        escapeChar: '',
                        allowsLineBreaks: true,
                        isRaw: true
                    }
                );
            }
            break;

        case 'go':
            // Raw string literals (backticks)
            if (language.hasRawStrings) {
                patterns.push({
                    startPattern: '`',
                    endPattern: '`',
                    escapeChar: '',
                    allowsLineBreaks: true,
                    isRaw: true
                });
            }
            break;

        case 'rust':
            // Raw string literals
            if (language.hasRawStrings) {
                patterns.push({
                    startPattern: 'r"',
                    endPattern: '"',
                    escapeChar: '',
                    allowsLineBreaks: false,
                    isRaw: true
                });
            }
            break;

        case 'csharp':
            // Verbatim strings
            patterns.push({
                startPattern: '@"',
                endPattern: '"',
                escapeChar: '""', // Double quotes for escaping
                allowsLineBreaks: true,
                isRaw: true
            });
            break;
    }

    // Add basic quoted strings AFTER language-specific patterns
    for (const delimiter of language.stringDelimiters) {
        if (delimiter === '`' && language.hasTemplateStrings) {
            // Template literals (JavaScript/TypeScript)
            patterns.push({
                startPattern: '`',
                endPattern: '`',
                escapeChar: '\\',
                allowsLineBreaks: true,
                isTemplate: true
            });
        } else {
            // Regular quoted strings
            patterns.push({
                startPattern: delimiter,
                endPattern: delimiter,
                escapeChar: '\\',
                allowsLineBreaks: false
            });
        }
    }

    return patterns;
}

/**
 * Parse all string literals in the given content
 */
export function parseStringLiterals(content: string, language: LanguageInfo): StringRegion[] {
    const patterns = getStringPatterns(language);
    const stringRegions: StringRegion[] = [];
    
    let position = 0;
    let line = 1;
    let column = 1;

    while (position < content.length) {
        // Check for string start at current position
        const stringMatch = findStringStart(content, position, patterns);
        
        if (stringMatch) {
            const stringRegion = parseStringRegion(
                content, 
                stringMatch.position, 
                stringMatch.pattern,
                line,
                column
            );
            
            if (stringRegion) {
                stringRegions.push(stringRegion);
                position = stringRegion.end;
                
                // Update line/column tracking
                const stringContent = content.substring(stringMatch.position, stringRegion.end);
                const newlines = stringContent.split('\n').length - 1;
                if (newlines > 0) {
                    line += newlines;
                    column = stringContent.length - stringContent.lastIndexOf('\n');
                } else {
                    column += stringContent.length;
                }
                continue;
            }
        }

        // Update position and line/column tracking
        if (content[position] === '\n') {
            line++;
            column = 1;
        } else {
            column++;
        }
        position++;
    }

    return stringRegions.sort((a, b) => a.start - b.start);
}

/**
 * Find string start pattern at given position
 */
function findStringStart(content: string, position: number, patterns: StringLiteralPattern[]): 
    { position: number; pattern: StringLiteralPattern } | null {
    
    for (const pattern of patterns) {
        if (content.substr(position, pattern.startPattern.length) === pattern.startPattern) {
            return { position, pattern };
        }
    }
    return null;
}

/**
 * Parse a complete string region from start position
 */
function parseStringRegion(
    content: string, 
    startPos: number, 
    pattern: StringLiteralPattern,
    startLine: number,
    startColumn: number
): StringRegion | null {
    
    let position = startPos + pattern.startPattern.length;
    const startDelimiter = pattern.startPattern;
    
    while (position < content.length) {
        // Check for end pattern
        if (content.substr(position, pattern.endPattern.length) === pattern.endPattern) {
            return {
                start: startPos,
                end: position + pattern.endPattern.length,
                delimiter: startDelimiter,
                isTemplate: pattern.isTemplate,
                isRaw: pattern.isRaw,
                line: startLine,
                column: startColumn
            };
        }

        // Handle escape sequences (if not raw string)
        if (!pattern.isRaw && pattern.escapeChar && 
            content.substr(position, pattern.escapeChar.length) === pattern.escapeChar) {
            // Skip escaped character(s)
            position += pattern.escapeChar.length;
            if (position < content.length) {
                position++; // Skip the escaped character
            }
            continue;
        }

        // Check for line breaks in single-line strings
        if (!pattern.allowsLineBreaks && content[position] === '\n') {
            // Unterminated string - treat as invalid
            return null;
        }

        position++;
    }

    // Unterminated string
    return null;
}

/**
 * Check if a position is inside any string region
 */
export function isInsideString(position: number, stringRegions: StringRegion[]): boolean {
    return stringRegions.some(region => 
        position >= region.start && position < region.end
    );
}

/**
 * Get string region containing the given position
 */
export function getStringRegionAt(position: number, stringRegions: StringRegion[]): StringRegion | null {
    return stringRegions.find(region => 
        position >= region.start && position < region.end
    ) || null;
}

/**
 * Merge overlapping string regions (should not happen in valid code, but defensive)
 */
export function mergeStringRegions(regions: StringRegion[]): StringRegion[] {
    if (regions.length <= 1) {return regions;}

    const sorted = [...regions].sort((a, b) => a.start - b.start);
    const merged: StringRegion[] = [];
    
    let current = sorted[0];
    
    for (let i = 1; i < sorted.length; i++) {
        const next = sorted[i];
        
        if (next.start <= current.end) {
            // Overlapping regions - merge them
            current = {
                ...current,
                end: Math.max(current.end, next.end)
            };
        } else {
            merged.push(current);
            current = next;
        }
    }
    
    merged.push(current);
    return merged;
}

/**
 * Validate string regions for debugging
 */
export function validateStringRegions(content: string, regions: StringRegion[]): boolean {
    for (const region of regions) {
        if (region.start < 0 || region.end > content.length || region.start >= region.end) {
            console.error('Invalid string region:', region);
            return false;
        }
        
        const stringContent = content.substring(region.start, region.end);
        if (!stringContent.startsWith(region.delimiter)) {
            console.error('String region does not start with expected delimiter:', region);
            return false;
        }
    }
    
    return true;
}