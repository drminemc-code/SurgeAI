import type {
  IntelligenceMode,
  IntelligenceModeSpec,
  StylePreset,
  UserMemory,
} from '../types/surge';

export const INTELLIGENCE_MODES: IntelligenceModeSpec[] = [
  {
    id: 'fast',
    label: 'Fast',
    shortDesc: 'Instant, concise answers with minimal latency',
    thinkingLevel: 'LOW',
    systemDirective:
      'Mode: FAST. Be crisp, direct, and concise. Prioritize immediate answers over lengthy commentary.',
  },
  {
    id: 'build',
    label: 'Build',
    shortDesc: 'Production-ready code, UI, and step-by-step architecture',
    thinkingLevel: 'MEDIUM',
    systemDirective:
      'Mode: BUILD. Focus on complete, runnable, clean implementation code, edge-case safety, and concrete engineering details.',
  },
  {
    id: 'smart',
    label: 'Smart',
    shortDesc: 'Balanced reasoning, clarity, and structured explanations',
    thinkingLevel: 'MEDIUM',
    systemDirective:
      'Mode: SMART. Balance clarity with thoughtful reasoning, structured takeaways, and practical next steps.',
  },
  {
    id: 'pro',
    label: 'Pro',
    shortDesc: 'Deep technical analysis, trade-offs, and precision review',
    thinkingLevel: 'HIGH',
    systemDirective:
      'Mode: PRO. Conduct thorough deep analysis, evaluate edge cases and trade-offs explicitly, and deliver high-precision output.',
  },
  {
    id: 'ultra',
    label: 'Ultra',
    shortDesc: 'Maximum reasoning depth for complex multi-step synthesis',
    thinkingLevel: 'XHIGH',
    systemDirective:
      'Mode: ULTRA. Apply maximum reasoning depth, verify assumptions from multiple angles, and synthesize exhaustive, top-tier solutions.',
  },
];

export const BUILTIN_STYLES: StylePreset[] = [
  {
    id: 'style_default',
    name: 'Surge Balanced',
    category: 'chat',
    description: 'Clean, modern technical clarity with scannable formatting.',
    promptDirective: 'Use clean, natural prose with concise bullet points and clear headings.',
    isBuiltin: true,
  },
  {
    id: 'style_clean_ui',
    name: 'Clean Daylight & Slate UI',
    category: 'design',
    description: 'Crisp minimalist Light & Dark interface with clear hierarchy and hairline borders.',
    promptDirective:
      'Design with a clean modern light/dark palette: crisp white (#FFFFFF) and slate (#F8FAFC) surfaces in light mode, deep slate (#0F172A / #111827) in dark mode, 1px hairline borders, strong typography, and clear sky-blue (#0284C7) primary actions.',
    isBuiltin: true,
  },
  {
    id: 'style_swiss_editorial',
    name: 'Swiss Minimalist',
    category: 'design',
    description: 'High-contrast crisp grid layout with disciplined whitespace.',
    promptDirective:
      'Favor crisp typographic hierarchy, structured tables, generous whitespace, and ultra-clean minimal layouts.',
    isBuiltin: true,
  },
  {
    id: 'style_exec_brief',
    name: 'Executive Brief',
    category: 'chat',
    description: 'TL;DR first, bulleted impact metrics, zero fluff.',
    promptDirective:
      'Start with a 2-sentence TL;DR, followed by numbered action items and concrete trade-offs.',
    isBuiltin: true,
  },
  {
    id: 'style_mentor',
    name: 'Interactive Tutor',
    category: 'chat',
    description: 'Explains intuition first, then concrete examples and checks.',
    promptDirective:
      'Explain the core intuition clearly with an everyday analogy, then walk through a concrete example step by step.',
    isBuiltin: true,
  },
];

export function getModeSpec(mode: IntelligenceMode): IntelligenceModeSpec {
  return INTELLIGENCE_MODES.find((m) => m.id === mode) ?? INTELLIGENCE_MODES[2];
}

export function validateCustomStyleInput(input: {
  name: string;
  description: string;
  promptDirective: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Style name must be at least 2 characters.';
  }
  if (!input.description.trim() || input.description.trim().length < 6) {
    errors.description = 'Add a brief description (at least 6 characters).';
  }
  if (!input.promptDirective.trim() || input.promptDirective.trim().length < 10) {
    errors.promptDirective = 'Style instructions must be at least 10 characters.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateMemoryInput(input: {
  title: string;
  content: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const content = input.content.trim();
  if (title.length < 2 || title.length > 100) {
    errors.title = 'Memory title must be 2–100 characters.';
  }
  if (content.length < 3 || content.length > 600) {
    errors.content = 'Memory detail must be 3–600 characters.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildModeAndStylePrompt(
  mode: IntelligenceMode,
  style?: StylePreset,
): string {
  const modeSpec = getModeSpec(mode);
  const parts = [modeSpec.systemDirective];
  if (style && style.id !== 'style_default') {
    parts.push(`Output Style (${style.name}): ${style.promptDirective}`);
  }
  return parts.join('\n');
}

export function buildMemoryPrompt(memories: UserMemory[]): string {
  const active = memories.filter((m) => m.enabled && m.content.trim().length > 0).slice(0, 20);
  if (active.length === 0) return '';
  const lines = active.map((m) => `- [${m.category}] ${m.title}: ${m.content}`);
  return `Persistent User Memory (apply seamlessly across answers):\n${lines.join('\n')}`;
}
