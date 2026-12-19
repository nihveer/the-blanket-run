export interface Config {
  tableName: string
  allowedOrigins: string[]
  demoMode: boolean
}

let cached: Config | undefined

/** Validated once per cold start. Fails loudly if the stack was wired incorrectly. */
export function getConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (cached && env === process.env) return cached
  const tableName = env.TABLE_NAME
  if (!tableName) throw new Error('Missing environment variable TABLE_NAME')
  const allowedOrigins = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  const config: Config = { tableName, allowedOrigins, demoMode: env.DEMO_MODE === 'true' }
  if (env === process.env) cached = config
  return config
}
