export function extractHtmlDocument(rawText: string): {
  html: string;
  title: string;
  summary: string;
} {
  const trimmed = rawText.trim();

  // Try matching ```html ... ``` fenced code block
  const htmlFence = trimmed.match(/```html\s*([\s\S]*?)```/i);
  const genericFence = trimmed.match(/```\s*(<!doctype[\s\S]*?|<html[\s\S]*?)```/i);

  let html = '';
  if (htmlFence?.[1]) {
    html = htmlFence[1].trim();
  } else if (genericFence?.[1]) {
    html = genericFence[1].trim();
  } else if (/<!doctype\s+html/i.test(trimmed) || /<html[\s>]/i.test(trimmed)) {
    const startIdx = trimmed.search(/<!doctype\s+html|<html[\s>]/i);
    html = trimmed.slice(startIdx).trim();
  } else {
    // Wrap partial HTML fragment into a full document
    html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Generated App</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 24px; background: #0f172a; color: #f8fafc; }
  </style>
</head>
<body>
${trimmed}
</body>
</html>`;
  }

  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const title = titleMatch?.[1]?.trim() || 'Generated App';

  // Extract prose outside the code block for a brief summary
  const proseBefore = trimmed.split('```')[0]?.trim() ?? '';
  const summary =
    proseBefore.length > 0 && proseBefore.length < 280
      ? proseBefore
      : `Generated interactive ${title} workspace.`;

  return { html, title, summary };
}

export function createThreadTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'New Conversation';
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 41).trimEnd()}...`;
}

export function filterThreadsByQuery<T extends { title: string }>(
  threads: T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return threads;
  return threads.filter((t) => t.title.toLowerCase().includes(q));
}
