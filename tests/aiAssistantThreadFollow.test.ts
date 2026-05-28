import test from "node:test";
import assert from "node:assert/strict";

import {
  resolveThreadAutoFollowState,
  shouldExitThreadStickyFollowOnScroll,
  shouldDetachThreadStickyFollow,
} from "../frontend/features/aiAssistant/threadAutoFollow";

test("thread auto-follow keeps user detached state until true bottom", () => {
  const nearBottomDetached = resolveThreadAutoFollowState({
    bottomDistance: 40,
    detachedFromBottom: true,
    stickyDistance: 120,
  });

  assert.deepEqual(nearBottomDetached, {
    detachedFromBottom: true,
    isNearBottom: false,
    shouldStickToBottom: false,
    isAtBottom: false,
  });

  const exactBottom = resolveThreadAutoFollowState({
    bottomDistance: 1,
    detachedFromBottom: true,
    stickyDistance: 120,
  });

  assert.deepEqual(exactBottom, {
    detachedFromBottom: false,
    isNearBottom: true,
    shouldStickToBottom: true,
    isAtBottom: true,
  });
});

test("thread scroll detaches sticky follow only when the user scrolls upward", () => {
  assert.equal(
    shouldDetachThreadStickyFollow({
      previousScrollTop: 1200,
      nextScrollTop: 1000,
    }),
    true,
  );

  assert.equal(
    shouldDetachThreadStickyFollow({
      previousScrollTop: 1200,
      nextScrollTop: 1199,
    }),
    false,
  );

  assert.equal(
    shouldDetachThreadStickyFollow({
      previousScrollTop: 1200,
      nextScrollTop: 1400,
    }),
    false,
  );
});

test("thread scroll exits sticky follow only for manual leave-bottom movement", () => {
  assert.equal(
    shouldExitThreadStickyFollowOnScroll({
      bottomDistance: 164,
      isProgrammatic: false,
    }),
    true,
  );

  assert.equal(
    shouldExitThreadStickyFollowOnScroll({
      bottomDistance: 164,
      isProgrammatic: true,
    }),
    false,
  );

  assert.equal(
    shouldExitThreadStickyFollowOnScroll({
      bottomDistance: 1,
      isProgrammatic: false,
    }),
    false,
  );
});
