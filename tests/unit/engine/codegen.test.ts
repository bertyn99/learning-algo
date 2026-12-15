import type { ProgramBlock } from '#shared/schemas/level.zod'
import { describe, expect, it } from 'vitest'
import { generateCode } from '#shared/engine/codegen'

describe('codegen', () => {
  describe('empty program', () => {
    it('returns a localized comment line with blockId null across all 4 languages', () => {
      const fr = generateCode([], [], 'pseudo-fr')
      expect(fr.lines).toHaveLength(1)
      expect(fr.lines[0]?.text).toContain('//')
      expect(fr.lines[0]?.blockId).toBeNull()
      expect(fr.lineToBlockId).toEqual({ 1: null })

      const en = generateCode([], [], 'pseudo-en')
      expect(en.lines).toHaveLength(1)
      expect(en.lines[0]?.text).toContain('//')
      expect(en.lines[0]?.blockId).toBeNull()
      expect(en.lineToBlockId).toEqual({ 1: null })

      const py = generateCode([], [], 'python')
      expect(py.lines).toHaveLength(1)
      expect(py.lines[0]?.text).toMatch(/^#/)
      expect(py.lines[0]?.blockId).toBeNull()
      expect(py.lineToBlockId).toEqual({ 1: null })

      const js = generateCode([], [], 'javascript')
      expect(js.lines).toHaveLength(1)
      expect(js.lines[0]?.text).toContain('//')
      expect(js.lines[0]?.blockId).toBeNull()
      expect(js.lineToBlockId).toEqual({ 1: null })
    })
  })

  describe('flat COMMAND sequence', () => {
    const flatProgram: ProgramBlock[] = [
      { id: 'b1', type: 'COMMAND', command: 'MOVE' },
      { id: 'b2', type: 'COMMAND', command: 'TURN_L' },
      { id: 'b3', type: 'COMMAND', command: 'TURN_R' },
      { id: 'b4', type: 'COMMAND', command: 'JUMP' },
      { id: 'b5', type: 'COMMAND', command: 'LIGHT' },
    ]

    it('generates localized commands in pseudo-fr', () => {
      const result = generateCode(flatProgram, [], 'pseudo-fr')
      expect(result.code).toBe([
        'AVANCER()',
        'TOURNER_GAUCHE()',
        'TOURNER_DROITE()',
        'SAUTER()',
        'ALLUMER()',
      ].join('\n'))
      expect(result.lineToBlockId).toEqual({
        1: 'b1',
        2: 'b2',
        3: 'b3',
        4: 'b4',
        5: 'b5',
      })
    })

    it('generates readable commands in pseudo-en, python, and javascript', () => {
      expect(generateCode(flatProgram, [], 'pseudo-en').code).toBe([
        'MOVE()',
        'TURN_LEFT()',
        'TURN_RIGHT()',
        'JUMP()',
        'LIGHT()',
      ].join('\n'))

      expect(generateCode(flatProgram, [], 'python').code).toBe([
        'move()',
        'turn_left()',
        'turn_right()',
        'jump()',
        'light()',
      ].join('\n'))

      expect(generateCode(flatProgram, [], 'javascript').code).toBe([
        'move()',
        'turnLeft()',
        'turnRight()',
        'jump()',
        'light()',
      ].join('\n'))
    })
  })

  describe('nested LOOP and IF_RUNE (including legacy IF_COLOR fallback)', () => {
    const nestedProgram: ProgramBlock[] = [
      {
        id: 'loop1',
        type: 'LOOP',
        iterations: 3,
        children: [
          {
            id: 'if1',
            type: 'IF_RUNE',
            conditionRune: 'triangle',
            children: [
              { id: 'cmd_jump', type: 'COMMAND', command: 'JUMP' },
            ],
          },
          { id: 'cmd_move', type: 'COMMAND', command: 'MOVE' },
        ],
      },
      {
        id: 'if_legacy',
        type: 'IF_COLOR' as unknown as ProgramBlock['type'],
        conditionColor: 'green',
        children: [
          { id: 'cmd_light', type: 'COMMAND', command: 'LIGHT' },
        ],
      },
    ]

    it('generates nested pseudo-fr with rune glyphs and accurate lineToBlockId', () => {
      const result = generateCode(nestedProgram, [], 'pseudo-fr')
      expect(result.lines.map(l => l.text)).toEqual([
        'RÉPÉTER 3 FOIS:',
        '  SI RUNE △:',
        '    SAUTER()',
        '  AVANCER()',
        'SI RUNE ◇:',
        '  ALLUMER()',
      ])
      expect(result.lineToBlockId).toEqual({
        1: 'loop1',
        2: 'if1',
        3: 'cmd_jump',
        4: 'cmd_move',
        5: 'if_legacy',
        6: 'cmd_light',
      })
    })

    it('generates nested pseudo-en, python, and javascript', () => {
      const en = generateCode(nestedProgram, [], 'pseudo-en')
      expect(en.lines.map(l => l.text)).toEqual([
        'REPEAT 3 TIMES:',
        '  IF RUNE △:',
        '    JUMP()',
        '  MOVE()',
        'IF RUNE ◇:',
        '  LIGHT()',
      ])

      const py = generateCode(nestedProgram, [], 'python')
      expect(py.lines.map(l => l.text)).toEqual([
        'for _ in range(3):',
        '  if on_rune("triangle"):',
        '    jump()',
        '  move()',
        'if on_rune("diamond"):',
        '  light()',
      ])

      const js = generateCode(nestedProgram, [], 'javascript')
      expect(js.lines.map(l => l.text)).toEqual([
        'for (let i = 0; i < 3; i++) {',
        '  if (onRune(\'triangle\')) {',
        '    jump()',
        '  }',
        '  move()',
        '}',
        'if (onRune(\'diamond\')) {',
        '  light()',
        '}',
      ])
      expect(js.lineToBlockId).toEqual({
        1: 'loop1',
        2: 'if1',
        3: 'cmd_jump',
        4: null,
        5: 'cmd_move',
        6: null,
        7: 'if_legacy',
        8: 'cmd_light',
        9: null,
      })
    })
  })

  describe('procedure PROC 1 + P1 call', () => {
    const mainProgram: ProgramBlock[] = [
      { id: 'm_p1', type: 'COMMAND', command: 'P1' },
      { id: 'm_light', type: 'COMMAND', command: 'LIGHT' },
    ]
    const proc1Program: ProgramBlock[] = [
      { id: 'p_move', type: 'COMMAND', command: 'MOVE' },
      { id: 'p_jump', type: 'COMMAND', command: 'JUMP' },
    ]

    it('emits PROCEDURE P1 and MAIN sections with blank separator and accurate lineToBlockId', () => {
      const fr = generateCode(mainProgram, proc1Program, 'pseudo-fr')
      expect(fr.lines.map(l => l.text)).toEqual([
        'PROCÉDURE P1:',
        '  AVANCER()',
        '  SAUTER()',
        '',
        'MAIN:',
        '  APPELER P1()',
        '  ALLUMER()',
      ])
      expect(fr.lineToBlockId).toEqual({
        1: null,
        2: 'p_move',
        3: 'p_jump',
        4: null,
        5: null,
        6: 'm_p1',
        7: 'm_light',
      })

      const py = generateCode(mainProgram, proc1Program, 'python')
      expect(py.lines.map(l => l.text)).toEqual([
        'def p1():',
        '  move()',
        '  jump()',
        '',
        'def main():',
        '  p1()',
        '  light()',
      ])
      expect(py.lineToBlockId).toEqual({
        1: null,
        2: 'p_move',
        3: 'p_jump',
        4: null,
        5: null,
        6: 'm_p1',
        7: 'm_light',
      })

      const js = generateCode(mainProgram, proc1Program, 'javascript')
      expect(js.lines.map(l => l.text)).toEqual([
        'function p1() {',
        '  move()',
        '  jump()',
        '}',
        '',
        'function main() {',
        '  p1()',
        '  light()',
        '}',
      ])
      expect(js.lineToBlockId).toEqual({
        1: null,
        2: 'p_move',
        3: 'p_jump',
        4: null,
        5: null,
        6: null,
        7: 'm_p1',
        8: 'm_light',
        9: null,
      })
    })
  })
})
