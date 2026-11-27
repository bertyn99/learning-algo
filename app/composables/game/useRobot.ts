import {
  getDirectionDelta,
  getTurnLeftDirection,
  getTurnRightDirection,
} from '#shared/engine/vm'

export function useRobot() {
  return {
    getDirectionDelta,
    getTurnLeftDirection,
    getTurnRightDirection,
  }
}
