export const parseSseChunks = async (
  response: Response,
  onEvent: (eventName: string, data: any) => void,
) => {
  if (!response.body) {
    throw new Error("Provider did not return a stream");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  let doneReading = false;
  while (!doneReading) {
    const { value, done } = await reader.read();
    if (done) {
      doneReading = true;
      break;
    }
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split(/\n\n/);
    buffer = chunks.pop() || "";

    for (const chunk of chunks) {
      const lines = chunk.split(/\n/);
      const eventName =
        lines
          .find((line) => line.startsWith("event:"))
          ?.replace(/^event:\s*/, "")
          .trim() || "message";
      const dataText = lines
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.replace(/^data:\s*/, ""))
        .join("\n")
        .trim();

      if (!dataText || dataText === "[DONE]") continue;
      try {
        onEvent(eventName, JSON.parse(dataText));
      } catch {
        onEvent(eventName, dataText);
      }
    }
  }
};
