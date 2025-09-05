---
task: h-language-detection-parsing
branch: feature/implement-bye-comments-extension
status: pending
created: 2025-01-27
modules: [languageDetector, stringParser]
---

# Language Detection and String Parsing

## Problem/Goal
Implement robust language detection from file extensions and content analysis, plus comprehensive string literal parsing to protect content within strings from comment removal. This is foundational to safe comment processing.

## Success Criteria
- [ ] languageDetector.ts with file extension mapping for 20+ languages
- [ ] Content-based language detection for ambiguous cases
- [ ] stringParser.ts with pattern detection for all string types (quoted, template, raw, heredoc)
- [ ] String literal boundary detection with proper escape sequence handling
- [ ] Language-specific string patterns (JS template literals, Python f-strings, etc.)
- [ ] Nested string detection and context tracking
- [ ] Performance optimization for large files
- [ ] Unit tests with edge cases (escaped quotes, multiline strings, interpolation)

## Context Files
- @IMPLEMENTATION_BLUEPRINT.md:25-49   # Language support matrix
- @IMPLEMENTATION_BLUEPRINT.md:99-130  # String literal patterns
- @IMPLEMENTATION_BLUEPRINT.md:144-151 # Advanced parsing considerations

## User Notes
- String literal protection is critical for safety - never remove "comments" inside strings
- Handle complex cases like regex literals, template strings, heredoc
- Consider performance for large files with many strings
- Language detection should be fast and cached

## Work Log
- [2025-01-27] Created language detection and parsing subtask