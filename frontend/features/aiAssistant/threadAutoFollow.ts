export const AI_ASSISTANT_THREAD_BOTTOM_EPSILON = 2;

export const shouldDetachThreadStickyFollow = ({
  previousScrollTop,
  nextScrollTop,
  tolerance = AI_ASSISTANT_THREAD_BOTTOM_EPSILON,
}: {
  previousScrollTop: number;
  nextScrollTop: number;
  tolerance?: number;
}) => nextScrollTop < previousScrollTop - tolerance;

export const shouldExitThreadStickyFollowOnScroll = ({
  bottomDistance,
  isProgrammatic,
  bottomEpsilon = AI_ASSISTANT_THREAD_BOTTOM_EPSILON,
}: {
  bottomDistance: number;
  isProgrammatic: boolean;
  bottomEpsilon?: number;
}) => !isProgrammatic && bottomDistance > bottomEpsilon;

export const resolveThreadAutoFollowState = ({
  bottomDistance,
  detachedFromBottom,
  stickyDistance,
  bottomEpsilon = AI_ASSISTANT_THREAD_BOTTOM_EPSILON,
}: {
  bottomDistance: number;
  detachedFromBottom: boolean;
  stickyDistance: number;
  bottomEpsilon?: number;
}) => {
  const isAtBottom = bottomDistance <= bottomEpsilon;
  if (isAtBottom) {
    return {
      detachedFromBottom: false,
      isNearBottom: true,
      shouldStickToBottom: true,
      isAtBottom: true,
    };
  }

  if (detachedFromBottom) {
    return {
      detachedFromBottom: true,
      isNearBottom: false,
      shouldStickToBottom: false,
      isAtBottom: false,
    };
  }

  const isNearBottom = bottomDistance < stickyDistance;
  return {
    detachedFromBottom: false,
    isNearBottom,
    shouldStickToBottom: isNearBottom,
    isAtBottom: false,
  };
};
