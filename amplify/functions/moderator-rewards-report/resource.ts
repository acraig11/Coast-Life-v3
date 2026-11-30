import { defineFunction } from "@aws-amplify/backend";

export const moderatorRewardsReportFunction = defineFunction({
  name: "moderator-rewards-report",
  entry: "./handler.ts",
  resourceGroupName: "data",
  timeoutSeconds: 30,
});
