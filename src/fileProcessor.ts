/**
 * File Processor Module
 * Handles file processing, batch operations, and integration of core modules
 */

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { detectLanguage, LanguageInfo } from './languageDetector';
import { parseStringLiterals, StringRegion } from './stringParser';
import { CommentDetector, Comment } from './commentDetector';
import { getConfig, ProcessOptions } from './configManager';

export interface ProcessResult {
    file: string;
    originalContent: string;
    processedContent: string;
    commentsRemoved: number;
    linesAffected: number;
    warnings: string[];
    errors: string[];
    skipped: boolean;
    reason?: string;
    language?: string;
}

export interface ProcessStats {
    totalFiles: number;
    processedFiles: number;
    skippedFiles: number;
    totalCommentsRemoved: number;
    totalLinesAffected: number;
    errors: string[];
    warnings: string[];
}

/**
 * File Processor class
 */
export class FileProcessor {
    private config = getConfig();
    private maxFileSize: number;
    private maxProcessingTime: number;

    constructor() {
        this.maxFileSize = this.config.getMaxFileSize();
        this.maxProcessingTime = this.config.getMaxProcessingTime();
    }

    /**
     * Process a single file
     */
    public async processFile(filePath: string, content?: string): Promise<ProcessResult> {
        const result: ProcessResult = {
            file: filePath,
            originalContent: '',
            processedContent: '',
            commentsRemoved: 0,
            linesAffected: 0,
            warnings: [],
            errors: [],
            skipped: false
        };

        try {
            // Read file content if not provided
            if (content === undefined) {
                if (!(await this.fileExists(filePath))) {
                    result.skipped = true;
                    result.reason = 'File does not exist';
                    result.errors.push('File does not exist');
                    return result;
                }

                content = await this.readFile(filePath);
            }

            result.originalContent = content;

            // Check file size
            if (content.length > this.maxFileSize) {
                result.skipped = true;
                result.reason = `File too large (${content.length} bytes > ${this.maxFileSize} bytes)`;
                result.warnings.push(result.reason);
                return result;
            }

            // Check if file should be excluded
            if (this.config.isFileExcluded(filePath)) {
                result.skipped = true;
                result.reason = 'File matches exclusion pattern';
                return result;
            }

            // Detect language
            const language = detectLanguage(filePath, content);
            if (!language) {
                result.skipped = true;
                result.reason = 'Unable to detect language';
                result.warnings.push('Unable to detect language for file');
                return result;
            }

            result.language = language.name;

            // Check if language is supported by user configuration
            if (!this.config.isLanguageSupported(language.name)) {
                result.skipped = true;
                result.reason = 'Language not enabled in configuration';
                return result;
            }

            // Process with timeout
            const processedResult = await this.processWithTimeout(content, language);
            
            result.processedContent = processedResult.content;
            result.commentsRemoved = processedResult.commentsRemoved;
            result.linesAffected = processedResult.linesAffected;
            result.warnings.push(...processedResult.warnings);

        } catch (error) {
            result.skipped = true;
            result.reason = `Processing error: ${error instanceof Error ? error.message : String(error)}`;
            result.errors.push(result.reason);
        }

        return result;
    }

    /**
     * Process multiple files with progress indication
     */
    public async processFiles(
        filePaths: string[], 
        progressCallback?: (current: number, total: number, fileName: string) => void
    ): Promise<ProcessStats> {
        
        const stats: ProcessStats = {
            totalFiles: filePaths.length,
            processedFiles: 0,
            skippedFiles: 0,
            totalCommentsRemoved: 0,
            totalLinesAffected: 0,
            errors: [],
            warnings: []
        };

        for (let i = 0; i < filePaths.length; i++) {
            const filePath = filePaths[i];
            
            // Report progress
            if (progressCallback) {
                progressCallback(i + 1, filePaths.length, path.basename(filePath));
            }

            try {
                const result = await this.processFile(filePath);
                
                if (result.skipped) {
                    stats.skippedFiles++;
                    stats.warnings.push(`${filePath}: ${result.reason}`);
                } else {
                    stats.processedFiles++;
                    stats.totalCommentsRemoved += result.commentsRemoved;
                    stats.totalLinesAffected += result.linesAffected;
                    
                    // Write processed content back to file
                    await this.writeFile(filePath, result.processedContent);
                }
                
                stats.errors.push(...result.errors);
                stats.warnings.push(...result.warnings);
                
            } catch (error) {
                stats.skippedFiles++;
                stats.errors.push(`${filePath}: ${error instanceof Error ? error.message : String(error)}`);
            }
        }

        return stats;
    }

    /**
     * Process folder recursively
     */
    public async processFolder(
        folderPath: string,
        progressCallback?: (current: number, total: number, fileName: string) => void
    ): Promise<ProcessStats> {
        
        const files = await this.findProcessableFiles(folderPath);
        return this.processFiles(files, progressCallback);
    }

    /**
     * Process current VS Code workspace
     */
    public async processWorkspace(
        progressCallback?: (current: number, total: number, fileName: string) => void
    ): Promise<ProcessStats> {
        
        if (!vscode.workspace.workspaceFolders) {
            throw new Error('No workspace folder open');
        }

        const allFiles: string[] = [];
        
        for (const folder of vscode.workspace.workspaceFolders) {
            const folderFiles = await this.findProcessableFiles(folder.uri.fsPath);
            allFiles.push(...folderFiles);
        }

        return this.processFiles(allFiles, progressCallback);
    }

    /**
     * Generate preview for file processing
     */
    public async generatePreview(filePath: string, content?: string): Promise<{
        original: string;
        processed: string;
        comments: Comment[];
        language: string;
    }> {
        if (content === undefined) {
            content = await this.readFile(filePath);
        }

        const language = detectLanguage(filePath, content);
        if (!language) {
            throw new Error('Unable to detect language');
        }

        const stringRegions = parseStringLiterals(content, language);
        const preservationRules = this.config.getPreservationRules();
        const detector = new CommentDetector(language, preservationRules);
        
        const comments = detector.findComments(content, stringRegions);
        const filteredComments = detector.filterComments(comments);
        
        const options = this.config.getProcessOptions();
        const processed = detector.removeComments(content, filteredComments, options.preserveLineNumbers);

        return {
            original: content,
            processed: processed,
            comments: filteredComments,
            language: language.name
        };
    }

    /**
     * Process content with timeout protection
     */
    private async processWithTimeout(content: string, language: LanguageInfo): Promise<{
        content: string;
        commentsRemoved: number;
        linesAffected: number;
        warnings: string[];
    }> {
        
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error(`Processing timeout exceeded (${this.maxProcessingTime}ms)`));
            }, this.maxProcessingTime);

            try {
                const result = this.processContent(content, language);
                clearTimeout(timeout);
                resolve(result);
            } catch (error) {
                clearTimeout(timeout);
                reject(error);
            }
        });
    }

    /**
     * Core content processing logic
     */
    private processContent(content: string, language: LanguageInfo): {
        content: string;
        commentsRemoved: number;
        linesAffected: number;
        warnings: string[];
    } {
        const warnings: string[] = [];

        // Parse string literals first to protect them
        const stringRegions = parseStringLiterals(content, language);
        
        // Get preservation rules and create detector
        const preservationRules = this.config.getPreservationRules();
        const detector = new CommentDetector(language, preservationRules);
        
        // Find and filter comments
        const comments = detector.findComments(content, stringRegions);
        const filteredComments = detector.filterComments(comments);
        
        // Count comments to be removed
        const commentsToRemove = filteredComments.filter(c => !c.preserve);
        const commentsRemoved = commentsToRemove.length;
        
        // Calculate lines affected
        const linesAffected = this.calculateLinesAffected(commentsToRemove);
        
        // Remove comments
        const options = this.config.getProcessOptions();
        const processedContent = detector.removeComments(content, filteredComments, options.preserveLineNumbers);
        
        // Add warnings for preserved comments
        const preservedCount = filteredComments.filter(c => c.preserve).length;
        if (preservedCount > 0) {
            warnings.push(`${preservedCount} comments preserved based on configuration`);
        }

        return {
            content: processedContent,
            commentsRemoved,
            linesAffected,
            warnings
        };
    }

    /**
     * Find all processable files in a directory
     */
    private async findProcessableFiles(dirPath: string): Promise<string[]> {
        const files: string[] = [];
        
        const walk = async (currentPath: string) => {
            const entries = await fs.promises.readdir(currentPath, { withFileTypes: true });
            
            for (const entry of entries) {
                const fullPath = path.join(currentPath, entry.name);
                
                if (entry.isDirectory()) {
                    // Skip excluded directories
                    if (!this.config.isFileExcluded(fullPath)) {
                        await walk(fullPath);
                    }
                } else if (entry.isFile()) {
                    // Check if file should be processed
                    if (!this.config.isFileExcluded(fullPath) && this.isProcessableFile(fullPath)) {
                        files.push(fullPath);
                    }
                }
            }
        };

        await walk(dirPath);
        return files;
    }

    /**
     * Check if file can be processed
     */
    private isProcessableFile(filePath: string): boolean {
        const language = detectLanguage(filePath);
        return language !== null && this.config.isLanguageSupported(language.name);
    }

    /**
     * Calculate number of lines affected by comment removal
     */
    private calculateLinesAffected(comments: Comment[]): number {
        const affectedLines = new Set<number>();
        
        for (const comment of comments) {
            const lines = comment.content.split('\n').length;
            for (let i = 0; i < lines; i++) {
                affectedLines.add(comment.line + i);
            }
        }
        
        return affectedLines.size;
    }

    /**
     * File system utilities
     */
    private async fileExists(filePath: string): Promise<boolean> {
        try {
            await fs.promises.access(filePath);
            return true;
        } catch {
            return false;
        }
    }

    private async readFile(filePath: string): Promise<string> {
        return fs.promises.readFile(filePath, 'utf8');
    }

    private async writeFile(filePath: string, content: string): Promise<void> {
        await fs.promises.writeFile(filePath, content, 'utf8');
    }
}