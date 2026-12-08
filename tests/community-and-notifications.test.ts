import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import { MAX_FREE_CHATS, canCreateOrAccessChat, normalizeChatPair } from "../src/lib/community";
import {
  dispatchMotivationalNotification,
  renderMotivationalNotification,
} from "../src/lib/notifications";

const prisma = new PrismaClient();
const createdUserIds: string[] = [];

async function makeUser(suffix: string, isEnrolled = true) {
  const u = await prisma.userProfile.create({
    data: {
      email: `test-${suffix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@corepulse.test`,
      passwordHash: "hash",
      displayName: `User ${suffix}`,
      isEnrolled,
    },
  });
  createdUserIds.push(u.id);
  return u;
}

after(async () => {
  if (createdUserIds.length > 0) {
    await prisma.userProfile.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.$disconnect();
});

describe("Motivational Notification Templates (Zomato/Zepto Style)", () => {
  it("renders dynamic variables across all 4 triggers", () => {
    const pr = renderMotivationalNotification(
      "pr_upgrade",
      { user_name: "Aarav", exercise_name: "Plank Hold", pr_value: "95s" },
      0
    );
    assert.ok(pr.body.includes("Aarav"));
    assert.ok(pr.body.includes("Plank Hold"));
    assert.ok(pr.body.includes("95s"));

    const bodyPic = renderMotivationalNotification("body_pic", { user_name: "Priya" }, 1);
    assert.ok(bodyPic.body.includes("Priya"));

    const priv = renderMotivationalNotification("selfie_private", {}, 0);
    assert.ok(priv.body.includes("private vault"));

    const pub = renderMotivationalNotification("selfie_broadcast", { user_name: "Kabir" }, 0);
    assert.ok(pub.body.includes("Kabir"));
  });
});

describe("Direct Message 10-Free-Chats Limit & Community Privacy", () => {
  it("allows 10 unique 1-on-1 DM chats and blocks the 11th unless already existing", async () => {
    const sender = await makeUser("sender", true);
    const peers = [];
    for (let i = 0; i < 11; i++) {
      peers.push(await makeUser(`peer_${i}`, true));
    }

    for (let i = 0; i < MAX_FREE_CHATS; i++) {
      const check = await canCreateOrAccessChat(sender.id, peers[i].id, false);
      assert.equal(check.allowed, true);
      assert.equal(check.limitReached, false);
      const [p1, p2] = normalizeChatPair(sender.id, peers[i].id);
      await prisma.directChat.create({
        data: { participant1Id: p1, participant2Id: p2 },
      });
    }

    // Existing 10th chat remains accessible
    const existingCheck = await canCreateOrAccessChat(sender.id, peers[0].id, false);
    assert.equal(existingCheck.allowed, true);
    assert.ok(existingCheck.existingChatId);

    // 11th unique recipient is blocked by quota
    const eleventhCheck = await canCreateOrAccessChat(sender.id, peers[10].id, false);
    assert.equal(eleventhCheck.allowed, false);
    assert.equal(eleventhCheck.limitReached, true);
    assert.equal(eleventhCheck.usedChats, 10);
  });

  it("sends selfie_private notification ONLY to uploader and selfie_broadcast to enrolled community", async () => {
    const uploader = await makeUser("uploader", true);
    const peer = await makeUser("peer_enrolled", true);
    const unenrolled = await makeUser("unenrolled", false);

    // Trigger 3: private selfie -> only uploader
    await dispatchMotivationalNotification({
      actorId: uploader.id,
      type: "selfie_private",
      referenceId: "selfie_1",
      vars: { user_name: uploader.displayName },
    });

    const uploaderPrivCount = await prisma.notification.count({
      where: { recipientId: uploader.id, type: "selfie_private" },
    });
    const peerPrivCount = await prisma.notification.count({
      where: { recipientId: peer.id, type: "selfie_private" },
    });
    assert.equal(uploaderPrivCount, 1);
    assert.equal(peerPrivCount, 0);

    // Trigger 4: selfie broadcast -> enrolled users, NOT unenrolled users
    await dispatchMotivationalNotification({
      actorId: uploader.id,
      type: "selfie_broadcast",
      referenceId: "post_broadcast_1",
      vars: { user_name: uploader.displayName },
    });

    const peerBroadcastCount = await prisma.notification.count({
      where: { recipientId: peer.id, type: "selfie_broadcast", referenceId: "post_broadcast_1" },
    });
    const unenrolledCount = await prisma.notification.count({
      where: { recipientId: unenrolled.id },
    });
    assert.equal(peerBroadcastCount, 1);
    assert.equal(unenrolledCount, 0);
  });
});
