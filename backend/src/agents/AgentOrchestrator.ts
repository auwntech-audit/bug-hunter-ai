import { AgentContext } from "./BaseAgent";
import { ResearchAgent } from "./ResearchAgent";
import { CloneAgent } from "./CloneAgent";
import { ForgeAgent } from "./ForgeAgent";
import { TraceAgent } from "./TraceAgent";
import { JudgeAgent } from "./JudgeAgent";
import { ReportAgent } from "./ReportAgent";
import { Server as SocketServer } from "socket.io";

export type AgentType = "research" | "clone" | "forge" | "trace" | "judge" | "report" | "full";

export class AgentOrchestrator {
  private io?: SocketServer;

  constructor(io?: SocketServer) {
    this.io = io;
  }

  private emit(event: string, data: unknown) {
    if (this.io) {
      this.io.emit(event, data);
    }
  }

  async runAgent(
    agentType: AgentType,
    context: AgentContext,
    input?: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    this.emit("agent:start", { agentType, repositoryId: context.repositoryId });

    try {
      let result: Record<string, unknown>;

      switch (agentType) {
        case "clone":
          result = await new CloneAgent(context).execute(input);
          break;
        case "research":
          result = await new ResearchAgent(context).execute(input);
          break;
        case "forge":
          result = await new ForgeAgent(context).execute(input);
          break;
        case "trace":
          result = await new TraceAgent(context).execute(input);
          break;
        case "judge":
          result = await new JudgeAgent(context).execute(input);
          break;
        case "report":
          result = await new ReportAgent(context).execute(input);
          break;
        case "full":
          result = await this.runFullPipeline(context);
          break;
        default:
          throw new Error(`Unknown agent type: ${agentType}`);
      }

      this.emit("agent:complete", { agentType, repositoryId: context.repositoryId, result });
      return result;
    } catch (err) {
      const error = (err as Error).message;
      this.emit("agent:error", { agentType, repositoryId: context.repositoryId, error });
      throw err;
    }
  }

  private async runFullPipeline(context: AgentContext): Promise<Record<string, unknown>> {
    const results: Record<string, unknown> = {};

    this.emit("pipeline:step", { step: "clone", status: "running" });
    results.clone = await new CloneAgent(context).execute();
    this.emit("pipeline:step", { step: "clone", status: "done" });

    this.emit("pipeline:step", { step: "research", status: "running" });
    results.research = await new ResearchAgent(context).execute();
    this.emit("pipeline:step", { step: "research", status: "done" });

    this.emit("pipeline:step", { step: "forge", status: "running" });
    try {
      results.forge = await new ForgeAgent(context).execute();
    } catch (e) {
      results.forge = { error: (e as Error).message };
    }
    this.emit("pipeline:step", { step: "forge", status: "done" });

    this.emit("pipeline:step", { step: "trace", status: "running" });
    try {
      results.trace = await new TraceAgent(context).execute();
    } catch (e) {
      results.trace = { error: (e as Error).message };
    }
    this.emit("pipeline:step", { step: "trace", status: "done" });

    this.emit("pipeline:step", { step: "judge", status: "running" });
    results.judge = await new JudgeAgent(context).execute();
    this.emit("pipeline:step", { step: "judge", status: "done" });

    this.emit("pipeline:step", { step: "report", status: "running" });
    results.report = await new ReportAgent(context).execute();
    this.emit("pipeline:step", { step: "report", status: "done" });

    return results;
  }
}
