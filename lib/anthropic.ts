// Re-exports local prompt templates without external Anthropic SDK runtime calls.
export {
  getAgronomSystemPrompt,
  AGRONOM_SYSTEM_PROMPT,
  VISION_DIAGNOSIS_PROMPT,
} from './prompts'

export const MODEL = 'smartagro-ai'
