import { solve, type RequestPlan } from "./planner";
self.onmessage = ({ data }: MessageEvent<RequestPlan>) => {
  try {
    self.postMessage({ plans: solve(data) });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error
          ? error.message
          : "Could not plan this snapshot.",
    });
  }
};
