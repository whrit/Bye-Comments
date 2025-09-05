/**
 * Comment Detector Module
 * Core comment detection and removal logic for multiple programming languages
 */

import { LanguageInfo } from './languageDetector';
import { StringRegion, isInsideString } from './stringParser';
import { CommentPreservationRules } from './configManager';

export interface Comment {
    start: number;
    end: number;
    type: 'single' | 'multi' | 'docstring' | 'special';
    content: string;
    line: number;
    column: number;
    preserve: boolean;
    reason?: string; // Reason for preservation
}

export interface CommentPattern {
    type: 'single' | 'multi' | 'docstring' | 'special';
    startPattern: string;
    endPattern?: string;
    languages: string[];
    preserveByDefault: boolean;
    escapeSequences?: string[];
    isNested?: boolean;
}

/**
 * Comprehensive comment patterns based on the implementation blueprint
 */
export const COMMENT_PATTERNS: CommentPattern[] = [
    // C-style single line comments
    {
        type: 'single',
        startPattern: '//',
        languages: ['javascript', 'typescript', 'java', 'c', 'cpp', 'csharp', 'go', 'rust', 'swift', 'kotlin', 'php', 'scala'],
        preserveByDefault: false
    },
    
    // C-style multi-line comments
    {
        type: 'multi',
        startPattern: '/*',
        endPattern: '*/',
        languages: ['javascript', 'typescript', 'java', 'c', 'cpp', 'csharp', 'go', 'rust', 'php', 'scala', 'css'],
        preserveByDefault: false
    },

    // JSDoc comments (special preservation)
    {
        type: 'special',
        startPattern: '/**',
        endPattern: '*/',
        languages: ['javascript', 'typescript', 'java'],
        preserveByDefault: true
    },

    // Shell-style comments
    {
        type: 'single',
        startPattern: '#',
        languages: ['python', 'ruby', 'shell', 'perl', 'r', 'yaml', 'dockerfile', 'powershell'],
        preserveByDefault: false
    },

    // Python docstrings
    {
        type: 'docstring',
        startPattern: '"""',
        endPattern: '"""',
        languages: ['python'],
        preserveByDefault: true
    },
    {
        type: 'docstring',
        startPattern: "'''",
        endPattern: "'''",
        languages: ['python'],
        preserveByDefault: true
    },

    // Ruby block comments
    {
        type: 'multi',
        startPattern: '=begin',
        endPattern: '=end',
        languages: ['ruby'],
        preserveByDefault: false
    },

    // SQL-style comments
    {
        type: 'single',
        startPattern: '--',
        languages: ['sql', 'haskell', 'lua', 'ada'],
        preserveByDefault: false
    },

    // Haskell nested comments
    {
        type: 'multi',
        startPattern: '{-',
        endPattern: '-}',
        languages: ['haskell'],
        preserveByDefault: false,
        isNested: true
    },

    // Lua block comments
    {
        type: 'multi',
        startPattern: '--[[',
        endPattern: ']]',
        languages: ['lua'],
        preserveByDefault: false
    },

    // Assembly comments
    {
        type: 'single',
        startPattern: ';',
        languages: ['assembly'],
        preserveByDefault: false
    },

    // MATLAB-style comments
    {
        type: 'single',
        startPattern: '%',
        languages: ['matlab', 'erlang'],
        preserveByDefault: false
    },

    // VB-style comments
    {
        type: 'single',
        startPattern: "'",
        languages: ['vb'],
        preserveByDefault: false
    },

    // HTML/XML comments
    {
        type: 'multi',
        startPattern: '<!--',
        endPattern: '-->',
        languages: ['html', 'xml', 'svg', 'vue', 'svelte'],
        preserveByDefault: false
    },

    // Pascal comments
    {
        type: 'multi',
        startPattern: '(*',
        endPattern: '*)',
        languages: ['pascal'],
        preserveByDefault: false
    },
    {
        type: 'multi',
        startPattern: '{',
        endPattern: '}',
        languages: ['pascal'],
        preserveByDefault: false
    },

    // PowerShell block comments
    {
        type: 'multi',
        startPattern: '<#',
        endPattern: '#>',
        languages: ['powershell'],
        preserveByDefault: false
    }
];

/**
 * Comment Detector class
 */
export class CommentDetector {
    private language: LanguageInfo;
    private preservationRules: CommentPreservationRules;
    private applicablePatterns: CommentPattern[];

    constructor(language: LanguageInfo, preservationRules: CommentPreservationRules) {
        this.language = language;
        this.preservationRules = preservationRules;
        this.applicablePatterns = this.getApplicablePatterns();
    }

    /**
     * Find all comments in the given content
     */
    public findComments(content: string, stringRegions: StringRegion[]): Comment[] {
        const comments: Comment[] = [];
        let position = 0;
        let line = 1;
        let column = 1;

        while (position < content.length) {
            // Skip if we're inside a string
            if (isInsideString(position, stringRegions)) {
                if (content[position] === '\n') {
                    line++;
                    column = 1;
                } else {
                    column++;
                }
                position++;
                continue;
            }

            // Check for comment start
            const commentMatch = this.findCommentStart(content, position);
            
            if (commentMatch) {
                const comment = this.parseComment(
                    content,
                    commentMatch.position,
                    commentMatch.pattern,
                    line,
                    column,
                    stringRegions
                );
                
                if (comment) {
                    comments.push(comment);
                    position = comment.end;
                    
                    // Update line/column tracking
                    const commentContent = content.substring(commentMatch.position, comment.end);
                    const newlines = commentContent.split('\n').length - 1;
                    if (newlines > 0) {
                        line += newlines;
                        column = commentContent.length - commentContent.lastIndexOf('\n');
                    } else {
                        column += commentContent.length;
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

        return comments;
    }

    /**
     * Filter comments based on preservation rules
     */
    public filterComments(comments: Comment[]): Comment[] {
        return comments.map(comment => ({
            ...comment,
            preserve: this.shouldPreserveComment(comment)
        }));
    }

    /**
     * Remove comments from content
     */
    public removeComments(content: string, comments: Comment[], preserveLineNumbers: boolean = true): string {
        // Sort comments by position (descending) to avoid position shifts during removal
        const sortedComments = comments
            .filter(comment => !comment.preserve)
            .sort((a, b) => b.start - a.start);

        let result = content;
        
        for (const comment of sortedComments) {
            const before = result.substring(0, comment.start);
            const after = result.substring(comment.end);
            
            if (preserveLineNumbers) {
                // Replace with empty lines to preserve line numbers
                const commentText = result.substring(comment.start, comment.end);
                const lineCount = commentText.split('\n').length - 1;
                const replacement = '\n'.repeat(lineCount);
                result = before + replacement + after;
            } else {
                // Simply remove the comment
                result = before + after;
            }
        }

        return result;
    }

    /**
     * Get applicable comment patterns for the current language
     */
    private getApplicablePatterns(): CommentPattern[] {
        return COMMENT_PATTERNS.filter(pattern => 
            pattern.languages.includes(this.language.name)
        );
    }

    /**
     * Find comment start pattern at given position
     */
    private findCommentStart(content: string, position: number): 
        { position: number; pattern: CommentPattern } | null {
        
        for (const pattern of this.applicablePatterns) {
            if (content.substr(position, pattern.startPattern.length) === pattern.startPattern) {
                return { position, pattern };
            }
        }
        return null;
    }

    /**
     * Parse a complete comment from start position
     */
    private parseComment(
        content: string,
        startPos: number,
        pattern: CommentPattern,
        startLine: number,
        startColumn: number,
        stringRegions: StringRegion[]
    ): Comment | null {
        
        if (pattern.type === 'single') {
            return this.parseSingleLineComment(content, startPos, pattern, startLine, startColumn);
        } else {
            return this.parseMultiLineComment(content, startPos, pattern, startLine, startColumn, stringRegions);
        }
    }

    /**
     * Parse single-line comment
     */
    private parseSingleLineComment(
        content: string,
        startPos: number,
        pattern: CommentPattern,
        startLine: number,
        startColumn: number
    ): Comment | null {
        
        const lineEnd = content.indexOf('\n', startPos);
        const endPos = lineEnd === -1 ? content.length : lineEnd;
        
        const commentContent = content.substring(startPos, endPos);
        
        return {
            start: startPos,
            end: endPos,
            type: pattern.type as 'single',
            content: commentContent,
            line: startLine,
            column: startColumn,
            preserve: pattern.preserveByDefault
        };
    }

    /**
     * Parse multi-line comment
     */
    private parseMultiLineComment(
        content: string,
        startPos: number,
        pattern: CommentPattern,
        startLine: number,
        startColumn: number,
        stringRegions: StringRegion[]
    ): Comment | null {
        
        if (!pattern.endPattern) {return null;}
        
        let position = startPos + pattern.startPattern.length;
        let nestingLevel = 1;
        
        while (position < content.length && nestingLevel > 0) {
            // Check if we're entering a string (shouldn't happen in well-formed code, but be defensive)
            if (isInsideString(position, stringRegions)) {
                position++;
                continue;
            }

            // Check for nested comment start (if language supports it)
            if (pattern.isNested && 
                content.substr(position, pattern.startPattern.length) === pattern.startPattern) {
                nestingLevel++;
                position += pattern.startPattern.length;
                continue;
            }

            // Check for comment end
            if (content.substr(position, pattern.endPattern.length) === pattern.endPattern) {
                nestingLevel--;
                if (nestingLevel === 0) {
                    position += pattern.endPattern.length;
                    break;
                }
                position += pattern.endPattern.length;
                continue;
            }

            position++;
        }

        if (nestingLevel > 0) {
            // Unterminated comment
            return null;
        }

        const commentContent = content.substring(startPos, position);
        
        return {
            start: startPos,
            end: position,
            type: pattern.type as 'multi' | 'docstring' | 'special',
            content: commentContent,
            line: startLine,
            column: startColumn,
            preserve: pattern.preserveByDefault
        };
    }

    /**
     * Determine if a comment should be preserved based on rules
     */
    private shouldPreserveComment(comment: Comment): boolean {
        // Check for shebang
        if (this.isShebangComment(comment)) {
            return this.preservationRules.preserveShebang;
        }

        // Check for documentation comments
        if (this.isDocumentationComment(comment)) {
            return this.preservationRules.preserveJSDoc || this.preservationRules.preserveDocstrings;
        }

        // Check for pragma/directive comments
        if (this.isPragmaComment(comment)) {
            return this.preservationRules.preservePragmas;
        }

        // Check for region comments
        if (this.isRegionComment(comment)) {
            return this.preservationRules.preserveRegions;
        }

        // Check for license comments
        if (this.isLicenseComment(comment)) {
            return this.preservationRules.preserveLicense;
        }

        // Default preservation based on pattern
        return comment.preserve;
    }

    /**
     * Check if comment is a shebang line
     */
    private isShebangComment(comment: Comment): boolean {
        return comment.line === 1 && comment.content.startsWith('#!');
    }

    /**
     * Check if comment is documentation (JSDoc, docstring, etc.)
     */
    private isDocumentationComment(comment: Comment): boolean {
        return comment.type === 'docstring' || 
               comment.type === 'special' ||
               comment.content.includes('@param') ||
               comment.content.includes('@return') ||
               comment.content.includes('@description') ||
               comment.content.match(/^\s*\/\*\*/) !== null;
    }

    /**
     * Check if comment is a pragma/directive
     */
    private isPragmaComment(comment: Comment): boolean {
        const pragmaPatterns = [
            /#pragma/,
            /#region/,
            /#endregion/,
            /#if/,
            /#ifdef/,
            /#ifndef/,
            /#else/,
            /#elif/,
            /#endif/,
            /\/\/\s*#region/,
            /\/\/\s*#endregion/
        ];
        
        return pragmaPatterns.some(pattern => pattern.test(comment.content));
    }

    /**
     * Check if comment is a region marker
     */
    private isRegionComment(comment: Comment): boolean {
        return comment.content.includes('#region') || 
               comment.content.includes('#endregion') ||
               comment.content.includes('region') ||
               comment.content.includes('endregion');
    }

    /**
     * Check if comment is a license header
     */
    private isLicenseComment(comment: Comment): boolean {
        const licenseKeywords = [
            'license', 'licence', 'copyright', 'author', 'version',
            'mit', 'apache', 'gpl', 'bsd', 'isc', 'proprietary'
        ];
        
        const content = comment.content.toLowerCase();
        return licenseKeywords.some(keyword => content.includes(keyword)) &&
               (comment.line <= 10 || comment.content.length > 100); // Heuristic: top of file or substantial comment
    }
}