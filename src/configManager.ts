/**
 * Configuration Manager Module
 * Handles user preferences and extension settings
 */

import * as vscode from 'vscode';

export interface ProcessOptions {
    preserveDocumentation: boolean;
    preserveDirectives: boolean;
    preserveShebang: boolean;
    excludePatterns: string[];
    supportedLanguages: string[];
    showPreviewBeforeRemoval: boolean;
    preserveLineNumbers: boolean;
    autoDetectLanguage: boolean;
}

export interface CommentPreservationRules {
    preserveJSDoc: boolean;
    preserveDocstrings: boolean;
    preserveShebang: boolean;
    preservePragmas: boolean;
    preserveRegions: boolean;
    preserveLicense: boolean;
}

/**
 * Configuration Manager class
 */
export class ConfigManager {
    private static instance: ConfigManager;
    private config: vscode.WorkspaceConfiguration;

    private constructor() {
        this.config = vscode.workspace.getConfiguration('bye-comments');
        
        // Listen for configuration changes
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration('bye-comments')) {
                this.config = vscode.workspace.getConfiguration('bye-comments');
            }
        });
    }

    public static getInstance(): ConfigManager {
        if (!ConfigManager.instance) {
            ConfigManager.instance = new ConfigManager();
        }
        return ConfigManager.instance;
    }

    /**
     * Get current processing options
     */
    public getProcessOptions(): ProcessOptions {
        return {
            preserveDocumentation: this.config.get<boolean>('preserveDocumentation', true),
            preserveDirectives: this.config.get<boolean>('preserveDirectives', true),
            preserveShebang: this.config.get<boolean>('preserveShebang', true),
            excludePatterns: this.config.get<string[]>('excludePatterns', [
                'node_modules', '.git', 'dist', 'out', '.vscode-test'
            ]),
            supportedLanguages: this.config.get<string[]>('supportedLanguages', []),
            showPreviewBeforeRemoval: this.config.get<boolean>('showPreviewBeforeRemoval', false),
            preserveLineNumbers: this.config.get<boolean>('preserveLineNumbers', true),
            autoDetectLanguage: this.config.get<boolean>('autoDetectLanguage', true)
        };
    }

    /**
     * Get comment preservation rules based on current settings
     */
    public getPreservationRules(): CommentPreservationRules {
        const preserveDocumentation = this.config.get<boolean>('preserveDocumentation', true);
        const preserveDirectives = this.config.get<boolean>('preserveDirectives', true);
        const preserveShebang = this.config.get<boolean>('preserveShebang', true);

        return {
            preserveJSDoc: preserveDocumentation,
            preserveDocstrings: preserveDocumentation,
            preserveShebang: preserveShebang,
            preservePragmas: preserveDirectives,
            preserveRegions: preserveDirectives,
            preserveLicense: preserveDocumentation // Assume license comments are documentation
        };
    }

    /**
     * Check if a language is supported based on user configuration
     */
    public isLanguageSupported(languageName: string): boolean {
        const supportedLanguages = this.config.get<string[]>('supportedLanguages', []);
        
        // If no specific languages configured, support all
        if (supportedLanguages.length === 0) {
            return true;
        }
        
        return supportedLanguages.includes(languageName);
    }

    /**
     * Check if a file should be excluded based on patterns
     */
    public isFileExcluded(filePath: string): boolean {
        const excludePatterns = this.config.get<string[]>('excludePatterns', []);
        
        for (const pattern of excludePatterns) {
            if (this.matchesPattern(filePath, pattern)) {
                return true;
            }
        }
        
        return false;
    }

    /**
     * Get maximum file size for processing (safety limit)
     */
    public getMaxFileSize(): number {
        return this.config.get<number>('maxFileSize', 50 * 1024 * 1024); // 50MB default
    }

    /**
     * Get maximum processing time (safety limit)
     */
    public getMaxProcessingTime(): number {
        return this.config.get<number>('maxProcessingTime', 30 * 1000); // 30 seconds default
    }

    /**
     * Check if preview should be shown
     */
    public shouldShowPreview(): boolean {
        return this.config.get<boolean>('showPreviewBeforeRemoval', false);
    }

    /**
     * Update configuration value
     */
    public async updateConfig(key: string, value: any, target?: vscode.ConfigurationTarget): Promise<void> {
        await this.config.update(key, value, target || vscode.ConfigurationTarget.Global);
    }

    /**
     * Reset configuration to defaults
     */
    public async resetToDefaults(): Promise<void> {
        const inspect = this.config.inspect('preserveDocumentation');
        if (inspect?.globalValue !== undefined) {
            await this.config.update('preserveDocumentation', undefined, vscode.ConfigurationTarget.Global);
        }
        if (inspect?.workspaceValue !== undefined) {
            await this.config.update('preserveDocumentation', undefined, vscode.ConfigurationTarget.Workspace);
        }

        // Reset other configurations similarly
        const keys = [
            'preserveDirectives',
            'preserveShebang',
            'excludePatterns',
            'supportedLanguages',
            'showPreviewBeforeRemoval',
            'preserveLineNumbers',
            'autoDetectLanguage'
        ];

        for (const key of keys) {
            const inspection = this.config.inspect(key);
            if (inspection?.globalValue !== undefined) {
                await this.config.update(key, undefined, vscode.ConfigurationTarget.Global);
            }
            if (inspection?.workspaceValue !== undefined) {
                await this.config.update(key, undefined, vscode.ConfigurationTarget.Workspace);
            }
        }
    }

    /**
     * Get configuration for display in UI
     */
    public getConfigurationSummary(): string {
        const options = this.getProcessOptions();
        const preservationRules = this.getPreservationRules();
        
        const summary = [
            `Preserve Documentation: ${options.preserveDocumentation ? 'Yes' : 'No'}`,
            `Preserve Directives: ${options.preserveDirectives ? 'Yes' : 'No'}`,
            `Preserve Shebang: ${options.preserveShebang ? 'Yes' : 'No'}`,
            `Preserve Line Numbers: ${options.preserveLineNumbers ? 'Yes' : 'No'}`,
            `Show Preview: ${options.showPreviewBeforeRemoval ? 'Yes' : 'No'}`,
            `Auto Detect Language: ${options.autoDetectLanguage ? 'Yes' : 'No'}`,
            `Supported Languages: ${options.supportedLanguages.length > 0 ? options.supportedLanguages.join(', ') : 'All'}`,
            `Exclude Patterns: ${options.excludePatterns.join(', ')}`
        ];
        
        return summary.join('\n');
    }

    /**
     * Validate current configuration
     */
    public validateConfiguration(): string[] {
        const errors: string[] = [];
        const options = this.getProcessOptions();

        // Validate exclude patterns
        for (const pattern of options.excludePatterns) {
            if (!pattern || pattern.trim().length === 0) {
                errors.push('Exclude patterns cannot be empty');
            }
        }

        // Validate supported languages
        for (const lang of options.supportedLanguages) {
            if (!lang || lang.trim().length === 0) {
                errors.push('Language names cannot be empty');
            }
        }

        // Validate file size limit
        const maxFileSize = this.getMaxFileSize();
        if (maxFileSize <= 0) {
            errors.push('Maximum file size must be positive');
        }

        // Validate processing time limit
        const maxTime = this.getMaxProcessingTime();
        if (maxTime <= 0) {
            errors.push('Maximum processing time must be positive');
        }

        return errors;
    }

    /**
     * Simple pattern matching for file exclusion
     */
    private matchesPattern(filePath: string, pattern: string): boolean {
        // Simple glob-like pattern matching
        // Convert pattern to regex
        const regexPattern = pattern
            .replace(/\./g, '\\.')
            .replace(/\*/g, '.*')
            .replace(/\?/g, '.');
        
        const regex = new RegExp(regexPattern, 'i');
        return regex.test(filePath);
    }
}

/**
 * Convenience function to get configuration manager instance
 */
export function getConfig(): ConfigManager {
    return ConfigManager.getInstance();
}