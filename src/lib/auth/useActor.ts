import { useMe } from '../api/system'

export interface Actor {
  name: string
  isCoordinator: boolean
  loading: boolean
}

/** Identity and role come from the server (`/me`, derived from the verified Cognito token). */
export function useActor(): Actor {
  const { data, isPending } = useMe()
  return {
    name: data?.name ?? '',
    isCoordinator: data?.isCoordinator ?? false,
    loading: isPending,
  }
}
