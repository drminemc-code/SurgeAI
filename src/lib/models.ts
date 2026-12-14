import type { ModelModality, ModelSpec, ProviderId, ProviderMeta } from '../types/surge';

export const PROVIDERS: ProviderMeta[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    vendor: 'Google DeepMind',
    envVar: 'GEMINI_API_KEY',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    description:
      'Native multimodal reasoning, live web grounding, app synthesis, image generation, and video generation.',
    capabilities: ['chat', 'apps', 'image', 'video', 'audio'],
  },
  {
    id: 'openai',
    name: 'OpenAI ChatGPT',
    vendor: 'OpenAI',
    envVar: 'OPENAI_API_KEY',
    docsUrl: 'https://platform.openai.com/docs',
    description:
      'Flagship GPT & o-series reasoning models, tool use, interactive app prototyping, and image synthesis.',
    capabilities: ['chat', 'apps', 'image'],
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    vendor: 'Anthropic',
    envVar: 'ANTHROPIC_API_KEY',
    docsUrl: 'https://docs.anthropic.com/',
    description:
      'Long-horizon coding, architectural synthesis, and structured prose via Anthropic Messages API.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'xai',
    name: 'xAI Grok',
    vendor: 'xAI',
    envVar: 'XAI_API_KEY',
    docsUrl: 'https://docs.x.ai/',
    description:
      'Direct, real-time conversational intelligence, reasoning, and coding via xAI API.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    vendor: 'DeepSeek AI',
    envVar: 'DEEPSEEK_API_KEY',
    docsUrl: 'https://api-docs.deepseek.com/',
    description:
      'High-throughput V3 chat and DeepSeek R1 chain-of-thought reasoning models.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    vendor: 'Mistral',
    envVar: 'MISTRAL_API_KEY',
    docsUrl: 'https://docs.mistral.ai/',
    description:
      'European frontier models including Mistral Large, Codestral, and Pixtral.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'perplexity',
    name: 'Perplexity Sonar',
    vendor: 'Perplexity',
    envVar: 'PERPLEXITY_API_KEY',
    docsUrl: 'https://docs.perplexity.ai/',
    description:
      'Live web-grounded research and citation models powered by Sonar.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'groq',
    name: 'Meta Llama (Groq)',
    vendor: 'Groq / Meta AI',
    envVar: 'GROQ_API_KEY',
    docsUrl: 'https://console.groq.com/docs/models',
    description:
      'Ultra-fast LPU inference for Meta Llama 3.3, Llama 3.1, and open-weight models.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'openrouter',
    name: 'Qwen & OpenRouter',
    vendor: 'OpenRouter Gateway',
    envVar: 'OPENROUTER_API_KEY',
    docsUrl: 'https://openrouter.ai/docs',
    description:
      'Unified gateway key unlocking Llama 4 Maverick, Qwen 2.5, QwQ, and Kimi.',
    capabilities: ['chat', 'apps'],
  },
  {
    id: 'cohere',
    name: 'Cohere Command',
    vendor: 'Cohere',
    envVar: 'COHERE_API_KEY',
    docsUrl: 'https://docs.cohere.com/',
    description:
      'Enterprise Command A and Command R+ models built for RAG and tool workflows.',
    capabilities: ['chat', 'apps'],
  },
];

export const AI_MODELS: ModelSpec[] = [
  // Google Gemini
  {
    id: 'gemini-4-hydrogen',
    provider: 'gemini',
    label: 'Gemini 4',
    variant: 'Hydrogen',
    description: 'Fast multimodal default for chat, plugins, and live web app creation.',
    modalities: ['chat', 'apps'],
    contextWindow: '1M',
  },
  {
    id: 'gemini-4-neon',
    provider: 'gemini',
    label: 'Gemini 4',
    variant: 'Neon',
    description: 'Advanced reasoning and complex full-stack architecture synthesis.',
    modalities: ['chat', 'apps'],
    contextWindow: '1M',
    requiresPaidKey: true,
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    provider: 'gemini',
    label: 'Gemini 3.1 Flash',
    variant: 'Image',
    description: 'Rapid image generation and editing across standard aspect ratios.',
    modalities: ['image'],
    contextWindow: '64K',
    requiresPaidKey: true,
  },
  {
    id: 'gemini-nano-banana-3',
    provider: 'gemini',
    label: 'Nano Banana 3',
    variant: '4K Studio',
    description: 'High-resolution 1K–4K image synthesis with search grounding.',
    modalities: ['image'],
    contextWindow: '64K',
    requiresPaidKey: true,
  },
  {
    id: 'gemini-omni-1.2-flash',
    provider: 'gemini',
    label: 'Gemini Omni 1.2',
    variant: 'Video',
    description: 'Text-to-video generation up to 15s in 720p/1080p.',
    modalities: ['video'],
    contextWindow: '128K',
    requiresPaidKey: true,
  },

  // OpenAI ChatGPT & o-Series
  {
    id: 'gpt-4.1',
    provider: 'openai',
    label: 'GPT-4.1',
    variant: 'Flagship',
    description: 'Flagship OpenAI model for structured coding and 1M-context instruction following.',
    modalities: ['chat', 'apps'],
    contextWindow: '1M',
  },
  {
    id: 'gpt-4.1-mini',
    provider: 'openai',
    label: 'GPT-4.1',
    variant: 'Mini',
    description: 'Low-latency OpenAI model balancing speed, coding quality, and cost.',
    modalities: ['chat', 'apps'],
    contextWindow: '1M',
  },
  {
    id: 'gpt-4.1-nano',
    provider: 'openai',
    label: 'GPT-4.1',
    variant: 'Nano',
    description: 'Ultra-fast lightweight OpenAI model for instant Q&A and classification.',
    modalities: ['chat', 'apps'],
    contextWindow: '1M',
  },
  {
    id: 'gpt-4o',
    provider: 'openai',
    label: 'GPT-4o',
    variant: 'Omni',
    description: 'Versatile multimodal ChatGPT model for general conversation and code.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },
  {
    id: 'o3',
    provider: 'openai',
    label: 'OpenAI o3',
    variant: 'Reasoning',
    description: 'Deep step-by-step reasoning powerhouse for math, science, and architecture.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },
  {
    id: 'o4-mini',
    provider: 'openai',
    label: 'OpenAI o4',
    variant: 'Mini STEM',
    description: 'High-speed reasoning optimized for coding challenges and quantitative logic.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },
  {
    id: 'dall-e-3',
    provider: 'openai',
    label: 'DALL-E 3',
    variant: 'Image',
    description: 'OpenAI image synthesis model via Images API.',
    modalities: ['image'],
    contextWindow: '4K',
  },
  {
    id: 'gpt-image-1',
    provider: 'openai',
    label: 'GPT Image 1',
    variant: 'Studio',
    description: 'High-fidelity OpenAI image generation with sharp text rendering.',
    modalities: ['image'],
    contextWindow: '32K',
  },

  // Anthropic Claude
  {
    id: 'claude-opus-4-20250514',
    provider: 'anthropic',
    label: 'Claude Opus 4',
    variant: 'Frontier',
    description: 'Anthropic apex model for complex engineering, research, and long-horizon tasks.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },
  {
    id: 'claude-sonnet-4-20250514',
    provider: 'anthropic',
    label: 'Claude Sonnet 4',
    variant: 'Coding',
    description: 'Balanced Anthropic model for software engineering and app generation.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },
  {
    id: 'claude-3-7-sonnet-latest',
    provider: 'anthropic',
    label: 'Claude 3.7',
    variant: 'Sonnet',
    description: 'Hybrid reasoning and meticulous UI code generation.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },
  {
    id: 'claude-3-5-haiku-latest',
    provider: 'anthropic',
    label: 'Claude 3.5',
    variant: 'Haiku',
    description: 'Instant low-latency Claude model for snappy chat and rapid edits.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },

  // xAI Grok
  {
    id: 'grok-3-beta',
    provider: 'xai',
    label: 'Grok 3',
    variant: 'Flagship',
    description: 'xAI flagship reasoning and engineering model.',
    modalities: ['chat', 'apps'],
    contextWindow: '131K',
  },
  {
    id: 'grok-3-fast-beta',
    provider: 'xai',
    label: 'Grok 3',
    variant: 'Fast',
    description: 'High-speed xAI Grok 3 tuned for immediate responses.',
    modalities: ['chat', 'apps'],
    contextWindow: '131K',
  },
  {
    id: 'grok-3-mini-beta',
    provider: 'xai',
    label: 'Grok 3',
    variant: 'Mini',
    description: 'Compact xAI reasoning model for math and logic queries.',
    modalities: ['chat', 'apps'],
    contextWindow: '131K',
  },
  {
    id: 'grok-2-1212',
    provider: 'xai',
    label: 'Grok 2',
    variant: 'Classic',
    description: 'Reliable xAI Grok 2 model for straightforward drafting and Q&A.',
    modalities: ['chat', 'apps'],
    contextWindow: '131K',
  },

  // DeepSeek
  {
    id: 'deepseek-chat',
    provider: 'deepseek',
    label: 'DeepSeek V3',
    variant: 'Flash',
    description: 'High-efficiency general chat and rapid code generation.',
    modalities: ['chat', 'apps'],
    contextWindow: '64K',
  },
  {
    id: 'deepseek-reasoner',
    provider: 'deepseek',
    label: 'DeepSeek R1',
    variant: 'Reasoning',
    description: 'Step-by-step chain-of-thought reasoning for math, algorithms, and proofs.',
    modalities: ['chat', 'apps'],
    contextWindow: '64K',
  },

  // Mistral AI
  {
    id: 'mistral-large-latest',
    provider: 'mistral',
    label: 'Mistral Large',
    variant: 'Frontier',
    description: 'Top-tier multilingual reasoning and structured JSON output.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },
  {
    id: 'codestral-latest',
    provider: 'mistral',
    label: 'Codestral',
    variant: 'Code',
    description: 'Specialized Mistral coding model supporting 80+ languages.',
    modalities: ['chat', 'apps'],
    contextWindow: '256K',
  },
  {
    id: 'mistral-small-latest',
    provider: 'mistral',
    label: 'Mistral Small',
    variant: 'Fast',
    description: 'Compact low-latency Mistral model for high-speed chat.',
    modalities: ['chat', 'apps'],
    contextWindow: '32K',
  },

  // Perplexity Sonar
  {
    id: 'sonar-pro',
    provider: 'perplexity',
    label: 'Sonar Pro',
    variant: 'Live Web',
    description: 'Deep web-grounded search synthesis with real-time citations.',
    modalities: ['chat', 'apps'],
    contextWindow: '200K',
  },
  {
    id: 'sonar-reasoning-pro',
    provider: 'perplexity',
    label: 'Sonar Reasoning',
    variant: 'Pro',
    description: 'Multi-step analytical reasoning paired with live search.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },
  {
    id: 'sonar',
    provider: 'perplexity',
    label: 'Sonar',
    variant: 'Search',
    description: 'Lightweight real-time web answer engine.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },

  // Meta Llama (via Groq)
  {
    id: 'llama-3.3-70b-versatile',
    provider: 'groq',
    label: 'Llama 3.3 70B',
    variant: 'Groq LPU',
    description: 'Meta open-weight 70B flagship running at blazing Groq speeds.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },
  {
    id: 'llama-3.1-8b-instant',
    provider: 'groq',
    label: 'Llama 3.1 8B',
    variant: 'Instant',
    description: 'Sub-second open-weight inference via Groq.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },

  // Qwen, Llama 4 & OpenRouter
  {
    id: 'meta-llama/llama-4-maverick',
    provider: 'openrouter',
    label: 'Llama 4',
    variant: 'Maverick',
    description: 'Meta MoE frontier model routed through OpenRouter.',
    modalities: ['chat', 'apps'],
    contextWindow: '1M',
  },
  {
    id: 'qwen/qwen-2.5-72b-instruct',
    provider: 'openrouter',
    label: 'Qwen 2.5 72B',
    variant: 'Instruct',
    description: 'Alibaba Cloud high-accuracy multilingual coding and logic model.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },
  {
    id: 'qwen/qwq-32b',
    provider: 'openrouter',
    label: 'Qwen QwQ 32B',
    variant: 'Thinking',
    description: 'Open reasoning model tuned for deep math and coding verification.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },

  // Cohere Command
  {
    id: 'command-a-03-2025',
    provider: 'cohere',
    label: 'Command A',
    variant: 'Enterprise',
    description: 'Cohere flagship enterprise model for agents, tool use, and synthesis.',
    modalities: ['chat', 'apps'],
    contextWindow: '256K',
  },
  {
    id: 'command-r-plus',
    provider: 'cohere',
    label: 'Command R+',
    variant: 'RAG',
    description: 'High-precision retrieval and structured enterprise Q&A.',
    modalities: ['chat', 'apps'],
    contextWindow: '128K',
  },
];

export function formatModelName(model: ModelSpec | undefined): string {
  if (!model) return 'SurgeAI';
  return model.variant ? `${model.label} · ${model.variant}` : model.label;
}

export function getModelById(modelId: string): ModelSpec | undefined {
  return AI_MODELS.find((m) => m.id === modelId);
}

export function getModelsForModality(modality: ModelModality): ModelSpec[] {
  return AI_MODELS.filter((m) => m.modalities.includes(modality));
}

export function getProviderMeta(providerId: ProviderId): ProviderMeta | undefined {
  return PROVIDERS.find((p) => p.id === providerId);
}

export function filterAndSortModels(
  models: ModelSpec[],
  query: string,
  favoriteIds: string[],
  configuredProviderIds?: Set<string>,
): ModelSpec[] {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? models.filter((m) => {
        const providerName =
          getProviderMeta(m.provider)?.name ??
          (m.provider === 'custom' ? 'Custom Connected AI' : m.provider);
        const haystack = `${m.label} ${m.variant ?? ''} ${m.id} ${providerName} ${m.description}`.toLowerCase();
        return haystack.includes(q);
      })
    : models;

  const favSet = new Set(favoriteIds);
  return [...filtered].sort((a, b) => {
    const aFav = favSet.has(a.id) ? 1 : 0;
    const bFav = favSet.has(b.id) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;

    if (configuredProviderIds) {
      const aReady = configuredProviderIds.has(a.provider) ? 1 : 0;
      const bReady = configuredProviderIds.has(b.provider) ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
    }
    return 0;
  });
}
