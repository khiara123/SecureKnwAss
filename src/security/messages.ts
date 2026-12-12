import { NOT_FOUND_ANSWER } from "../config.js";

export const GENERIC_NOT_FOUND = NOT_FOUND_ANSWER;

export function notFoundPayload() {
  return {
    answer: GENERIC_NOT_FOUND,
    citations: [] as [],
    found: false,
  };
}