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

type ProfileDetails = {
  firstName: string | null;
  lastName: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  phoneNumber: string | null;
};

function profileText(value: unknown): string | null {
  return typeof value === "string" ? value.trim() || null : null;
}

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
    const profiles = new Map<
      string,
      { updatedAt: string; id: string; details: ProfileDetails }
    >();
    for await (const page of paginateScan({ client }, {
      TableName: tableName,
      ProjectionExpression:
        "id, userId, rewardPoints, updatedAt, firstName, lastName, #address, city, #state, zip, phoneNumber",
      ExpressionAttributeNames: { "#address": "address", "#state": "state" },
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

        const details: ProfileDetails = {
          firstName: profileText(record.firstName),
          lastName: profileText(record.lastName),
          address: profileText(record.address),
          city: profileText(record.city),
          state: profileText(record.state),
          zip: profileText(record.zip),
          phoneNumber: profileText(record.phoneNumber),
        };
        if (!Object.values(details).some(Boolean)) continue;

        const updatedAt = profileText(record.updatedAt) ?? "";
        const id = profileText(record.id) ?? "";
        const previous = profiles.get(userId);
        if (
          !previous ||
          updatedAt > previous.updatedAt ||
          (updatedAt === previous.updatedAt && id > previous.id)
        ) {
          profiles.set(userId, { updatedAt, id, details });
        }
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

    return [...rows.values()].map((row) => ({
      ...row,
      ...profiles.get(row.userId)?.details,
    }));
  };
