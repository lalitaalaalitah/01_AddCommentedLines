# Change Log

All notable changes to the **LaTeX Vertical Comment Formatter** extension will be documented in this file.

## [2.3.0] - 2026-12-12

### Changed
- Republished extension package with updated `README.md` and `HOW_TO_USE.md` documentation, version badges, and formatting examples (originally committed after the `v2.2.0` tag).

## [2.2.0] - 2026-12-11

### Fixed
- Preserved the lesser (outer) indentation for vertical `%` comment blocks between adjacent target markers at different nesting levels (e.g. `\pend%` at column 0 followed by `    \shlokaH{%` at 4 spaces), instead of re-indenting the `%` lines to match the deeper inner target.
- Added unit test covering `\pend%` -> `    \shlokaH{%` -> `\pstart%` indentation preservation and idempotency.

## [2.1.0] - 2026-12-11

### Fixed
- Expanded selection/range formatting (`provideDocumentRangeFormattingEdits` and `formatSelection`) to full line boundaries via `expandRangeToFullLines` so mid-line selections never strip leading indentation on the first line before formatting.
- Added unit test verifying content indentation preservation inside nested environments, `\shlokaH{...}`, and `\edtext`/`\Bfootnote` blocks.

## [2.0.0] - 2026-11-30

### Changed
- Removed inline `\granthaH` from `STRUCTURAL_CMD_PATTERN` so prose citations inside `\pstart` / `\pend` are no longer split by vertical `%` blocks.
- Added `\part`, `\chapter`, `\adhikaraNam`, `\uddharaNashlokaH`, and `\sUtram`/`\sUtramm` to structural commands.
- Added brace-depth tracking so multi-line structural commands (e.g. `\shlokaH{ ... }`, `\uddharaNashlokaH{ ... }`) are wrapped *outside* `{ ... }` rather than injecting `%` lines inside the argument.
- Suppressed vertical `%` padding inside footnote and critical apparatus scopes (`\Afootnote`, `\Bfootnote`, `\Cfootnote`, `\Dfootnote`, `\footnote`, `\edtext`).
- Excluded non-structural layout/math environments (`itemize`, `enumerate`, `tabular`, `cases`, `center`, `quote`, etc.) from `ENV_BOUNDARY_PATTERN`.

## [1.2.0] - 2026-08-09

### Added
- Smart Batch Directory Filtering: Recursively processes content/body TeX files while automatically skipping non-content macro definitions (`02_macros_*.tex`) and root project driver files (`03_AllTexFiles.tex`).
- Cross-Referencing Documentation & Architecture: Synchronized companion project architecture linking VS Code Extension and Python CLI script.

## [1.1.0] - 2026-08-09


### Added
- Secondary Post-Formatter execution: Option to kick a custom VS Code command (e.g. `latex-workshop.indent`, `editor.action.reindentlines`) or external CLI tool (e.g. `latexindent -w {file}`) automatically after vertical comment formatting.
- Configurable settings: `latexVerticalCommentFormatter.enablePostFormat` and `latexVerticalCommentFormatter.postFormatCommand`.
- CLI `-p` / `--post-command` flag and interactive menu option in base Python script `latex_vertical_comment_formatter.py`.

### Fixed
- Fixed unwanted blank line gaps between adjacent target comment blocks in both Python script and VS Code Extension.

## [1.0.0] - 2026-08-09


### Added
- Initial release of LaTeX Vertical Comment Formatter for VS Code & Antigravity IDE.
- Core formatting engine in TypeScript enforcing exact 3-commented-line (%) vertical block spacing around structural tags (`%<*1>%`), TeX block markers (`\pstart%`, `\pend%`), environments (`\begin{...}`), and sections (`\shlokaH`, `\section`).
- Document Formatting Provider (`vscode.languages.registerDocumentFormattingEditProvider`).
- Document Range Formatting Provider (`vscode.languages.registerDocumentRangeFormattingEditProvider`).
- Commands for Manual Formatting (`formatDocument`, `formatSelection`, `formatWorkspace`).
- Configurable settings: `commentCount`, `formatOnSave`, `targetPatterns`.
- Devanagari and Roman tag numeral support.
- Fully idempotent formatting engine.
- Complete documentation (`README.md`, `HOW_TO_USE.md`, `HowToPublish_VSCE.md`, `HowToPublish_OVSX.md`).
