/**
 * Bye Comments VS Code Extension
 * Main extension entry point with command registration and VS Code integration
 */

import * as vscode from 'vscode';
import * as path from 'path';
import { FileProcessor, ProcessStats } from './fileProcessor';
import { getConfig } from './configManager';

export function activate(context: vscode.ExtensionContext) {
    console.log('Bye Comments extension is now active!');

    const fileProcessor = new FileProcessor();
    const config = getConfig();

    // Command: Remove All Comments
    const removeComments = vscode.commands.registerCommand('bye-comments.removeComments', async (uri?: vscode.Uri) => {
        try {
            if (config.shouldShowPreview()) {
                await vscode.commands.executeCommand('bye-comments.previewRemoval', uri);
                return;
            }

            await executeRemoveComments(uri, fileProcessor);
        } catch (error) {
            vscode.window.showErrorMessage(`Error removing comments: ${error instanceof Error ? error.message : String(error)}`);
        }
    });

    // Command: Preview Comment Removal
    const previewRemoval = vscode.commands.registerCommand('bye-comments.previewRemoval', async (uri?: vscode.Uri) => {
        try {
            await executePreviewRemoval(uri, fileProcessor);
        } catch (error) {
            vscode.window.showErrorMessage(`Error generating preview: ${error instanceof Error ? error.message : String(error)}`);
        }
    });

    // Command: Remove Comments but Keep Documentation
    const removeCommentsKeepDocs = vscode.commands.registerCommand('bye-comments.removeCommentsKeepDocs', async (uri?: vscode.Uri) => {
        try {
            // Temporarily override preservation settings
            const originalPreserveDoc = config.getProcessOptions().preserveDocumentation;
            await config.updateConfig('preserveDocumentation', true);
            
            await executeRemoveComments(uri, fileProcessor);
            
            // Restore original setting
            await config.updateConfig('preserveDocumentation', originalPreserveDoc);
        } catch (error) {
            vscode.window.showErrorMessage(`Error removing comments: ${error instanceof Error ? error.message : String(error)}`);
        }
    });

    // Command: Quick Remove Comments from Current File
    const quickRemoveComments = vscode.commands.registerCommand('bye-comments.quickRemoveComments', async () => {
        try {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('No active editor found');
                return;
            }

            const document = editor.document;
            const content = document.getText();
            const filePath = document.fileName;

            // Process the content
            const result = await fileProcessor.processFile(filePath, content);
            
            if (result.skipped) {
                vscode.window.showWarningMessage(`Skipped: ${result.reason}`);
                return;
            }

            if (result.errors.length > 0) {
                vscode.window.showErrorMessage(`Errors: ${result.errors.join(', ')}`);
                return;
            }

            // Apply changes to the document
            const edit = new vscode.WorkspaceEdit();
            const fullRange = new vscode.Range(
                document.positionAt(0),
                document.positionAt(content.length)
            );
            edit.replace(document.uri, fullRange, result.processedContent);
            
            await vscode.workspace.applyEdit(edit);
            
            // Show success message
            vscode.window.showInformationMessage(
                `Removed ${result.commentsRemoved} comments from ${result.linesAffected} lines`
            );

        } catch (error) {
            vscode.window.showErrorMessage(`Error processing file: ${error instanceof Error ? error.message : String(error)}`);
        }
    });

    // Register all commands
    context.subscriptions.push(
        removeComments,
        previewRemoval,
        removeCommentsKeepDocs,
        quickRemoveComments
    );
}

/**
 * Execute comment removal with progress indication
 */
async function executeRemoveComments(uri: vscode.Uri | undefined, fileProcessor: FileProcessor): Promise<void> {
    const target = await determineProcessingTarget(uri);
    
    return vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: 'Removing Comments',
        cancellable: true
    }, async (progress, token) => {
        let stats: ProcessStats;
        
        if (target.type === 'file') {
            progress.report({ message: `Processing ${path.basename(target.path)}...` });
            const result = await fileProcessor.processFile(target.path);
            
            if (!result.skipped && result.errors.length === 0) {
                await vscode.workspace.fs.writeFile(vscode.Uri.file(target.path), 
                    Buffer.from(result.processedContent, 'utf8'));
            }
            
            stats = {
                totalFiles: 1,
                processedFiles: result.skipped ? 0 : 1,
                skippedFiles: result.skipped ? 1 : 0,
                totalCommentsRemoved: result.commentsRemoved,
                totalLinesAffected: result.linesAffected,
                errors: result.errors,
                warnings: result.warnings
            };
        } else {
            const processingFunction = target.type === 'folder' 
                ? () => fileProcessor.processFolder(target.path, (current, total, fileName) => {
                    if (token.isCancellationRequested) {
                        throw new Error('Operation cancelled');
                    }
                    progress.report({
                        message: `Processing ${fileName} (${current}/${total})...`,
                        increment: (1 / total) * 100
                    });
                })
                : () => fileProcessor.processWorkspace((current, total, fileName) => {
                    if (token.isCancellationRequested) {
                        throw new Error('Operation cancelled');
                    }
                    progress.report({
                        message: `Processing ${fileName} (${current}/${total})...`,
                        increment: (1 / total) * 100
                    });
                });
            
            stats = await processingFunction();
        }
        
        // Show completion message
        showCompletionMessage(stats);
    });
}

/**
 * Execute preview with diff view
 */
async function executePreviewRemoval(uri: vscode.Uri | undefined, fileProcessor: FileProcessor): Promise<void> {
    const target = await determineProcessingTarget(uri);
    
    if (target.type !== 'file') {
        vscode.window.showWarningMessage('Preview is only available for individual files');
        return;
    }

    const preview = await fileProcessor.generatePreview(target.path);
    
    // Create temporary files for diff view
    const originalUri = vscode.Uri.parse(`untitled:${path.basename(target.path)} (Original)`);
    const processedUri = vscode.Uri.parse(`untitled:${path.basename(target.path)} (Processed)`);
    
    // Open diff view
    await vscode.workspace.openTextDocument({ content: preview.original }).then(doc => 
        vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.One }));
    
    await vscode.workspace.openTextDocument({ content: preview.processed }).then(doc => 
        vscode.window.showTextDocument(doc, { preview: true, viewColumn: vscode.ViewColumn.Two }));
    
    // Show preview info
    const commentsToRemove = preview.comments.filter(c => !c.preserve).length;
    const action = await vscode.window.showInformationMessage(
        `Preview: ${commentsToRemove} comments will be removed from ${preview.language} file. Apply changes?`,
        'Apply', 'Cancel'
    );
    
    if (action === 'Apply') {
        await vscode.workspace.fs.writeFile(vscode.Uri.file(target.path), 
            Buffer.from(preview.processed, 'utf8'));
        vscode.window.showInformationMessage('Comments removed successfully');
    }
}

/**
 * Determine what to process based on context
 */
async function determineProcessingTarget(uri?: vscode.Uri): Promise<{
    type: 'file' | 'folder' | 'workspace';
    path: string;
}> {
    if (uri) {
        const stat = await vscode.workspace.fs.stat(uri);
        return {
            type: stat.type === vscode.FileType.Directory ? 'folder' : 'file',
            path: uri.fsPath
        };
    }
    
    // Check if there's an active editor
    const editor = vscode.window.activeTextEditor;
    if (editor) {
        return {
            type: 'file',
            path: editor.document.fileName
        };
    }
    
    // Ask user what to process
    const choice = await vscode.window.showQuickPick([
        { label: 'Current Workspace', description: 'Process all supported files in the workspace' },
        { label: 'Select Folder', description: 'Choose a specific folder to process' },
        { label: 'Select File', description: 'Choose a specific file to process' }
    ], { placeHolder: 'What would you like to process?' });
    
    if (!choice) {
        throw new Error('No processing target selected');
    }
    
    switch (choice.label) {
        case 'Current Workspace':
            if (!vscode.workspace.workspaceFolders) {
                throw new Error('No workspace folder open');
            }
            return { type: 'workspace', path: vscode.workspace.workspaceFolders[0].uri.fsPath };
            
        case 'Select Folder':
            const folderUris = await vscode.window.showOpenDialog({
                canSelectFiles: false,
                canSelectFolders: true,
                canSelectMany: false,
                openLabel: 'Select Folder'
            });
            if (!folderUris) {throw new Error('No folder selected');}
            return { type: 'folder', path: folderUris[0].fsPath };
            
        case 'Select File':
            const fileUris = await vscode.window.showOpenDialog({
                canSelectFiles: true,
                canSelectFolders: false,
                canSelectMany: false,
                openLabel: 'Select File'
            });
            if (!fileUris) {throw new Error('No file selected');}
            return { type: 'file', path: fileUris[0].fsPath };
            
        default:
            throw new Error('Invalid selection');
    }
}

/**
 * Show completion message with statistics
 */
function showCompletionMessage(stats: ProcessStats): void {
    const message = `Completed! Processed ${stats.processedFiles}/${stats.totalFiles} files. ` +
                   `Removed ${stats.totalCommentsRemoved} comments from ${stats.totalLinesAffected} lines.`;
    
    if (stats.errors.length > 0) {
        vscode.window.showWarningMessage(`${message} ${stats.errors.length} errors occurred.`);
    } else if (stats.warnings.length > 0) {
        vscode.window.showWarningMessage(`${message} ${stats.warnings.length} warnings.`);
    } else {
        vscode.window.showInformationMessage(message);
    }
}

export function deactivate() {
    console.log('Bye Comments extension deactivated');
}
