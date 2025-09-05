/**
 * Basic test suite for Bye Comments extension
 */

import * as assert from 'assert';
import { detectLanguage, LANGUAGE_DEFINITIONS } from '../languageDetector';
import { parseStringLiterals, getStringPatterns } from '../stringParser';
import { CommentDetector, COMMENT_PATTERNS } from '../commentDetector';
import { getConfig } from '../configManager';

suite('Bye Comments Extension Tests', () => {
    
    suite('Language Detection', () => {
        test('Should detect JavaScript files', () => {
            const language = detectLanguage('test.js');
            assert.strictEqual(language?.name, 'javascript');
        });
        
        test('Should detect TypeScript files', () => {
            const language = detectLanguage('test.ts');
            assert.strictEqual(language?.name, 'typescript');
        });
        
        test('Should detect Python files', () => {
            const language = detectLanguage('test.py');
            assert.strictEqual(language?.name, 'python');
        });
        
        test('Should detect Java files', () => {
            const language = detectLanguage('test.java');
            assert.strictEqual(language?.name, 'java');
        });
        
        test('Should detect C++ files', () => {
            const language = detectLanguage('test.cpp');
            assert.strictEqual(language?.name, 'cpp');
        });
        
        test('Should return null for unknown file types', () => {
            const language = detectLanguage('test.xyz');
            assert.strictEqual(language, null);
        });
        
        test('Should detect Dockerfile', () => {
            const language = detectLanguage('Dockerfile');
            assert.strictEqual(language?.name, 'dockerfile');
        });
        
        test('Should have all required language definitions', () => {
            assert.ok(LANGUAGE_DEFINITIONS.length >= 20);
            
            const requiredLanguages = ['javascript', 'typescript', 'python', 'java', 'c', 'cpp'];
            for (const lang of requiredLanguages) {
                const found = LANGUAGE_DEFINITIONS.some(l => l.name === lang);
                assert.ok(found, `Missing language: ${lang}`);
            }
        });
    });
    
    suite('String Parsing', () => {
        test('Should parse JavaScript string literals', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const content = 'const msg = "hello // not a comment"; // this is';
            const regions = parseStringLiterals(content, jsLang);
            
            assert.strictEqual(regions.length, 1);
            assert.strictEqual(regions[0].delimiter, '"');
            assert.strictEqual(content.substring(regions[0].start, regions[0].end), '"hello // not a comment"');
        });
        
        test('Should parse template literals', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const content = 'const msg = `hello /* not a comment */ world`;';
            const regions = parseStringLiterals(content, jsLang);
            
            assert.strictEqual(regions.length, 1);
            assert.strictEqual(regions[0].isTemplate, true);
        });
        
        test('Should parse Python triple-quoted strings', () => {
            const pyLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'python')!;
            const content = '"""This is a docstring with # not a comment"""';
            const regions = parseStringLiterals(content, pyLang);
            
            assert.strictEqual(regions.length, 1);
            assert.strictEqual(regions[0].delimiter, '"""');
        });
        
        test('Should get correct string patterns for language', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const patterns = getStringPatterns(jsLang);
            
            assert.ok(patterns.length >= 3); // At least ", ', `
            assert.ok(patterns.some(p => p.startPattern === '"'));
            assert.ok(patterns.some(p => p.startPattern === "'"));
            assert.ok(patterns.some(p => p.startPattern === '`' && p.isTemplate));
        });
    });
    
    suite('Comment Detection', () => {
        test('Should detect single-line comments', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const content = '// This is a comment\nconsole.log("hello");';
            const preservationRules = getConfig().getPreservationRules();
            const detector = new CommentDetector(jsLang, preservationRules);
            
            const comments = detector.findComments(content, []);
            
            assert.strictEqual(comments.length, 1);
            assert.strictEqual(comments[0].type, 'single');
            assert.ok(comments[0].content.includes('This is a comment'));
        });
        
        test('Should detect multi-line comments', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const content = '/* This is a\n   multi-line comment */';
            const preservationRules = getConfig().getPreservationRules();
            const detector = new CommentDetector(jsLang, preservationRules);
            
            const comments = detector.findComments(content, []);
            
            assert.strictEqual(comments.length, 1);
            assert.strictEqual(comments[0].type, 'multi');
        });
        
        test('Should not detect comments inside strings', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const content = 'const msg = "// not a comment";';
            const preservationRules = getConfig().getPreservationRules();
            const detector = new CommentDetector(jsLang, preservationRules);
            
            const stringRegions = parseStringLiterals(content, jsLang);
            const comments = detector.findComments(content, stringRegions);
            
            assert.strictEqual(comments.length, 0);
        });
        
        test('Should preserve JSDoc comments when configured', () => {
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const content = '/** JSDoc comment */\n/* Regular comment */';
            const preservationRules = { 
                ...getConfig().getPreservationRules(),
                preserveJSDoc: true
            };
            const detector = new CommentDetector(jsLang, preservationRules);
            
            const comments = detector.findComments(content, []);
            const filtered = detector.filterComments(comments);
            
            assert.strictEqual(filtered.length, 2);
            assert.ok(filtered.some(c => c.preserve && c.content.includes('JSDoc')));
            assert.ok(filtered.some(c => !c.preserve && c.content.includes('Regular')));
        });
        
        test('Should have comprehensive comment patterns', () => {
            assert.ok(COMMENT_PATTERNS.length >= 10);
            
            // Check for major comment types
            assert.ok(COMMENT_PATTERNS.some(p => p.startPattern === '//' && p.type === 'single'));
            assert.ok(COMMENT_PATTERNS.some(p => p.startPattern === '/*' && p.type === 'multi'));
            assert.ok(COMMENT_PATTERNS.some(p => p.startPattern === '#' && p.type === 'single'));
            assert.ok(COMMENT_PATTERNS.some(p => p.startPattern === '/**' && p.type === 'special'));
        });
    });
    
    suite('Configuration Management', () => {
        test('Should get default process options', () => {
            const config = getConfig();
            const options = config.getProcessOptions();
            
            assert.strictEqual(typeof options.preserveDocumentation, 'boolean');
            assert.strictEqual(typeof options.preserveShebang, 'boolean');
            assert.ok(Array.isArray(options.excludePatterns));
            assert.ok(options.excludePatterns.includes('node_modules'));
        });
        
        test('Should get preservation rules', () => {
            const config = getConfig();
            const rules = config.getPreservationRules();
            
            assert.strictEqual(typeof rules.preserveJSDoc, 'boolean');
            assert.strictEqual(typeof rules.preserveShebang, 'boolean');
            assert.strictEqual(typeof rules.preserveDocstrings, 'boolean');
        });
        
        test('Should validate supported languages correctly', () => {
            const config = getConfig();
            
            // Should support common languages by default
            assert.ok(config.isLanguageSupported('javascript'));
            assert.ok(config.isLanguageSupported('python'));
            assert.ok(config.isLanguageSupported('java'));
        });
    });
    
    suite('Integration Tests', () => {
        test('Should process JavaScript content end-to-end', () => {
            const content = `// Comment 1
console.log("Hello // not comment");
/* Multi-line
   comment */
function test() {
    return "result";
}`;
            
            const jsLang = LANGUAGE_DEFINITIONS.find(l => l.name === 'javascript')!;
            const stringRegions = parseStringLiterals(content, jsLang);
            const preservationRules = getConfig().getPreservationRules();
            const detector = new CommentDetector(jsLang, preservationRules);
            
            const comments = detector.findComments(content, stringRegions);
            const filtered = detector.filterComments(comments);
            const processed = detector.removeComments(content, filtered, true);
            
            // Should have comments removed but preserve strings
            assert.ok(processed.includes('console.log("Hello // not comment");'));
            assert.ok(!processed.includes('Comment 1'));
            assert.ok(!processed.includes('Multi-line'));
        });
    });
});
