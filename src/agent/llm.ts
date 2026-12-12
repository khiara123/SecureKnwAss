import { ChatGroq } from "@langchain/groq";
import { config } from "../config.js";

export function createMainLlm(): ChatGroq {
  return new ChatGroq({
    apiKey: config.groqApiKey,
    model: config.groqModelMain,
    temperature: 0,
  });
}

export function createFastLlm(): ChatGroq {
  return new ChatGroq({
    apiKey: config.groqApiKey,
    model: config.groqModelFast,
    temperature: 0,
  });
}