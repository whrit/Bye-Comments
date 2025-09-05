---
task: h-comment-detection-engine
branch: feature/implement-bye-comments-extension
status: pending
created: 2025-01-27
modules: [commentDetector, configManager]
---

# Comment Detection Engine

## Problem/Goal
Implement the core comment detection and removal engine that can identify and safely remove all types of comments across 20+ programming languages while respecting string literal boundaries and preservation rules.

## Success Criteria
- [ ] commentDetector.ts with comprehensive pattern matching for all comment types
- [ ] Support for single-line comments (// # -- ; % ')
- [ ] Support for multi-line comments (/* */ """ <!-- {- (* <#)
- [ ] Special comment handling (JSDoc, docstrings, pragmas, shebang)
- [ ] Integration with stringParser to avoid removing comments inside strings
- [ ] Comment filtering based on user preferences (preserve docs, directives)
- [ ] Nested comment support for languages that allow it
- [ ] Proper line number preservation and formatting maintenance
- [ ] configManager.ts for user preference handling
- [ ] >99.9% accuracy without breaking code functionality

## Context Files
- @IMPLEMENTATION_BLUEPRINT.md:50-58   # Special comment types
- @IMPLEMENTATION_BLUEPRINT.md:61-97   # Comment detection strategy
- @IMPLEMENTATION_BLUEPRINT.md:133-143 # Processing pipeline
- @IMPLEMENTATION_BLUEPRINT.md:183-228 # Configuration options

## User Notes
- This is the core intelligence of the extension
- Accuracy is paramount - never break working code
- Performance matters for large files
- Respect user preferences for preservation rules
- Handle edge cases like escaped comment markers

## Work Log
- [2025-01-27] Created comment detection engine subtask