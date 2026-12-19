import { defineAuth } from '@aws-amplify/backend'

/**
 * Cognito user pool: email sign-in, a display name, and one group for coordinators.
 * Email is sent through the Cognito default sender (no SES, no SMS) to stay inside the free tier.
 */
export const auth = defineAuth({
  loginWith: { email: true },
  userAttributes: {
    fullname: { required: true, mutable: true },
  },
  groups: ['COORDINATORS'],
})
