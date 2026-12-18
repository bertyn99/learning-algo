import type {
  ConditionExpr,
  NumberExpr,
  PrimitiveCommand,
  ProgramBlock,
  SayExpr,
  WordExpr,
} from "../schemas/level.zod";
import type { RuneGlyph } from "../schemas/world.zod";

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

const COMMAND_LABELS: Record<CodeLanguage, Record<PrimitiveCommand, string>> = {
  "pseudo-fr": {
    MOVE: "AVANCER()",
    TURN_L: "TOURNER_GAUCHE()",
    TURN_R: "TOURNER_DROITE()",
    JUMP: "SAUTER()",
    LIGHT: "ALLUMER()",
  },
  "pseudo-en": {
    MOVE: "MOVE()",
    TURN_L: "TURN_LEFT()",
    TURN_R: "TURN_RIGHT()",
    JUMP: "JUMP()",
    LIGHT: "LIGHT()",
  },
  python: {
    MOVE: "move()",
    TURN_L: "turn_left()",
    TURN_R: "turn_right()",
    JUMP: "jump()",
    LIGHT: "light()",
  },
  javascript: {
    MOVE: "move()",
    TURN_L: "turnLeft()",
    TURN_R: "turnRight()",
    JUMP: "jump()",
    LIGHT: "light()",
  },
};

const EMPTY_PROGRAM_COMMENT: Record<CodeLanguage, string> = {
  "pseudo-fr": "// Programme vide — ajoutez des blocs pour générer le code",
  "pseudo-en": "// Empty program — add blocks to generate code",
  python: "# Empty program — add blocks to generate code",
  javascript: "// Empty program — add blocks to generate code",
};

function formatNumberExpr(expr: NumberExpr): string {
  switch (expr.kind) {
    case "literal":
      return String(expr.value);
    case "var":
      return expr.slot;
    case "param":
      return "n";
  }
}

function formatStringLiteral(value: string, language: CodeLanguage): string {
  if (language === "javascript") {
    const escaped = value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    return `'${escaped}'`;
  }
  return JSON.stringify(value);
}

function formatWordExpr(expr: WordExpr, language: CodeLanguage): string {
  switch (expr.kind) {
    case "literal":
      return formatStringLiteral(expr.value, language);
    case "var":
      return expr.slot;
  }
}

function formatSayExpr(expr: SayExpr, language: CodeLanguage): string {
  switch (expr.kind) {
    case "literal_num":
      return String(expr.value);
    case "literal_word":
      return formatStringLiteral(expr.value, language);
    case "var":
      return expr.slot;
    case "param":
      return "n";
  }
}

function formatCondition(cond: ConditionExpr, language: CodeLanguage): string {
  switch (cond.kind) {
    case "on_rune": {
      const glyph = RUNE_GLYPHS[cond.rune];
      if (language === "pseudo-fr") return `RUNE ${glyph}`;
      if (language === "pseudo-en") return `ON_RUNE ${glyph}`;
      if (language === "python") return `on_rune("${cond.rune}")`;
      return `onRune('${cond.rune}')`;
    }
    case "on_exit":
      if (language === "pseudo-fr") return "SUR_SORTIE()";
      if (language === "pseudo-en") return "ON_EXIT()";
      if (language === "python") return "on_exit()";
      return "onExit()";
    case "on_lamp":
      if (language === "pseudo-fr") return `LAMPE(${cond.state})`;
      if (language === "pseudo-en") return `ON_LAMP(${cond.state})`;
      if (language === "python") return `on_lamp("${cond.state}")`;
      return `onLamp('${cond.state}')`;
    case "front_clear":
      if (language === "pseudo-fr") return "VOIE_LIBRE()";
      if (language === "pseudo-en") return "FRONT_CLEAR()";
      if (language === "python") return "front_clear()";
      return "frontClear()";
    case "compare_num": {
      const op =
        cond.op === "="
          ? language === "python"
            ? "=="
            : language === "javascript"
              ? "==="
              : "="
          : cond.op === "!=" && language === "javascript"
            ? "!=="
            : cond.op;
      return `${formatNumberExpr(cond.left)} ${op} ${formatNumberExpr(cond.right)}`;
    }
    case "compare_word": {
      const op =
        cond.op === "="
          ? language === "python"
            ? "=="
            : language === "javascript"
              ? "==="
              : "="
          : language === "javascript"
            ? "!=="
            : "!=";
      return `${formatWordExpr(cond.left, language)} ${op} ${formatWordExpr(cond.right, language)}`;
    }
    case "not": {
      const inner = formatCondition(cond.expr, language);
      if (language === "pseudo-fr") return `NON (${inner})`;
      if (language === "pseudo-en") return `NOT (${inner})`;
      if (language === "python") return `not (${inner})`;
      return `!(${inner})`;
    }
    case "and": {
      const lRaw = formatCondition(cond.left, language);
      const rRaw = formatCondition(cond.right, language);
      const l = cond.left.kind === "or" ? `(${lRaw})` : lRaw;
      const r = cond.right.kind === "or" ? `(${rRaw})` : rRaw;
      if (language === "pseudo-fr") return `${l} ET ${r}`;
      if (language === "pseudo-en") return `${l} AND ${r}`;
      if (language === "python") return `${l} and ${r}`;
      return `${l} && ${r}`;
    }
    case "or": {
      const lRaw = formatCondition(cond.left, language);
      const rRaw = formatCondition(cond.right, language);
      const l = cond.left.kind === "and" ? `(${lRaw})` : lRaw;
      const r = cond.right.kind === "and" ? `(${rRaw})` : rRaw;
      if (language === "pseudo-fr") return `${l} OU ${r}`;
      if (language === "pseudo-en") return `${l} OR ${r}`;
      if (language === "python") return `${l} or ${r}`;
      return `${l} || ${r}`;
    }
  }
}

function formatLoopHeader(count: NumberExpr, language: CodeLanguage, loopDepth: number): string {
  const val = formatNumberExpr(count);
  switch (language) {
    case "pseudo-fr":
      return `RÉPÉTER ${val} FOIS:`;
    case "pseudo-en":
      return `REPEAT ${val} TIMES:`;
    case "python":
      return `for _ in range(${val}):`;
    case "javascript": {
      const loopVars = ["i", "j", "k"];
      const varName = loopVars[loopDepth] ?? `i${loopDepth}`;
      return `for (let ${varName} = 0; ${varName} < ${val}; ${varName}++) {`;
    }
  }
}

function formatWhileHeader(cond: ConditionExpr, language: CodeLanguage): string {
  const expr = formatCondition(cond, language);
  switch (language) {
    case "pseudo-fr":
      return `TANT QUE ${expr}:`;
    case "pseudo-en":
      return `WHILE ${expr}:`;
    case "python":
      return `while ${expr}:`;
    case "javascript":
      return `while (${expr}) {`;
  }
}

function formatIfHeader(cond: ConditionExpr, language: CodeLanguage): string {
  const expr = formatCondition(cond, language);
  switch (language) {
    case "pseudo-fr":
      return `SI ${expr}:`;
    case "pseudo-en":
      return `IF ${expr}:`;
    case "python":
      return `if ${expr}:`;
    case "javascript":
      return `if (${expr}) {`;
  }
}

function formatElseHeader(language: CodeLanguage): string {
  switch (language) {
    case "pseudo-fr":
      return "SINON:";
    case "pseudo-en":
      return "ELSE:";
    case "python":
      return "else:";
    case "javascript":
      return "} else {";
  }
}

function formatSectionHeader(
  section: "proc1" | "main",
  hasArg: boolean,
  language: CodeLanguage,
): string {
  if (section === "proc1") {
    const param = hasArg ? "n" : "";
    switch (language) {
      case "pseudo-fr":
        return `PROCÉDURE P1(${param}):`;
      case "pseudo-en":
        return `PROCEDURE P1(${param}):`;
      case "python":
        return `def p1(${param}):`;
      case "javascript":
        return `function p1(${param}) {`;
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

function conditionUsesParam(cond: ConditionExpr): boolean {
  switch (cond.kind) {
    case "compare_num":
      return cond.left.kind === "param" || cond.right.kind === "param";
    case "not":
      return conditionUsesParam(cond.expr);
    case "and":
    case "or":
      return conditionUsesParam(cond.left) || conditionUsesParam(cond.right);
    default:
      return false;
  }
}

function usesProcParam(blocks: readonly ProgramBlock[]): boolean {
  for (const b of blocks) {
    if (b.type === "PROC_CALL" && b.arg !== undefined) return true;
    if (b.type === "LOOP" && b.count.kind === "param") return true;
    if (b.type === "VAR_SET" && b.value.kind === "param") return true;
    if (b.type === "VAR_CHANGE" && b.delta.kind === "param") return true;
    if (b.type === "OUTPUT_SAY" && b.value.kind === "param") return true;
    if ((b.type === "IF_ELSE" || b.type === "WHILE") && conditionUsesParam(b.condition)) {
      return true;
    }
    if ("children" in b && usesProcParam(b.children)) return true;
    if (b.type === "IF_ELSE" && b.elseChildren && usesProcParam(b.elseChildren)) return true;
  }
  return false;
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
    switch (block.type) {
      case "COMMAND":
        pushLine(ctx, COMMAND_LABELS[ctx.language][block.command], block.id, indent);
        break;

      case "PROC_CALL": {
        const argStr = block.arg ? formatNumberExpr(block.arg) : "";
        const label =
          ctx.language === "pseudo-fr"
            ? `APPELER P1(${argStr})`
            : ctx.language === "pseudo-en"
              ? `CALL P1(${argStr})`
              : `p1(${argStr})`;
        pushLine(ctx, label, block.id, indent);
        break;
      }

      case "LOOP": {
        pushLine(ctx, formatLoopHeader(block.count, ctx.language, loopDepth), block.id, indent);
        if (block.children.length > 0) {
          emitBlocks(ctx, block.children, indent + 1, loopDepth + 1);
        } else if (ctx.language === "python") {
          pushLine(ctx, "pass", null, indent + 1);
        }
        if (ctx.language === "javascript") {
          pushLine(ctx, "}", null, indent);
        }
        break;
      }

      case "WHILE": {
        pushLine(ctx, formatWhileHeader(block.condition, ctx.language), block.id, indent);
        if (block.children.length > 0) {
          emitBlocks(ctx, block.children, indent + 1, loopDepth);
        } else if (ctx.language === "python") {
          pushLine(ctx, "pass", null, indent + 1);
        }
        if (ctx.language === "javascript") {
          pushLine(ctx, "}", null, indent);
        }
        break;
      }

      case "IF_ELSE": {
        pushLine(ctx, formatIfHeader(block.condition, ctx.language), block.id, indent);
        if (block.children.length > 0) {
          emitBlocks(ctx, block.children, indent + 1, loopDepth);
        } else if (ctx.language === "python") {
          pushLine(ctx, "pass", null, indent + 1);
        }
        if (block.elseChildren !== undefined) {
          pushLine(ctx, formatElseHeader(ctx.language), block.id, indent);
          if (block.elseChildren.length > 0) {
            emitBlocks(ctx, block.elseChildren, indent + 1, loopDepth);
          } else if (ctx.language === "python") {
            pushLine(ctx, "pass", null, indent + 1);
          }
        }
        if (ctx.language === "javascript") {
          pushLine(ctx, "}", null, indent);
        }
        break;
      }

      case "VAR_SET": {
        const val = formatNumberExpr(block.value);
        pushLine(ctx, `${block.target} = ${val}`, block.id, indent);
        break;
      }

      case "VAR_CHANGE": {
        const op = block.op === "sub" ? "-=" : "+=";
        const delta = formatNumberExpr(block.delta);
        pushLine(ctx, `${block.target} ${op} ${delta}`, block.id, indent);
        break;
      }

      case "VAR_DIV2": {
        const line =
          ctx.language === "javascript"
            ? `${block.target} = Math.floor(${block.target} / 2)`
            : `${block.target} = ${block.target} // 2`;
        pushLine(ctx, line, block.id, indent);
        break;
      }

      case "VAR_READ": {
        const line =
          ctx.language === "pseudo-fr"
            ? `${block.target} = LIRE_TUILE()`
            : ctx.language === "pseudo-en"
              ? `${block.target} = READ_TILE()`
              : ctx.language === "python"
                ? `${block.target} = read_tile()`
                : `${block.target} = readTile()`;
        pushLine(ctx, line, block.id, indent);
        break;
      }

      case "INPUT_ASK": {
        const line =
          ctx.language === "pseudo-fr"
            ? `${block.target} = DEMANDER()`
            : ctx.language === "pseudo-en"
              ? `${block.target} = ASK()`
              : `${block.target} = ask()`;
        pushLine(ctx, line, block.id, indent);
        break;
      }

      case "INPUT_LISTEN": {
        const line =
          ctx.language === "pseudo-fr"
            ? `${block.target} = ÉCOUTER()`
            : ctx.language === "pseudo-en"
              ? `${block.target} = LISTEN()`
              : `${block.target} = listen()`;
        pushLine(ctx, line, block.id, indent);
        break;
      }

      case "OUTPUT_SAY": {
        const arg = formatSayExpr(block.value, ctx.language);
        const line =
          ctx.language === "pseudo-fr"
            ? `DIRE(${arg})`
            : ctx.language === "pseudo-en"
              ? `SAY(${arg})`
              : `say(${arg})`;
        pushLine(ctx, line, block.id, indent);
        break;
      }
    }
  }
}

/**
 * Generates readable code (French/English pseudocode, Python, or JavaScript)
 * from the player's visual block program, preserving a 1-based line-to-blockId map.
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
    const hasArg = usesProcParam(main) || usesProcParam(proc1);
    pushLine(ctx, formatSectionHeader("proc1", hasArg, language), null, 0);
    emitBlocks(ctx, proc1, 1, 0);
    if (language === "javascript") {
      pushLine(ctx, "}", null, 0);
    }

    pushLine(ctx, "", null, 0);

    pushLine(ctx, formatSectionHeader("main", hasArg, language), null, 0);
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
