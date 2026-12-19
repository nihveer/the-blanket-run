export interface Actor {
  name: string
  isCoordinator: boolean
}

/**
 * Placeholder identity for Phase 1 (shell only, no sign-in yet).
 * Phase 2 replaces this with the real Cognito-backed `/me` call.
 */
export function useActor(): Actor {
  return { name: 'Guest', isCoordinator: true }
}
