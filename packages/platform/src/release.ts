export const RELEASED_HOME = '/roster/serving'

export function isReleasedBoard(board: string) {
  return board === 'serving'
}

export function canSeeUnreleased(viewer: { isAdmin: boolean }, isDev = import.meta.env.DEV) {
  return isDev || viewer.isAdmin
}

export function canSeeBoard(
  board: string,
  viewer: { isEditor: boolean; isAdmin: boolean },
  isDev = import.meta.env.DEV,
) {
  return isReleasedBoard(board) || (board === 'volunteer' && viewer.isEditor) || canSeeUnreleased(viewer, isDev)
}
