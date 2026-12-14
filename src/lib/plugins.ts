import type { PluginDefinition } from '../types/surge';

export const BUILTIN_PLUGINS: PluginDefinition[] = [
  {
    id: 'web_search',
    name: 'Web Search',
    category: 'grounding',
    description: 'Grounds responses with live Google Search citations and current facts.',
    instructions:
      'Use live web search grounding when answering questions about current events, documentation, or verifiable facts, and include concise citations.',
    enabledByDefault: false,
    isBuiltin: true,
    samplePrompt: 'What are the latest ECMAScript 2025 features?',
  },
  {
    id: 'url_reader',
    name: 'URL Reader',
    category: 'grounding',
    description: 'Reads and summarizes public web pages referenced directly in your prompt.',
    instructions:
      'Fetch and inspect any URLs included in the user prompt to ground your summary in the page content.',
    enabledByDefault: false,
    isBuiltin: true,
    samplePrompt: 'Summarize the key API patterns at https://react.dev/reference/react',
  },
  {
    id: 'precision_math',
    name: 'Precision Math',
    category: 'compute',
    description: 'Evaluates arithmetic expressions and unit conversions deterministically.',
    instructions:
      'Whenever performing financial, statistical, or arithmetic math, call the evaluate_math tool with a clean mathematical expression.',
    enabledByDefault: true,
    isBuiltin: true,
    samplePrompt: 'Calculate (185000 * 1.0725^5) - 185000 for 5-year compound growth.',
  },
  {
    id: 'json_architect',
    name: 'JSON Architect',
    category: 'developer',
    description: 'Validates, formats, and inspects JSON payloads before returning schemas.',
    instructions:
      'Use validate_json to verify JSON syntax, key counts, and structural validity before presenting data.',
    enabledByDefault: false,
    isBuiltin: true,
    samplePrompt: 'Validate this JSON config and suggest cleaner field names.',
  },
  {
    id: 'code_auditor',
    name: 'Code & Complexity Lens',
    category: 'developer',
    description: 'Inspects code snippets for structural metrics, line counts, and edge cases.',
    instructions:
      'Analyze code thoroughly for edge cases, error handling, time complexity, and input validation.',
    enabledByDefault: false,
    isBuiltin: true,
    samplePrompt: 'Review my TypeScript parser for edge cases and safety.',
  },
];

/**
 * Safe recursive-descent arithmetic evaluator (supports +, -, *, /, %, ^, parentheses, decimals).
 * Does not use eval() or Function().
 */
export function evaluateSafeMathExpression(rawInput: string): {
  ok: boolean;
  value?: number;
  formatted?: string;
  error?: string;
} {
  const expr = rawInput.replace(/,/g, '').replace(/\s+/g, '');
  if (!expr) {
    return { ok: false, error: 'Empty math expression.' };
  }
  if (!/^[0-9+\-*/%^().]+$/.test(expr)) {
    return { ok: false, error: 'Expression contains unsupported characters.' };
  }

  let pos = 0;

  function peek(): string {
    return expr[pos] ?? '';
  }

  function consume(): string {
    const ch = expr[pos] ?? '';
    pos += 1;
    return ch;
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        if (right === 0) throw new Error('Modulo by zero');
        left %= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') {
        throw new Error('Mismatched parentheses');
      }
      return val;
    }
    const start = pos;
    let seenDot = false;
    while (pos < expr.length && (/[0-9]/.test(expr[pos]) || (expr[pos] === '.' && !seenDot))) {
      if (expr[pos] === '.') seenDot = true;
      pos += 1;
    }
    if (start === pos) {
      throw new Error(`Unexpected token at position ${pos}`);
    }
    const num = Number(expr.slice(start, pos));
    if (!Number.isFinite(num)) {
      throw new Error('Invalid number');
    }
    return num;
  }

  try {
    const result = parseExpression();
    if (pos !== expr.length) {
      return { ok: false, error: 'Unexpected trailing characters.' };
    }
    if (!Number.isFinite(result)) {
      return { ok: false, error: 'Result is not finite.' };
    }
    const rounded = Math.abs(result - Math.round(result)) < 1e-10 ? Math.round(result) : Number(result.toFixed(8));
    return {
      ok: true,
      value: rounded,
      formatted: String(rounded),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to evaluate expression.',
    };
  }
}

export function validateJsonPayload(rawJson: string): {
  valid: boolean;
  summary: string;
  formatted?: string;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawJson);
    const kind = Array.isArray(parsed)
      ? `Array(${parsed.length})`
      : parsed === null
        ? 'null'
        : typeof parsed === 'object'
          ? `Object(${Object.keys(parsed as Record<string, unknown>).length} keys)`
          : typeof parsed;
    return {
      valid: true,
      summary: `Valid JSON (${kind})`,
      formatted: JSON.stringify(parsed, null, 2),
    };
  } catch (err) {
    return {
      valid: false,
      summary: 'Invalid JSON',
      error: err instanceof Error ? err.message : 'Parse error',
    };
  }
}

export function validateCustomPluginInput(input: {
  name: string;
  description: string;
  instructions: string;
}): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (!input.name.trim() || input.name.trim().length < 2) {
    errors.name = 'Plugin name must be at least 2 characters.';
  }
  if (!input.description.trim() || input.description.trim().length < 8) {
    errors.description = 'Provide a short description (at least 8 characters).';
  }
  if (!input.instructions.trim() || input.instructions.trim().length < 12) {
    errors.instructions = 'System instructions must be at least 12 characters.';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildPluginSystemInstructions(
  plugins: PluginDefinition[],
  activeIds: string[],
): string {
  const active = plugins.filter((p) => activeIds.includes(p.id));
  if (active.length === 0) return '';
  const lines = active.map((p) => `- [${p.name}]: ${p.instructions}`);
  return `Active SurgeAI plugins for this session:\n${lines.join('\n')}`;
}
