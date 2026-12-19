import { defineFunction } from '@aws-amplify/backend'

/**
 * One Lambda behind API Gateway `{proxy+}`: a tiny hand-written router lives in src/.
 * TABLE_NAME is injected in amplify/backend.ts once the table exists.
 */
export const api = defineFunction({
  name: 'blanket-run-api',
  entry: './src/handler.ts',
  runtime: 22,
  timeoutSeconds: 10,
  memoryMB: 512,
  logging: { format: 'json', retention: '1 week' },
  environment: {
    DEMO_MODE: 'true',
    ALLOWED_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173',
  },
})
