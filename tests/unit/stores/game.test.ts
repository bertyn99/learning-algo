import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useGameStore } from '~/stores/game'
import type { Command, ProgramBlock } from '~/types/game'

describe('Game Store', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
    })

    describe('State Management', () => {
        it('should initialize with default state', () => {
            const store = useGameStore()
            expect(store.currentLevelId).toBe(1)
            expect(store.program).toEqual([])
            expect(store.status).toBe('IDLE')
            expect(store.litGoals).toEqual([])
        })

        it('should have correct initial robot position', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel
            if (level) {
                expect(store.robot).toEqual(level.start)
            }
        })
    })

    describe('Program Management', () => {
        it('should add a command', () => {
            const store = useGameStore()
            store.loadLevel(1)
            store.addCommand('MOVE')

            expect(store.program.length).toBe(1)
            expect(store.program[0]?.type).toBe('COMMAND')
            expect(store.program[0]?.command).toBe('MOVE')
        })

        it('should not add command if limit reached', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel

            if (level) {
                // Add max commands
                for (let i = 0; i < level.maxCommands; i++) {
                    store.addCommand('MOVE')
                }

                const initialLength = store.program.length
                store.addCommand('MOVE')

                expect(store.program.length).toBe(initialLength)
            }
        })

        it('should remove a command by id', () => {
            const store = useGameStore()
            store.loadLevel(1)
            store.addCommand('MOVE')
            store.addCommand('TURN_L')
            store.addCommand('LIGHT')

            const idToRemove = store.program[1]!.id
            expect(store.program.length).toBe(3)
            store.removeCommand(idToRemove)
            expect(store.program.length).toBe(2)
            expect(store.program[1]?.command).toBe('LIGHT')
        })

        it('should set program', () => {
            const store = useGameStore()
            const newProgram: ProgramBlock[] = [
                { id: '1', type: 'COMMAND', command: 'MOVE' },
                { id: '2', type: 'COMMAND', command: 'LIGHT' }
            ]
            store.setProgram(newProgram)

            expect(store.program).toEqual(newProgram)
        })

        it('should clear program', () => {
            const store = useGameStore()
            store.loadLevel(1)
            store.addCommand('MOVE')
            store.addCommand('LIGHT')

            expect(store.program.length).toBeGreaterThan(0)
            store.clearProgram()
            expect(store.program).toEqual([])
        })
    })

    describe('Robot Movement', () => {
        it('should move robot to new position', () => {
            const store = useGameStore()
            store.loadLevel(1)
            store.moveRobot(2, 3)

            expect(store.robot.x).toBe(2)
            expect(store.robot.y).toBe(3)
        })

        it('should turn robot to different direction', () => {
            const store = useGameStore()
            store.loadLevel(1)

            store.turnRobot('E')
            expect(store.robot.dir).toBe('E')

            store.turnRobot('S')
            expect(store.robot.dir).toBe('S')

            store.turnRobot('W')
            expect(store.robot.dir).toBe('W')

            store.turnRobot('N')
            expect(store.robot.dir).toBe('N')
        })
    })

    describe('Goal Lighting', () => {
        it('should light a goal cell', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel

            if (level && level.goals.length > 0) {
                const goal = level.goals[0]!
                store.moveRobot(goal.x, goal.y)
                store.lightCell()

                expect(store.litGoals.length).toBeGreaterThan(0)
                expect(store.litGoals[0]).toEqual(goal)
            }
        })

        it('should not light non-goal cells', () => {
            const store = useGameStore()
            store.loadLevel(1)
            store.moveRobot(0, 0)
            store.lightCell()

            // Should not add to litGoals if not a goal
            expect(store.litGoals.length).toBe(0)
        })

        it('should not duplicate lit goals', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel

            if (level && level.goals.length > 0) {
                const goal = level.goals[0]!
                store.moveRobot(goal.x, goal.y)

                store.lightCell()
                store.lightCell()
                store.lightCell()

                expect(store.litGoals.length).toBe(1)
            }
        })
    })

    describe('Level Management', () => {
        it('should load a level', () => {
            const store = useGameStore()
            store.loadLevel(1)

            expect(store.currentLevelId).toBe(1)
            expect(store.currentLevel).toBeDefined()
            expect(store.program).toEqual([])
            expect(store.status).toBe('IDLE')
        })

        it('should progress to next level', () => {
            const store = useGameStore()
            const initialLevel = store.currentLevelId

            if (store.hasNextLevel) {
                store.nextLevel()
                expect(store.currentLevelId).toBe(initialLevel + 1)
            }
        })

        it('should reset position without changing status', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel

            if (level) {
                store.moveRobot(1, 1)
                store.setStatus('RUNNING')
                store.resetPosition()

                expect(store.robot).toEqual(level.start)
                expect(store.status).toBe('RUNNING')
            }
        })

        it('should reset completely', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel

            store.moveRobot(1, 1)
            store.addCommand('MOVE')
            store.setStatus('RUNNING')
            store.litGoals = [{ x: 2, y: 0 }]

            store.reset()

            expect(store.robot).toEqual(level!.start)
            expect(store.program.length).toBe(1) // Program not cleared by reset
            expect(store.status).toBe('IDLE')
            expect(store.litGoals).toEqual([])
        })
    })

    describe('Game Status', () => {
        it('should change game status', () => {
            const store = useGameStore()

            expect(store.status).toBe('IDLE')
            store.setStatus('RUNNING')
            expect(store.status).toBe('RUNNING')
            store.setStatus('WIN')
            expect(store.status).toBe('WIN')
            store.setStatus('FAIL')
            expect(store.status).toBe('FAIL')
        })

        it('should track current command index', () => {
            const store = useGameStore()

            expect(store.currentCommandIndex).toBe(-1)
            store.setCurrentCommandIndex(0)
            expect(store.currentCommandIndex).toBe(0)
            store.setCurrentCommandIndex(2)
            expect(store.currentCommandIndex).toBe(2)
        })
    })

    describe('Getters', () => {
        it('should calculate is win condition', () => {
            const store = useGameStore()
            store.loadLevel(1)
            const level = store.currentLevel

            if (level) {
                // Light all goals
                level.goals.forEach(goal => {
                    store.litGoals.push(goal)
                })

                expect(store.isWin).toBe(true)
            }
        })

        it('should determine can execute', () => {
            const store = useGameStore()
            store.loadLevel(1)

            // Can't execute without program
            expect(store.canExecute).toBe(false)

            store.addCommand('MOVE')
            expect(store.canExecute).toBe(true)

            store.setStatus('RUNNING')
            expect(store.canExecute).toBe(false)

            store.setStatus('WIN')
            expect(store.canExecute).toBe(true)

            store.setStatus('FAIL')
            expect(store.canExecute).toBe(true)
        })

        it('should reset levelLoadedAt when loadLevel is called', () => {
            vi.useFakeTimers()
            vi.setSystemTime(new Date('2026-11-27T10:00:00Z'))
            const store = useGameStore()
            store.loadLevel(1)
            const firstLoadedAt = store.levelLoadedAt

            vi.advanceTimersByTime(5000)
            store.loadLevel(2)
            expect(store.levelLoadedAt).toBeGreaterThan(firstLoadedAt)
            vi.useRealTimers()
        })

        it('should check for next level', () => {
            const store = useGameStore()
            store.loadLevel(1)

            expect(store.hasNextLevel).toBe(store.currentLevelId < store.levels.length)
        })

        it('should get program length', () => {
            const store = useGameStore()
            store.loadLevel(1)

            expect(store.programLength).toBe(0)

            store.addCommand('MOVE')
            store.addCommand('LIGHT')

            expect(store.programLength).toBe(2)
        })
    })

    describe('Speed Management', () => {
        it('should set execution speed', () => {
            const store = useGameStore()

            expect(store.executionSpeed).toBe(450)
            store.setSpeed(300)
            expect(store.executionSpeed).toBe(300)
            store.setSpeed(1000)
            expect(store.executionSpeed).toBe(1000)
        })
    })

    describe('Runes, Procedures, and Custom Level Guards', () => {
        it('supports IF_RUNE and normalizes IF_COLOR to IF_RUNE', () => {
            const store = useGameStore()
            store.loadLevel(3)

            store.addCommand('IF_RUNE')
            store.addCommand('IF_COLOR')

            expect(store.program[0]?.type).toBe('IF_RUNE')
            expect(store.program[0]?.conditionRune).toBe('circle')
            expect(store.program[1]?.type).toBe('IF_RUNE')
            expect(store.program[1]?.conditionRune).toBe('circle')
        })

        it('keeps hasNextLevel false on last campaign level even when a custom level 99 is loaded', () => {
            const store = useGameStore()
            const baseLevel = store.levels[0]!
            store.loadCustomLevel({
                ...baseLevel,
                id: 99,
                title: 'Custom Test',
            })

            expect(store.hasNextLevel).toBe(false)

            store.loadLevel(4)
            expect(store.hasNextLevel).toBe(false)
        })

        it('manages proc1, activeBlockId, and trace frames', () => {
            const store = useGameStore()
            store.loadLevel(1)

            store.setProc1([{ id: 'p1_1', type: 'COMMAND', command: 'MOVE' }])
            expect(store.proc1.length).toBe(1)
            expect(store.programLength).toBe(1)

            store.setActiveBlockId('p1_1')
            expect(store.activeBlockId).toBe('p1_1')

            store.setTrace([], 0)
            expect(store.traceCursor).toBe(0)
        })
    })

    describe('undo / redo, insertBlock, and updateBlock', () => {
      it('tracks undo and redo across program mutations and resets on loadLevel', () => {
        const store = useGameStore()
        store.loadLevel(1)

        expect(store.canUndo).toBe(false)
        expect(store.canRedo).toBe(false)
        expect(store.undo()).toBe(false)

        store.addCommand('MOVE')
        store.addCommand('LIGHT')
        expect(store.program.length).toBe(2)
        expect(store.canUndo).toBe(true)
        expect(store.canRedo).toBe(false)

        expect(store.undo()).toBe(true)
        expect(store.program.length).toBe(1)
        expect(store.program[0]?.command).toBe('MOVE')
        expect(store.canUndo).toBe(true)
        expect(store.canRedo).toBe(true)

        expect(store.undo()).toBe(true)
        expect(store.program).toEqual([])
        expect(store.canUndo).toBe(false)
        expect(store.canRedo).toBe(true)

        expect(store.redo()).toBe(true)
        expect(store.program.length).toBe(1)
        expect(store.redo()).toBe(true)
        expect(store.program.length).toBe(2)
        expect(store.canRedo).toBe(false)
        expect(store.redo()).toBe(false)

        // Branching mutation after undo clears redo branch
        store.undo()
        store.addCommand('TURN_R')
        expect(store.canRedo).toBe(false)
        expect(store.program.map(b => b.command)).toEqual(['MOVE', 'TURN_R'])

        // loadLevel resets history
        store.loadLevel(2)
        expect(store.canUndo).toBe(false)
        expect(store.canRedo).toBe(false)
      })

      it('inserts blocks into nested LOOP containers and proc1 while respecting maxCommands', () => {
        const store = useGameStore()
        store.loadLevel(2)

        expect(store.insertBlock('LOOP', { root: 'main' })).toBe(true)
        const loopId = store.program[0]!.id
        expect(store.insertBlock('MOVE', { root: 'main', containerId: loopId })).toBe(true)
        expect(store.program[0]?.children?.length).toBe(1)
        expect(store.program[0]?.children?.[0]?.command).toBe('MOVE')

        // Insert into proc1 and nested container in proc1
        expect(store.insertBlock('LOOP', { root: 'proc1' })).toBe(true)
        const procLoopId = store.proc1[0]!.id
        expect(store.insertBlock('LIGHT', { root: 'proc1', containerId: procLoopId })).toBe(true)
        expect(store.proc1[0]?.children?.[0]?.command).toBe('LIGHT')

        // Fallback to root when containerId does not exist
        expect(store.insertBlock('TURN_L', { root: 'proc1', containerId: 'non_existent' })).toBe(true)
        expect(store.proc1.length).toBe(2)
        expect(store.proc1[1]?.command).toBe('TURN_L')

        // Rejects 'COMMAND' placeholder
        expect(store.insertBlock('COMMAND', { root: 'main' })).toBe(false)

        // Respects maxCommands
        const level = store.currentLevel!
        while (store.programLength < level.maxCommands) {
          expect(store.insertBlock('MOVE', { root: 'main' })).toBe(true)
        }
        expect(store.insertBlock('MOVE', { root: 'main' })).toBe(false)
      })

      it('updates blocks via updateBlock in program and proc1 and records history', () => {
        const store = useGameStore()
        store.loadLevel(3)

        store.insertBlock('LOOP', { root: 'main' })
        const mainLoop = store.program[0]!
        store.insertBlock('IF_RUNE', { root: 'proc1' })
        const procIf = store.proc1[0]!

        store.updateBlock(mainLoop.id, { ...mainLoop, iterations: 6 })
        expect(store.program[0]?.iterations).toBe(6)

        store.updateBlock(procIf.id, { ...procIf, conditionRune: 'hexagon' })
        expect(store.proc1[0]?.conditionRune).toBe('hexagon')

        expect(store.undo()).toBe(true)
        expect(store.proc1[0]?.conditionRune).toBe('circle')
        expect(store.undo()).toBe(true)
        expect(store.program[0]?.iterations).toBe(2)
      })
    })

    describe('Trace Playback, clearTraceState, consecutiveFails, and lastRunResult', () => {
      it('applies trace frames forward/backward and restores initial state when index < 0', () => {
        const store = useGameStore()
        store.loadLevel(1)
        const level = store.currentLevel!
        store.addCommand('MOVE')
        const moveId = store.program[0]!.id

        store.setTrace([
          {
            step: 0,
            blockId: moveId,
            command: 'MOVE',
            robot: { x: level.start.x + 1, y: level.start.y, dir: level.start.dir },
            litGoals: [],
            interactiveState: {},
            events: [],
          },
          {
            step: 1,
            blockId: 'other-block',
            command: 'LIGHT',
            robot: { x: level.start.x + 1, y: level.start.y, dir: level.start.dir },
            litGoals: [{ x: level.start.x + 1, y: level.start.y }],
            interactiveState: { door1: true },
            events: [],
          },
        ])

        store.applyTraceFrame(0)
        expect(store.traceCursor).toBe(0)
        expect(store.robot.x).toBe(level.start.x + 1)
        expect(store.activeBlockId).toBe(moveId)
        expect(store.activeAction).toBe('MOVE')
        expect(store.currentCommandIndex).toBe(0)

        store.applyTraceFrame(99)
        expect(store.traceCursor).toBe(1)
        expect(store.litGoals).toEqual([{ x: level.start.x + 1, y: level.start.y }])
        expect(store.interactiveState).toEqual({ door1: true })
        expect(store.currentCommandIndex).toBe(-1)

        store.applyTraceFrame(-1)
        expect(store.traceCursor).toBe(-1)
        expect(store.robot).toEqual(level.start)
        expect(store.litGoals).toEqual([])
        expect(store.activeBlockId).toBeNull()
        expect(store.activeAction).toBeNull()
        expect(store.currentCommandIndex).toBe(-1)
      })

      it('clears trace state and resets WIN/FAIL board when program or proc1 is edited', () => {
        const store = useGameStore()
        store.loadLevel(1)
        const level = store.currentLevel!
        store.addCommand('MOVE')
        store.setTrace([
          {
            step: 0,
            blockId: store.program[0]!.id,
            command: 'MOVE',
            robot: { x: 2, y: 2, dir: 'S' },
            litGoals: [{ x: 2, y: 2 }],
            interactiveState: {},
            events: [],
          },
        ], 0)
        store.setPaused(true)
        store.setStatus('FAIL')
        store.setLastRunResult({ status: 'FAIL', failReason: 'INCOMPLETE_GOALS', steps: 1 })
        store.robot = { x: 2, y: 2, dir: 'S' }
        store.litGoals = [{ x: 2, y: 2 }]

        store.addCommand('LIGHT')

        expect(store.traceFrames).toEqual([])
        expect(store.traceCursor).toBe(-1)
        expect(store.isPaused).toBe(false)
        expect(store.lastRunResult).toBeNull()
        expect(store.status).toBe('IDLE')
        expect(store.robot).toEqual(level.start)
        expect(store.litGoals).toEqual([])
      })

      it('tracks consecutiveFails across reset() and resets it on loadLevel() or resetConsecutiveFails()', () => {
        const store = useGameStore()
        store.loadLevel(1)

        store.incrementConsecutiveFails()
        store.incrementConsecutiveFails()
        expect(store.consecutiveFails).toBe(2)

        store.reset()
        expect(store.consecutiveFails).toBe(2)

        store.resetConsecutiveFails()
        expect(store.consecutiveFails).toBe(0)

        store.incrementConsecutiveFails()
        store.loadLevel(2)
        expect(store.consecutiveFails).toBe(0)
      })
    })
})
