import type {
  RobloxCommandAction,
  RobloxExplorerNode,
  RobloxStudioCommand,
  RobloxStudioSessionState,
} from '../types/surge.ts';
import { DEFAULT_ROBLOX_CHANNEL_ID, validateRobloxChannelId } from './robloxBridge.ts';

const sessions = new Map<string, RobloxStudioSessionState>();

const HEARTBEAT_TTL_MS = 10 * 60 * 1000; // 10 minutes active window

export function normalizeChannelId(raw?: string): string {
  const check = validateRobloxChannelId(raw ?? '');
  return check.valid ? check.channelId : DEFAULT_ROBLOX_CHANNEL_ID;
}

export function getRobloxSessionState(rawChannelId?: string): RobloxStudioSessionState {
  const channelId = normalizeChannelId(rawChannelId);
  let state = sessions.get(channelId);
  if (!state) {
    state = {
      channelId,
      connected: false,
      studioName: 'Roblox Studio',
      placeName: 'Not Connected',
      explorer: [],
      outputLogs: [],
      commands: [],
    };
    sessions.set(channelId, state);
  }
  const connected =
    state.connected &&
    Boolean(state.lastHeartbeatAt) &&
    Date.now() - Date.parse(state.lastHeartbeatAt!) < HEARTBEAT_TTL_MS;

  return {
    ...state,
    connected,
  };
}

export function recordRobloxHeartbeat(input: {
  channelId?: string;
  studioName?: string;
  placeName?: string;
  placeId?: string;
  explorer?: RobloxExplorerNode[];
  outputLogs?: string[];
}): RobloxStudioSessionState {
  const channelId = normalizeChannelId(input.channelId);
  const current = getRobloxSessionState(channelId);
  const explorer = Array.isArray(input.explorer)
    ? input.explorer.slice(0, 120).map((n) => ({
        name: String(n.name ?? 'Instance'),
        className: String(n.className ?? 'Instance'),
        path: String(n.path ?? n.name ?? 'Workspace'),
        childCount: typeof n.childCount === 'number' ? n.childCount : undefined,
        sourcePreview: typeof n.sourcePreview === 'string' ? n.sourcePreview.slice(0, 400) : undefined,
      }))
    : current.explorer;

  const outputLogs = Array.isArray(input.outputLogs)
    ? input.outputLogs.slice(-40).map((l) => String(l).slice(0, 300))
    : current.outputLogs;

  const next: RobloxStudioSessionState = {
    ...current,
    connected: true,
    studioName: input.studioName?.trim() || current.studioName || 'Roblox Studio',
    placeName: input.placeName?.trim() || current.placeName || 'Untitled Place',
    placeId: input.placeId ? String(input.placeId) : current.placeId,
    lastHeartbeatAt: new Date().toISOString(),
    explorer,
    outputLogs,
  };
  sessions.set(channelId, next);
  return next;
}

export function disconnectRobloxSession(rawChannelId?: string): RobloxStudioSessionState {
  const channelId = normalizeChannelId(rawChannelId);
  const current = getRobloxSessionState(channelId);
  const next: RobloxStudioSessionState = {
    ...current,
    connected: false,
    placeName: 'Not Connected',
    lastHeartbeatAt: undefined,
  };
  sessions.set(channelId, next);
  return next;
}

export function enqueueRobloxCommand(input: {
  channelId?: string;
  action: RobloxCommandAction;
  title: string;
  payload: RobloxStudioCommand['payload'];
}): { command: RobloxStudioCommand; state: RobloxStudioSessionState } {
  const channelId = normalizeChannelId(input.channelId);
  const current = getRobloxSessionState(channelId);

  const command: RobloxStudioCommand = {
    id: `rbxcmd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    channelId,
    action: input.action,
    title: input.title.trim() || input.action,
    payload: input.payload ?? {},
    status: 'queued',
    createdAt: new Date().toISOString(),
  };

  const nextCommands = [command, ...current.commands].slice(0, 40);
  const next: RobloxStudioSessionState = {
    ...current,
    commands: nextCommands,
  };
  sessions.set(channelId, next);
  return { command, state: getRobloxSessionState(channelId) };
}

export function getQueuedRobloxCommands(rawChannelId?: string): RobloxStudioCommand[] {
  const state = getRobloxSessionState(rawChannelId);
  // Return oldest queued first so Roblox executes in order
  return [...state.commands].filter((c) => c.status === 'queued').reverse();
}

export function reportRobloxCommandResult(input: {
  channelId?: string;
  commandId: string;
  status: 'applied' | 'error';
  resultMessage?: string;
}): RobloxStudioSessionState {
  const channelId = normalizeChannelId(input.channelId);
  const current = getRobloxSessionState(channelId);
  const nextCommands = current.commands.map((cmd) =>
    cmd.id === input.commandId
      ? {
          ...cmd,
          status: input.status,
          resultMessage: input.resultMessage || (input.status === 'applied' ? 'Applied in Roblox Studio.' : 'Execution error.'),
          completedAt: new Date().toISOString(),
        }
      : cmd,
  );
  const logEntry = `[Bridge ${input.status.toUpperCase()}] ${input.resultMessage || input.commandId}`;
  const next: RobloxStudioSessionState = {
    ...current,
    commands: nextCommands,
    outputLogs: [...current.outputLogs, logEntry].slice(-40),
  };
  sessions.set(channelId, next);
  return getRobloxSessionState(channelId);
}
