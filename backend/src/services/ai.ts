import { GoogleGenerativeAI } from "@google/generative-ai";
import Groq from "groq-sdk";
import OpenAI from "openai";

export type AIProviderType = "gemini" | "groq" | "openrouter";

export interface AIMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface AIResponse {
  content: string;
  model: string;
  provider: AIProviderType;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
}

export async function callGemini(
  prompt: string,
  systemPrompt?: string,
  model = "gemini-1.5-flash"
): Promise<AIResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const genAI = new GoogleGenerativeAI(apiKey);
  const genModel = genAI.getGenerativeModel({
    model,
    systemInstruction: systemPrompt,
  });

  const result = await genModel.generateContent(prompt);
  const content = result.response.text();

  return { content, model, provider: "gemini" };
}

export async function callGroq(
  messages: AIMessage[],
  model = "llama-3.1-70b-versatile"
): Promise<AIResponse> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY not configured");

  const groq = new Groq({ apiKey });
  const completion = await groq.chat.completions.create({
    messages: messages as Groq.Chat.Completions.ChatCompletionMessageParam[],
    model,
    temperature: 0.3,
    max_tokens: 8192,
  });

  const content = completion.choices[0]?.message?.content || "";
  return {
    content,
    model,
    provider: "groq",
    usage: {
      promptTokens: completion.usage?.prompt_tokens || 0,
      completionTokens: completion.usage?.completion_tokens || 0,
      totalTokens: completion.usage?.total_tokens || 0,
    },
  };
}

export async function callOpenRouter(
  messages: AIMessage[],
  model = "anthropic/claude-3.5-sonnet"
): Promise<AIResponse> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY not configured");

  const client = new OpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey,
    defaultHeaders: {
      "HTTP-Referer": process.env.FRONTEND_URL || "http://localhost:5000",
      "X-Title": "Bug Hunter AI",
    },
  });

  const completion = await client.chat.completions.create({
    model,
    messages: messages as OpenAI.Chat.ChatCompletionMessageParam[],
    temperature: 0.3,
    max_tokens: 8192,
  });

  const content = completion.choices[0]?.message?.content || "";
  return {
    content,
    model,
    provider: "openrouter",
    usage: {
      promptTokens: completion.usage?.prompt_tokens || 0,
      completionTokens: completion.usage?.completion_tokens || 0,
      totalTokens: completion.usage?.total_tokens || 0,
    },
  };
}

export async function callAI(
  provider: AIProviderType,
  messages: AIMessage[],
  model?: string
): Promise<AIResponse> {
  const userMessage = messages.find((m) => m.role === "user")?.content || "";
  const systemMessage = messages.find((m) => m.role === "system")?.content;

  switch (provider) {
    case "gemini":
      return callGemini(userMessage, systemMessage, model || "gemini-1.5-flash");
    case "groq":
      return callGroq(messages, model || "llama-3.1-70b-versatile");
    case "openrouter":
      return callOpenRouter(messages, model || "anthropic/claude-3.5-sonnet");
    default:
      throw new Error(`Unknown AI provider: ${provider}`);
  }
}

export function getAvailableProviders(): { provider: AIProviderType; available: boolean }[] {
  return [
    { provider: "gemini", available: !!process.env.GEMINI_API_KEY },
    { provider: "groq", available: !!process.env.GROQ_API_KEY },
    { provider: "openrouter", available: !!process.env.OPENROUTER_API_KEY },
  ];
}
