import { defineBackend } from '@aws-amplify/backend'
import { RemovalPolicy, Stack } from 'aws-cdk-lib'
import {
  AuthorizationType,
  CognitoUserPoolsAuthorizer,
  LambdaIntegration,
  RestApi,
} from 'aws-cdk-lib/aws-apigateway'
import { AttributeType, BillingMode, ProjectionType, Table } from 'aws-cdk-lib/aws-dynamodb'
import { auth } from './auth/resource'
import { api } from './functions/api/resource'

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  // On Amplify Hosting builds, AWS_APP_ID and AWS_BRANCH are set, so the hosted origin is known
  // without any manual step. ALLOWED_ORIGINS_EXTRA can add a custom domain later.
  // The app's public Amplify Hosting address (not a secret).
  'https://the-blanket-run.amplify.app',
  'https://main.the-blanket-run.amplify.app',
  ...(process.env.AWS_APP_ID && process.env.AWS_BRANCH
    ? [`https://${process.env.AWS_BRANCH}.${process.env.AWS_APP_ID}.amplifyapp.com`]
    : []),
  ...(process.env.ALLOWED_ORIGINS_EXTRA?.split(',')
    .map((o) => o.trim())
    .filter(Boolean) ?? []),
]

const backend = defineBackend({ auth, api })

// --- DynamoDB: single table, on-demand, three GSIs (see docs/data-model.md) --------------------
// The table lives in the Lambda's own stack so the function can reference it without creating
// a circular dependency between stacks.
const dataStack = Stack.of(backend.api.resources.lambda)
const table = new Table(dataStack, 'BlanketRunTable', {
  partitionKey: { name: 'PK', type: AttributeType.STRING },
  sortKey: { name: 'SK', type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: 'expiresAt', // idempotency records only; never used for correctness
  removalPolicy: RemovalPolicy.DESTROY, // hackathon data; torn down with the stack
})
for (const n of [1, 2, 3]) {
  table.addGlobalSecondaryIndex({
    indexName: `GSI${n}`,
    partitionKey: { name: `GSI${n}PK`, type: AttributeType.STRING },
    sortKey: { name: `GSI${n}SK`, type: AttributeType.STRING },
    projectionType: ProjectionType.ALL,
  })
}
table.grantReadWriteData(backend.api.resources.lambda) // least privilege: this table and its indexes only
backend.api.addEnvironment('TABLE_NAME', table.tableName)
backend.api.addEnvironment('ALLOWED_ORIGINS', ALLOWED_ORIGINS.join(','))
// Enables the guarded /admin/reset-demo and race lab. Set to 'false' for a "real" deployment.
backend.api.addEnvironment('DEMO_MODE', 'true')

// --- REST API: Cognito authorizer, one proxy route to the single Lambda ------------------------
const apiStack = backend.createStack('api-stack')
const restApi = new RestApi(apiStack, 'RestApi', {
  restApiName: 'blanket-run-api',
  deploy: true,
  deployOptions: {
    stageName: 'prod',
    throttlingRateLimit: 20,
    throttlingBurstLimit: 40,
  },
  defaultCorsPreflightOptions: {
    allowOrigins: ALLOWED_ORIGINS,
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
  },
})

const authorizer = new CognitoUserPoolsAuthorizer(apiStack, 'CognitoAuth', {
  cognitoUserPools: [backend.auth.resources.userPool],
})

restApi.root.addProxy({
  anyMethod: true,
  defaultIntegration: new LambdaIntegration(backend.api.resources.lambda),
  defaultMethodOptions: {
    authorizationType: AuthorizationType.COGNITO,
    authorizer,
  },
})

backend.addOutput({
  custom: {
    API: {
      [restApi.restApiName]: {
        endpoint: restApi.url,
        region: Stack.of(restApi).region,
        apiName: restApi.restApiName,
      },
    },
  },
})
