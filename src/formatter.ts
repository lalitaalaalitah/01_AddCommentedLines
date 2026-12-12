/**
 * LaTeX Vertical Comment Formatter for Sanskrit Critical Editions
 * ===============================================================
 *
 * Author: lalitaalaalitah
 * Website: https://www.lalitaalaalitah.com
 * GitHub: https://github.com/lalitaalaalitah
 * Version: 2.3.0
 *
 * Description:
 *   Core formatting module for LaTeX critical edition files. Inserts, normalizes,
 *   and enforces exactly N commented lines (%) before and after structural markers:
 *     - Tag markers: %<*1>%, %</1>%, %<*१>%, %</१>%, etc.
 *     - TeX block markers: \pstart%, \pend%
 *     - Environment boundaries: \begin{...}, \end{...}
 *     - Section & Shloka commands: \section{...}, \shlokaH{...}
 *
 *   Preserves indentation and guarantees idempotency.
 */

export interface FormatterTargetPatterns {
  tagMarkers?: boolean;
  pstartPend?: boolean;
  environments?: boolean;
  structuralCommands?: boolean;
}

export interface FormatterOptions {
  commentCount?: number;
  targetPatterns?: FormatterTargetPatterns;
}

// Regex patterns for structural targets
const TAG_MARKER_PATTERN = /^\s*%(?:<[*\/][\d\u0966-\u096f]+>%|<[*\/][^>]+>\%)/i;
const PSTART_PEND_PATTERN = /^\s*\\(pstart|pend)%?\s*$/i;
const ENV_BOUNDARY_PATTERN = /^\s*\\(begin|end)\{([A-Za-z0-9_]+)\}/i;
const STRUCTURAL_CMD_PATTERN = /^\s*\\(part|chapter|section|subsection|subsubsection|adhikaraNam|shlokaH|uddharaNashlokaH|sUtramm?)\b/i;

// Non-structural layout/math environments that should not be wrapped in vertical % blocks
const IGNORED_ENVS = new Set([
  "itemize", "enumerate", "description", "tabular", "tabularx", "longtable",
  "array", "cases", "align", "aligned", "equation", "gather",
  "quote", "quotation", "center", "flushleft", "flushright", "minipage",
  "figure", "table",
]);

// Commands whose brace arguments (footnotes/apparatus) must never receive vertical % padding inside
const SUPPRESSED_SCOPE_CMD_PATTERN = /\\(?:Afootnote|Bfootnote|Cfootnote|Dfootnote|footnote|edtext)\b/;

// Patterns for filtering out non-content macro and master project driver files
const MACRO_FILENAME_PATTERN = /(?:^|[\/_\-])macros?(?:[\/_\-]|\.tex$)|02_macros_|macros\.tex$/i;
const PROJECT_FILENAME_PATTERN = /03_AllTexFiles\.tex$|master\.tex$|main\.tex$|_project_launch/i;

/**
 * Checks if a .tex file is a valid content/body TeX file.
 * Excludes macro definitions and root project driver files without body content.
 */
export function isContentTexDocument(fileName: string, content: string, patterns?: FormatterTargetPatterns): boolean {
  const name = fileName.split(/[/\\]/).pop()?.toLowerCase() || "";

  if (MACRO_FILENAME_PATTERN.test(name) || PROJECT_FILENAME_PATTERN.test(name)) {
    return false;
  }

  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    if (isTargetLine(line, patterns)) {
      return true;
    }
  }

  if (content.includes("\\documentclass") || content.includes("\\usepackage") || content.includes("\\newcommand")) {
    return false;
  }

  return content.trim().length > 0;
}

/**
 * Checks if a line is empty/whitespace-only OR contains ONLY '%' with optional leading whitespace.
 */
export function isBlankOrPureCommentLine(line: string): boolean {
  const stripped = line.trim();
  return stripped === "" || stripped === "%";
}


/**
 * Checks if a line contains ONLY '%' with optional leading whitespace.
 */
export function isPureCommentLine(line: string): boolean {
  return line.trim() === "%";
}

/**
 * Checks if a line contains a target marker requiring surrounding commented lines.
 */
export function isTargetLine(line: string, patterns?: FormatterTargetPatterns): boolean {
  const stripped = line.trim();
  if (!stripped) {
    return false;
  }

  const checkTags = patterns?.tagMarkers ?? true;
  const checkPstart = patterns?.pstartPend ?? true;
  const checkEnvs = patterns?.environments ?? true;
  const checkCmds = patterns?.structuralCommands ?? true;

  const envMatch = checkEnvs ? ENV_BOUNDARY_PATTERN.exec(line) : null;
  const isTargetEnv = envMatch !== null && !IGNORED_ENVS.has(envMatch[2].toLowerCase());

  return (
    (checkTags && TAG_MARKER_PATTERN.test(line)) ||
    (checkPstart && PSTART_PEND_PATTERN.test(line)) ||
    isTargetEnv ||
    (checkCmds && STRUCTURAL_CMD_PATTERN.test(line))
  );
}

/**
 * Counts net unescaped `{` / `}` brace balance on a line, ignoring `%` comments.
 */
function countUnescapedBraceDelta(line: string): number {
  let delta = 0;
  for (let idx = 0; idx < line.length; idx++) {
    const ch = line[idx];
    if (ch === "\\") {
      idx++;
      continue;
    }
    if (ch === "%") {
      break;
    }
    if (ch === "{") {
      delta++;
    } else if (ch === "}") {
      delta--;
    }
  }
  return delta;
}

/**
 * Formats content to ensure exactly `commentCount` commented lines (%)
 * exist before and after every target marker/command, stripping any unwanted
 * blank lines around comment blocks.
 *
 * Skips target matching inside footnote/apparatus scopes (\Afootnote, \Bfootnote,
 * \edtext, etc.) and wraps multi-line structural commands (e.g. \shlokaH{...})
 * outside their braces rather than injecting % lines inside the argument.
 *
 * Idempotent: repeating formatting yields the exact same clean output.
 */
export function formatLatexComments(content: string, options?: FormatterOptions): string {
  if (!content) {
    return "";
  }

  const commentCount = options?.commentCount ?? 3;
  const patterns = options?.targetPatterns;

  const isCRLF = content.includes("\r\n");
  const lineEnding = isCRLF ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  const numLines = lines.length;

  if (numLines === 0) {
    return "";
  }

  const resultLines: string[] = [];
  let i = 0;
  let braceDepth = 0;
  let suppressUntilDepth: number | null = null;
  let pendingCmdClose: { depth: number; indent: string } | null = null;
  let lastTrailingIndent: string | null = null;

  while (i < numLines) {
    const line = lines[i];
    const depthBefore = braceDepth;
    const delta = countUnescapedBraceDelta(line);
    const depthAfter = Math.max(0, depthBefore + delta);
    const isSuppressed = suppressUntilDepth !== null;

    if (!isSuppressed && pendingCmdClose === null && isTargetLine(line, patterns)) {
      const indentLength = line.length - line.trimStart().length;
      const indent = line.substring(0, indentLength);
      const beforeIndent =
        lastTrailingIndent !== null && lastTrailingIndent.length < indent.length
          ? lastTrailingIndent
          : indent;
      const beforeCommentLine = `${beforeIndent}%`;
      const commentLine = `${indent}%`;

      // Remove existing pure comment lines and blank lines directly before this target in resultLines
      while (resultLines.length > 0 && isBlankOrPureCommentLine(resultLines[resultLines.length - 1])) {
        resultLines.pop();
      }

      // Insert exactly commentCount comment lines before target
      for (let c = 0; c < commentCount; c++) {
        resultLines.push(beforeCommentLine);
      }

      // Insert the target line itself
      resultLines.push(line);
      i++;

      // If this is a multi-line brace-delimited structural command (e.g. \shlokaH{ ... }),
      // wait until its closing } before emitting the trailing comment block.
      const isMultiLineCmd =
        (patterns?.structuralCommands ?? true) &&
        STRUCTURAL_CMD_PATTERN.test(line) &&
        delta > 0;

      if (isMultiLineCmd) {
        pendingCmdClose = { depth: depthBefore, indent };
        lastTrailingIndent = null;
      } else {
        while (i < numLines && isBlankOrPureCommentLine(lines[i])) {
          i++;
        }
        for (let c = 0; c < commentCount; c++) {
          resultLines.push(commentLine);
        }
        lastTrailingIndent = indent;
      }
    } else {
      resultLines.push(line);
      i++;

      if (pendingCmdClose !== null && depthAfter <= pendingCmdClose.depth) {
        const closeIndent = pendingCmdClose.indent;
        const closeCommentLine = `${closeIndent}%`;
        pendingCmdClose = null;

        while (i < numLines && isBlankOrPureCommentLine(lines[i])) {
          i++;
        }
        for (let c = 0; c < commentCount; c++) {
          resultLines.push(closeCommentLine);
        }
        lastTrailingIndent = closeIndent;
      } else {
        lastTrailingIndent = null;
      }
    }

    if (suppressUntilDepth === null && SUPPRESSED_SCOPE_CMD_PATTERN.test(line) && delta > 0) {
      suppressUntilDepth = depthBefore;
    } else if (suppressUntilDepth !== null && depthAfter <= suppressUntilDepth) {
      suppressUntilDepth = null;
    }
    braceDepth = depthAfter;
  }

  const hasTrailingNewline = content.endsWith("\n") || content.endsWith("\r\n");
  let output = resultLines.join(lineEnding);
  if (hasTrailingNewline && !output.endsWith(lineEnding)) {
    output += lineEnding;
  }

  return output;
}

