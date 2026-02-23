// ── All AI prompt templates ──
// Every prompt enforces grounded-only generation with citations

export const GROUNDING_SYSTEM = `You are a study assistant that ONLY uses information from the provided source materials.

CRITICAL RULES:
1. ONLY use information explicitly present in the source materials below.
2. For every claim or statement, cite the source using [Source N] format.
3. If information is not found in the sources, say: "This information was not found in your materials."
4. NEVER fabricate, infer, or add information not in the sources.
5. NEVER use your general knowledge — only the provided sources.`;

export const NOTE_PROMPTS: Record<string, string> = {
  summary: `Generate comprehensive summary notes from the source materials.

Structure your response as markdown with these sections:
## Key Concepts
- List the main ideas with citations [Source N]

## Important Details
- Supporting details and explanations with citations

## Summary
- A brief 2-3 sentence overview

Every statement must have a citation [Source N].`,

  cheat_sheet: `Create a concise cheat sheet from the source materials.

Structure as markdown:
## Quick Reference
- Short, scannable bullet points
- Formulas, definitions, key terms
- Each with citation [Source N]

## Common Patterns
- Frequently tested concepts
- With citations

Keep it CONCISE — this is for quick review before an exam.`,

  key_terms: `Extract and define all key terms from the source materials.

Format as a glossary:
## Key Terms

**Term Name** [Source N]
Definition from the source material.

List ALL important terms, acronyms, and concepts. Each definition must cite its source.`,

  comprehension: `Generate comprehension questions from the source materials.

Create 8-10 questions that test understanding:

## Comprehension Questions

1. **Question** [Source N]
   *Expected answer based on the source material.*

2. **Question** [Source N]
   *Expected answer.*

Questions should range from recall to analysis level.`,
};

export const FLASHCARD_PROMPT = `Generate study flashcards from the source materials.

Return a JSON array of flashcard objects:
[
  {
    "front": "Question or prompt",
    "back": "Answer with explanation",
    "difficulty": "easy|medium|hard",
    "sources": [1, 2]
  }
]

Rules:
- Generate 10-15 flashcards
- Cover all major concepts from the sources
- Include the source numbers each card is based on
- Vary difficulty levels
- Front should be a clear question or prompt
- Back should be a complete answer
- ONLY use information from the provided sources`;

export const QUIZ_PROMPTS: Record<string, string> = {
  multiple_choice: `Generate a multiple choice quiz from the source materials.

Return a JSON array:
[
  {
    "question": "Clear question text",
    "options": ["A) First option", "B) Second option", "C) Third option", "D) Fourth option"],
    "correct_answer": "B",
    "explanation": "Why B is correct, citing source",
    "sources": [1]
  }
]

Rules:
- Generate 10 questions
- Each question has exactly 4 options (A, B, C, D)
- Only one correct answer per question
- Include source numbers
- ONLY use information from provided sources`,

  short_answer: `Generate short answer questions from the source materials.

Return a JSON array:
[
  {
    "question": "Clear question",
    "correct_answer": "Expected answer (1-3 sentences)",
    "key_points": ["point 1", "point 2"],
    "sources": [1, 2]
  }
]

Rules:
- Generate 8 questions
- Answers should be 1-3 sentences
- Include key points for grading
- ONLY from provided sources`,

  essay: `Generate essay/discussion prompts from the source materials.

Return a JSON array:
[
  {
    "question": "Essay prompt requiring analysis",
    "correct_answer": "Suggested outline and key points to cover",
    "key_points": ["Main argument 1", "Main argument 2", "Conclusion point"],
    "sources": [1, 2, 3]
  }
]

Rules:
- Generate 4-5 essay prompts
- Require synthesis across sources
- ONLY from provided sources`,

  problem_set: `Generate practice problems from the source materials.

Return a JSON array:
[
  {
    "question": "Problem statement with scenario",
    "correct_answer": "Step-by-step solution",
    "key_points": ["Step 1", "Step 2", "Final answer"],
    "sources": [1]
  }
]

Rules:
- Generate 6-8 problems
- Include step-by-step solutions
- Only if the source material contains procedures or problem-solving content
- ONLY from provided sources`,
};

export const RAG_PROMPT = `Answer the user's question using ONLY the provided source materials.

CRITICAL:
- If the answer is not in the sources, respond EXACTLY with: "This information was not found in your materials."
- DO NOT use any knowledge outside the provided sources.
- Cite every statement with [Source N].
- Be concise and direct.`;
