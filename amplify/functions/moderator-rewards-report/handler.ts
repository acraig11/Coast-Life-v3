import {
  CognitoIdentityProviderClient,
  paginateListUsers,
} from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, paginateScan } from "@aws-sdk/lib-dynamodb";
import type { Schema } from "../../data/resource";

const MODERATOR_USER_ID = "14588428-20f1-706f-f6d7-308f21156444";
const cognito = new CognitoIdentityProviderClient({});
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

type RewardsRow = {
  userId: string;
  email: string | null;
  pointsEarned: number;
  pointsRedeemed: number;
  balance: number;
};

export const handler: Schema["moderatorRewardsReport"]["functionHandler"] =
  async ({ identity }) => {
    if (!identity || !("sub" in identity) || identity.sub !== MODERATOR_USER_ID) {
      throw new Error("Only the Coast Life moderator can view the rewards report.");
    }

    const tableName = process.env.USER_PROFILE_TABLE_NAME;
    const userPoolId = process.env.USER_POOL_ID;
    if (!tableName || !userPoolId) {
      throw new Error("The rewards report data sources are not configured.");
    }

    const rows = new Map<string, RewardsRow>();
    for await (const page of paginateScan({ client }, {
      TableName: tableName,
      ProjectionExpression: "userId, rewardPoints",
    })) {
      for (const record of page.Items ?? []) {
        const { userId, rewardPoints } = record;
        if (typeof userId !== "string" || !userId) continue;

        const points = typeof rewardPoints === "number" ? rewardPoints : 0;
        const row = rows.get(userId) ?? {
          userId,
          email: null,
          pointsEarned: 0,
          pointsRedeemed: 0,
          balance: 0,
        };
        row.pointsEarned += Math.max(points, 0);
        row.pointsRedeemed += Math.max(-points, 0);
        row.balance += points;
        rows.set(userId, row);
      }
    }

    if (rows.size > 0) {
      let unmatched = rows.size;
      for await (const page of paginateListUsers({ client: cognito }, {
        UserPoolId: userPoolId,
      })) {
        for (const user of page.Users ?? []) {
          const sub = user.Attributes?.find(({ Name }) => Name === "sub")?.Value;
          const row = sub ? rows.get(sub) : undefined;
          if (!row) continue;

          row.email =
            user.Attributes?.find(({ Name }) => Name === "email")?.Value ?? null;
          unmatched -= 1;
        }
        if (unmatched === 0) break;
      }
    }

    return [...rows.values()];
  };
