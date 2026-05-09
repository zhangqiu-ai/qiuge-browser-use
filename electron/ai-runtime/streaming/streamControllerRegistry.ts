const streamControllers = new Map<string, AbortController>();

export const streamControllerRegistry = {
  create(streamId: string): AbortController {
    const controller = new AbortController();
    streamControllers.set(streamId, controller);
    return controller;
  },

  cancel(streamId: string): boolean {
    const controller = streamControllers.get(streamId);
    if (!controller) return false;
    controller.abort();
    streamControllers.delete(streamId);
    return true;
  },

  release(streamId: string) {
    streamControllers.delete(streamId);
  },
};
