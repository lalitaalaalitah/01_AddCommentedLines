import * as assert from "assert";
import { formatLatexComments, isTargetLine, isPureCommentLine, isContentTexDocument } from "../../formatter";



suite("LaTeX Vertical Comment Formatter Test Suite", () => {

  test("isPureCommentLine detects alone percent sign with whitespace", () => {
    assert.strictEqual(isPureCommentLine("%"), true);
    assert.strictEqual(isPureCommentLine("   %  "), true);
    assert.strictEqual(isPureCommentLine("% comment"), false);
    assert.strictEqual(isPureCommentLine("text %"), false);
  });

  test("isTargetLine recognizes tag markers, pstart/pend, environments, and sections", () => {
    assert.strictEqual(isTargetLine("%<*1>%"), true);
    assert.strictEqual(isTargetLine("  %</१>%"), true);
    assert.strictEqual(isTargetLine("\\pstart%"), true);
    assert.strictEqual(isTargetLine("    \\pend%"), true);
    assert.strictEqual(isTargetLine("\\begin{vyAkhyA}"), true);
    assert.strictEqual(isTargetLine("    \\end{Pathabhedah}"), true);
    assert.strictEqual(isTargetLine("\\section{Title}"), true);
    assert.strictEqual(isTargetLine("    \\shlokaH{text}"), true);
    assert.strictEqual(isTargetLine("    \\uddharaNashlokaH{text}"), true);

    assert.strictEqual(isTargetLine("    \\granthaH{यजुर्वेदे}"), false);
    assert.strictEqual(isTargetLine("    \\begin{itemize}"), false);
    assert.strictEqual(isTargetLine("Normal LaTeX text line"), false);
    assert.strictEqual(isTargetLine("% just a regular comment"), false);
  });

  test("formatLatexComments inserts 3 comments around \\pstart% and \\pend%", () => {
    const input = `\\pstart%\nSome text here\n\\pend%`;
    const expected = `%\n%\n%\n\\pstart%\n%\n%\n%\nSome text here\n%\n%\n%\n\\pend%\n%\n%\n%`;
    const result = formatLatexComments(input, { commentCount: 3 });
    assert.strictEqual(result, expected);
  });

  test("formatLatexComments preserves leading indentation", () => {
    const input = `    \\begin{vyAkhyA}\n        Text inside\n    \\end{vyAkhyA}`;
    const expected = `    %\n    %\n    %\n    \\begin{vyAkhyA}\n    %\n    %\n    %\n        Text inside\n    %\n    %\n    %\n    \\end{vyAkhyA}\n    %\n    %\n    %`;
    const result = formatLatexComments(input, { commentCount: 3 });
    assert.strictEqual(result, expected);
  });

  test("formatLatexComments is strictly idempotent", () => {
    const input = `%<*1>%\n\\pstart%\nText\n\\pend%\n%</1>%`;
    const firstPass = formatLatexComments(input, { commentCount: 3 });
    const secondPass = formatLatexComments(firstPass, { commentCount: 3 });
    const thirdPass = formatLatexComments(secondPass, { commentCount: 3 });
    assert.strictEqual(secondPass, firstPass);
    assert.strictEqual(thirdPass, firstPass);
  });

  test("formatLatexComments respects custom comment count", () => {
    const input = `\\section{Chapter 1}\nIntro`;
    const expected = `%\n%\n\\section{Chapter 1}\n%\n%\nIntro`;
    const result = formatLatexComments(input, { commentCount: 2 });
    assert.strictEqual(result, expected);
  });

  test("formatLatexComments handles Devanagari tag markers", () => {
    const input = `%<*१>%\nVerse\n%</१>%`;
    const result = formatLatexComments(input, { commentCount: 3 });
    assert.strictEqual(result.includes("%<*१>%"), true);
    assert.strictEqual(result.includes("%</१>%"), true);
  });

  test("formatLatexComments removes unwanted blank lines and wraps multi-line \\shlokaH outside braces", () => {
    const input = `\\begin{Jnanankusham}\n\n    %<*२>%\n\n    \\pstart%\n\n        \\shlokaH{\n            Text\n        }\n\n    \\pend%\n    %</२>%\n\n\\end{Jnanankusham}`;
    const expected = `%\n%\n%\n\\begin{Jnanankusham}\n%\n%\n%\n    %<*२>%\n    %\n    %\n    %\n    \\pstart%\n    %\n    %\n    %\n        \\shlokaH{\n            Text\n        }\n    %\n    %\n    %\n    \\pend%\n    %\n    %\n    %\n    %</२>%\n%\n%\n%\n\\end{Jnanankusham}\n%\n%\n%`;
    const result = formatLatexComments(input, { commentCount: 3 });
    assert.strictEqual(result, expected);
    assert.strictEqual(formatLatexComments(result, { commentCount: 3 }), expected);
  });

  test("formatLatexComments ignores inline \\granthaH and commands inside footnotes/apparatus", () => {
    const input = [
      `\\pstart%`,
      `    \\granthaH{यजुर्वेदे} उक्तम् ।`,
      `    \\edtext{पाठः}{%`,
      `        \\Bfootnote{%`,
      `            \\uddharaNashlokaH{`,
      `                श्लोकः`,
      `            }`,
      `        }%`,
      `    }`,
      `\\pend%`,
    ].join("\n");
    const result = formatLatexComments(input, { commentCount: 3 });
    const expected = [
      `%`, `%`, `%`,
      `\\pstart%`,
      `%`, `%`, `%`,
      `    \\granthaH{यजुर्वेदे} उक्तम् ।`,
      `    \\edtext{पाठः}{%`,
      `        \\Bfootnote{%`,
      `            \\uddharaNashlokaH{`,
      `                श्लोकः`,
      `            }`,
      `        }%`,
      `    }`,
      `%`, `%`, `%`,
      `\\pend%`,
      `%`, `%`, `%`,
    ].join("\n");
    assert.strictEqual(result, expected);
    assert.strictEqual(formatLatexComments(result, { commentCount: 3 }), expected);
  });

  test("isContentTexDocument correctly filters out macro and driver files while allowing content files", () => {
    assert.strictEqual(isContentTexDocument("02_macros_GYAnANkusham.tex", "\\newcommand{\\foo}{bar}"), false);
    assert.strictEqual(isContentTexDocument("03_AllTexFiles.tex", "\\documentclass{book}\\input{shloka}"), false);
    assert.strictEqual(isContentTexDocument("shlokaH_1.tex", "\\pstart%\nText\n\\pend%"), true);
  });

  test("formatLatexComments preserves content indentation inside nested environments and shlokaH", () => {
    const input = [
      `\\begin{advaitasiddhiH}%`,
      `    \\shlokaH{%`,
      `        पादः १\\`,
      `        पादः २ \\edtext{पदम्}{%`,
      `            \\Bfootnote{%`,
      `                \\pratIkam{पदम्} = अर्थः ।%`,
      `            }%`,
      `        } ॥४॥%`,
      `    }%`,
      `\\end{advaitasiddhiH}%`,
    ].join("\n");
    const result = formatLatexComments(input, { commentCount: 3 });
    assert.strictEqual(result.includes(`    \\shlokaH{%`), true);
    assert.strictEqual(result.includes(`        पादः १\\`), true);
    assert.strictEqual(result.includes(`            \\Bfootnote{%`), true);
    assert.strictEqual(result.includes(`                \\pratIkam{पदम्} = अर्थः ।%`), true);
    assert.strictEqual(formatLatexComments(result, { commentCount: 3 }), result);
  });

  test("formatLatexComments uses lesser indentation between adjacent targets at different depths", () => {
    const input = [
      `\\pend%`,
      `%`,
      `%`,
      `%`,
      `    \\shlokaH{%`,
      `        सिद्धीनामिष्टनैष्कर्म्यब्रह्मगानामियं चिरात् ।\\\\`,
      `        अद्वैतसिद्धिरधुना चतुर्थी समजायत ॥%`,
      `    }%`,
      `%`,
      `%`,
      `%`,
      `\\pstart%`,
    ].join("\n");
    const expected = [
      `%`,
      `%`,
      `%`,
      `\\pend%`,
      `%`,
      `%`,
      `%`,
      `    \\shlokaH{%`,
      `        सिद्धीनामिष्टनैष्कर्म्यब्रह्मगानामियं चिरात् ।\\\\`,
      `        अद्वैतसिद्धिरधुना चतुर्थी समजायत ॥%`,
      `    }%`,
      `%`,
      `%`,
      `%`,
      `\\pstart%`,
      `%`,
      `%`,
      `%`,
    ].join("\n");
    const result = formatLatexComments(input, { commentCount: 3 });
    assert.strictEqual(result, expected);
    assert.strictEqual(formatLatexComments(result, { commentCount: 3 }), expected);
  });
});
