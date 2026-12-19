# Architecture

```mermaid
flowchart LR
  B[Browser · React + Vite] -->|static site| H[Amplify Hosting]
  B -->|sign in, ID token| C[Cognito user pool<br/>COORDINATORS group]
  B -->|HTTPS + JWT| G[API Gateway REST<br/>Cognito authorizer · throttle 20/40]
  G --> L[Lambda api<br/>router · services]
  L -->|TransactWriteItems · conditional writes| D[(DynamoDB single table<br/>+ GSI1 GSI2 GSI3)]
  L -.->|JSON logs, 1-week retention| W[CloudWatch Logs]
```

Everything is defined in code with Amplify Gen 2 (CDK) in `ap-south-1`. The browser never talks to DynamoDB; identity and role come only from the verified token claims inside the Lambda.
