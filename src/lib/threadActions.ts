import type { ChatThread } from '../types/surge';

export function sortAndFilterThreads(
  threads: ChatThread[],
  options: { query?: string; archivedOnly?: boolean } = {},
): ChatThread[] {
  const q = (options.query ?? '').trim().toLowerCase();
  const wantArchived = Boolean(options.archivedOnly);

  return threads
    .filter((t) => Boolean(t.archived) === wantArchived)
    .filter((t) => (!q ? true : t.title.toLowerCase().includes(q)))
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      return 0;
    });
}

export function renameThreadInList(
  threads: ChatThread[],
  threadId: string,
  rawTitle: string,
): { ok: boolean; threads: ChatThread[]; error?: string } {
  const cleaned = rawTitle.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 1) {
    return { ok: false, threads, error: 'Thread title cannot be empty.' };
  }
  const title = cleaned.slice(0, 80);
  return {
    ok: true,
    threads: threads.map((t) => (t.id === threadId ? { ...t, title } : t)),
  };
}

export function togglePinThreadInList(
  threads: ChatThread[],
  threadId: string,
): ChatThread[] {
  return threads.map((t) =>
    t.id === threadId ? { ...t, pinned: !Boolean(t.pinned) } : t,
  );
}

export function setThreadArchivedInList(
  threads: ChatThread[],
  threadId: string,
  archived: boolean,
): ChatThread[] {
  return threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          archived,
          pinned: archived ? false : t.pinned,
        }
      : t,
  );
}

export function duplicateThreadInList(
  threads: ChatThread[],
  threadId: string,
  newId = `thread-${Date.now()}-copy`,
  nowIso = new Date().toISOString(),
): { threads: ChatThread[]; createdId: string | null } {
  const target = threads.find((t) => t.id === threadId);
  if (!target) return { threads, createdId: null };

  const copyTitle = target.title.endsWith('(Copy)')
    ? target.title
    : `${target.title} (Copy)`.slice(0, 80);

  const cloned: ChatThread = {
    ...target,
    id: newId,
    title: copyTitle,
    pinned: false,
    archived: false,
    updatedAt: nowIso,
    messages: target.messages.map((m, idx) => ({
      ...m,
      id: `${newId}-m-${idx}`,
    })),
  };

  return {
    threads: [cloned, ...threads],
    createdId: newId,
  };
}

export function formatThreadForClipboard(thread: ChatThread): string {
  if (thread.messages.length === 0) {
    return thread.title;
  }
  const body = thread.messages
    .map((m) => `${m.role === 'user' ? 'You' : 'Assistant'}: ${m.content}`)
    .join('\n\n');
  return `${thread.title}\n\n${body}`;
}

export function ensureActiveThreadId(
  threads: ChatThread[],
  currentActiveId: string,
): string {
  const activePool = threads.filter((t) => !t.archived);
  if (activePool.some((t) => t.id === currentActiveId)) {
    return currentActiveId;
  }
  return activePool[0]?.id ?? threads[0]?.id ?? '';
}
