import type { Command, ProgramBlock } from "../schemas/level.zod";
import type { RuneGlyph } from "../schemas/world.zod";
import { LEGACY_COLOR_TO_RUNE } from "../schemas/level.zod";

export type CodeLanguage = "pseudo-fr" | "pseudo-en" | "python" | "javascript";

export interface GeneratedCodeLine {
  lineNumber: number;
  text: string;
  blockId: string | null;
  indent: number;
}

export interface GeneratedCodeResult {
  code: string;
  lines: GeneratedCodeLine[];
  lineToBlockId: Record<number, string | null>;
}

const INDENT_UNIT = "  ";

const RUNE_GLYPHS: Record<RuneGlyph, string> = {
  circle: "○",
  triangle: "△",
  diamond: "◇",
  hexagon: "⬡",
};

const COMMAND_LABELS: Record<CodeLanguage, Record<Command, string>> = {
  "pseudo-fr": {
    MOVE: "AVANCER()",
    TURN_L: "TOURNER_GAUCHE()",
    TURN_R: "TOURNER_DROITE()",
    JUMP: "SAUTER()",
    LIGHT: "ALLUMER()",
    P1: "APPELER P1()",
  },
  "pseudo-en": {
    MOVE: "MOVE()",
    TURN_L: "TURN_LEFT()",
    TURN_R: "TURN_RIGHT()",
    JUMP: "JUMP()",
    LIGHT: "LIGHT()",
    P1: "CALL P1()",
  },
  python: {
    MOVE: "move()",
    TURN_L: "turn_left()",
    TURN_R: "turn_right()",
    JUMP: "jump()",
    LIGHT: "light()",
    P1: "p1()",
  },
  javascript: {
    MOVE: "move()",
    TURN_L: "turnLeft()",
    TURN_R: "turnRight()",
    JUMP: "jump()",
    LIGHT: "light()",
    P1: "p1()",
  },
};

const EMPTY_PROGRAM_COMMENT: Record<CodeLanguage, string> = {
  "pseudo-fr": "// Programme vide — ajoutez des blocs pour générer le code",
  "pseudo-en": "// Empty program — add blocks to generate code",
  python: "# Empty program — add blocks to generate code",
  javascript: "// Empty program — add blocks to generate code",
};

function resolveRune(block: ProgramBlock): RuneGlyph {
  if (block.conditionRune) {
    return block.conditionRune;
  }
  if (block.conditionColor && block.conditionColor in LEGACY_COLOR_TO_RUNE) {
    return LEGACY_COLOR_TO_RUNE[block.conditionColor] ?? "circle";
  }
  return "circle";
}

function formatLoopHeader(iterations: number, language: CodeLanguage, loopDepth: number): string {
  switch (language) {
    case "pseudo-fr":
      return `RÉPÉTER ${iterations} FOIS:`;
    case "pseudo-en":
      return `REPEAT ${iterations} TIMES:`;
    case "python":
      return `for _ in range(${iterations}):`;
    case "javascript": {
      const loopVars = ["i", "j", "k"];
      const varName = loopVars[loopDepth] ?? `i${loopDepth}`;
      return `for (let ${varName} = 0; ${varName} < ${iterations}; ${varName}++) {`;
    }
  }
}

function formatIfRuneHeader(rune: RuneGlyph, language: CodeLanguage): string {
  const glyph = RUNE_GLYPHS[rune];
  switch (language) {
    case "pseudo-fr":
      return `SI RUNE ${glyph}:`;
    case "pseudo-en":
      return `IF RUNE ${glyph}:`;
    case "python":
      return `if on_rune("${rune}"):`;
    case "javascript":
      return `if (onRune('${rune}')) {`;
  }
}

function formatSectionHeader(section: "proc1" | "main", language: CodeLanguage): string {
  if (section === "proc1") {
    switch (language) {
      case "pseudo-fr":
        return "PROCÉDURE P1:";
      case "pseudo-en":
        return "PROCEDURE P1:";
      case "python":
        return "def p1():";
      case "javascript":
        return "function p1() {";
    }
  }
  switch (language) {
    case "pseudo-fr":
    case "pseudo-en":
      return "MAIN:";
    case "python":
      return "def main():";
    case "javascript":
      return "function main() {";
  }
}

interface EmitContext {
  lines: GeneratedCodeLine[];
  language: CodeLanguage;
}

function pushLine(ctx: EmitContext, rawText: string, blockId: string | null, indent: number): void {
  const lineNumber = ctx.lines.length + 1;
  const text = rawText.length > 0 ? `${INDENT_UNIT.repeat(indent)}${rawText}` : "";
  ctx.lines.push({
    lineNumber,
    text,
    blockId,
    indent,
  });
}

function emitBlocks(
  ctx: EmitContext,
  blocks: readonly ProgramBlock[],
  indent: number,
  loopDepth: number,
): void {
  for (const block of blocks) {
    const blockType = block.type as string;
    if (blockType === "COMMAND") {
      const command = block.command ?? "MOVE";
      pushLine(ctx, COMMAND_LABELS[ctx.language][command], block.id, indent);
      continue;
    }

    if (blockType === "LOOP") {
      const iterations = block.iterations ?? 2;
      pushLine(ctx, formatLoopHeader(iterations, ctx.language, loopDepth), block.id, indent);
      const children = block.children ?? [];
      if (children.length > 0) {
        emitBlocks(ctx, children, indent + 1, loopDepth + 1);
      } else if (ctx.language === "python") {
        pushLine(ctx, "pass", null, indent + 1);
      }
      if (ctx.language === "javascript") {
        pushLine(ctx, "}", null, indent);
      }
      continue;
    }

    if (blockType === "IF_RUNE" || blockType === "IF_COLOR") {
      const rune = resolveRune(block);
      pushLine(ctx, formatIfRuneHeader(rune, ctx.language), block.id, indent);
      const children = block.children ?? [];
      if (children.length > 0) {
        emitBlocks(ctx, children, indent + 1, loopDepth);
      } else if (ctx.language === "python") {
        pushLine(ctx, "pass", null, indent + 1);
      }
      if (ctx.language === "javascript") {
        pushLine(ctx, "}", null, indent);
      }
    }
  }
}

/**
 * Generates readable code (French/English pseudocode, Python, or JavaScript)
 * from the player's visual block program, preserving a 1-based line-to-blockId map
 * for debugger synchronization.
 */
export function generateCode(
  main: readonly ProgramBlock[],
  proc1: readonly ProgramBlock[] = [],
  language: CodeLanguage = "pseudo-fr",
): GeneratedCodeResult {
  const ctx: EmitContext = {
    lines: [],
    language,
  };

  if (main.length === 0 && proc1.length === 0) {
    pushLine(ctx, EMPTY_PROGRAM_COMMENT[language], null, 0);
  } else if (proc1.length > 0) {
    pushLine(ctx, formatSectionHeader("proc1", language), null, 0);
    emitBlocks(ctx, proc1, 1, 0);
    if (language === "javascript") {
      pushLine(ctx, "}", null, 0);
    }

    pushLine(ctx, "", null, 0);

    pushLine(ctx, formatSectionHeader("main", language), null, 0);
    if (main.length > 0) {
      emitBlocks(ctx, main, 1, 0);
    } else if (language === "python") {
      pushLine(ctx, "pass", null, 1);
    }
    if (language === "javascript") {
      pushLine(ctx, "}", null, 0);
    }
  } else {
    emitBlocks(ctx, main, 0, 0);
  }

  const lineToBlockId: Record<number, string | null> = {};
  for (const line of ctx.lines) {
    lineToBlockId[line.lineNumber] = line.blockId;
  }

  return {
    code: ctx.lines.map((l) => l.text).join("\n"),
    lines: ctx.lines,
    lineToBlockId,
  };
}
