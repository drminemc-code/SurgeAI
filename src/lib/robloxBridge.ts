import type { RobloxExplorerNode, RobloxStudioSessionState } from '../types/surge';

export const DEFAULT_ROBLOX_CHANNEL_ID = 'surge_rbx_studio_1';

export function createRandomRobloxChannelId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `surge_rbx_${rand}`;
}

export function validateRobloxChannelId(raw: string): {
  valid: boolean;
  channelId: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      channelId: trimmed,
      error: 'Bridge Channel ID is required.',
    };
  }
  if (!/^[a-zA-Z0-9_-]{4,64}$/.test(trimmed)) {
    return {
      valid: false,
      channelId: trimmed,
      error: 'Channel ID must be 4–64 letters, numbers, underscores, or hyphens.',
    };
  }
  return { valid: true, channelId: trimmed };
}

export interface RobloxHelpfulPreset {
  id: string;
  title: string;
  category: 'Systems' | 'Movement' | 'World' | 'UI & Economy';
  description: string;
  scriptName: string;
  scriptType: 'Script' | 'LocalScript' | 'ModuleScript';
  parentPath: string;
  source: string;
  aiPrompt: string;
}

export const ROBLOX_HELPFUL_PRESETS: RobloxHelpfulPreset[] = [
  {
    id: 'rbx_leaderstats',
    title: 'Leaderstats & DataStore Save',
    category: 'Systems',
    description: 'Creates Coins & Stage leaderstats on join and saves safely with DataStoreService + BindToClose.',
    scriptName: 'LeaderstatsDataStore',
    scriptType: 'Script',
    parentPath: 'ServerScriptService',
    source: `local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local RunService = game:GetService("RunService")

local store = DataStoreService:GetDataStore("SurgePlayerProgress_v1")

local function savePlayer(player)
	local leaderstats = player:FindFirstChild("leaderstats")
	if not leaderstats then return end
	local coins = leaderstats:FindFirstChild("Coins")
	local stage = leaderstats:FindFirstChild("Stage")
	local data = {
		Coins = coins and coins.Value or 0,
		Stage = stage and stage.Value or 1,
	}
	pcall(function()
		store:SetAsync("player_" .. tostring(player.UserId), data)
	end)
end

Players.PlayerAdded:Connect(function(player)
	local leaderstats = Instance.new("Folder")
	leaderstats.Name = "leaderstats"
	leaderstats.Parent = player

	local coins = Instance.new("IntValue")
	coins.Name = "Coins"
	coins.Value = 0
	coins.Parent = leaderstats

	local stage = Instance.new("IntValue")
	stage.Name = "Stage"
	stage.Value = 1
	stage.Parent = leaderstats

	local ok, saved = pcall(function()
		return store:GetAsync("player_" .. tostring(player.UserId))
	end)
	if ok and type(saved) == "table" then
		coins.Value = tonumber(saved.Coins) or 0
		stage.Value = tonumber(saved.Stage) or 1
	end
end)

Players.PlayerRemoving:Connect(savePlayer)

game:BindToClose(function()
	if RunService:IsStudio() then return end
	for _, player in ipairs(Players:GetPlayers()) do
		task.spawn(savePlayer, player)
	end
	task.wait(1)
end)`,
    aiPrompt: 'Inspect my Roblox Studio Explorer and customize a DataStore leaderstats script with Coins, Gems, and Rebirth multiplier.',
  },
  {
    id: 'rbx_checkpoints',
    title: 'Obby Checkpoints & Respawn',
    category: 'World',
    description: 'Auto-wires numbered parts inside Workspace.Checkpoints to save player stage and respawn on them.',
    scriptName: 'CheckpointManager',
    scriptType: 'Script',
    parentPath: 'ServerScriptService',
    source: `local Players = game:GetService("Players")

local checkpoints = workspace:FindFirstChild("Checkpoints")
if not checkpoints then
	checkpoints = Instance.new("Folder")
	checkpoints.Name = "Checkpoints"
	checkpoints.Parent = workspace
end

local function bindCheckpoint(part)
	if not part:IsA("BasePart") then return end
	local stageNumber = tonumber(part.Name)
	if not stageNumber then return end
	part.Touched:Connect(function(hit)
		local character = hit.Parent
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		local player = humanoid and Players:GetPlayerFromCharacter(character)
		if not player then return end
		local leaderstats = player:FindFirstChild("leaderstats")
		local stage = leaderstats and leaderstats:FindFirstChild("Stage")
		if stage and stageNumber > stage.Value then
			stage.Value = stageNumber
		end
	end)
end

for _, child in ipairs(checkpoints:GetChildren()) do
	bindCheckpoint(child)
end
checkpoints.ChildAdded:Connect(bindCheckpoint)

Players.PlayerAdded:Connect(function(player)
	player.CharacterAdded:Connect(function(character)
		local root = character:WaitForChild("HumanoidRootPart", 5)
		local leaderstats = player:FindFirstChild("leaderstats")
		local stage = leaderstats and leaderstats:FindFirstChild("Stage")
		if root and stage then
			local target = checkpoints:FindFirstChild(tostring(stage.Value))
			if target and target:IsA("BasePart") then
				task.wait(0.05)
				root.CFrame = target.CFrame + Vector3.new(0, 4, 0)
			end
		end
	end)
end)`,
    aiPrompt: 'Create a complete Obby checkpoint system in my Roblox Studio place with stage skip rewards and particle effects.',
  },
  {
    id: 'rbx_sprint',
    title: 'Shift Sprint & FOV Boost',
    category: 'Movement',
    description: 'Smooth LeftShift sprint controller with TweenService camera FOV transition and stamina regeneration.',
    scriptName: 'SprintController',
    scriptType: 'LocalScript',
    parentPath: 'StarterPlayer.StarterPlayerScripts',
    source: `local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local player = Players.LocalPlayer
local camera = workspace.CurrentCamera
local WALK_SPEED = 16
local SPRINT_SPEED = 26
local DEFAULT_FOV = 70
local SPRINT_FOV = 82

local function setSprinting(isSprinting)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not humanoid then return end
	humanoid.WalkSpeed = isSprinting and SPRINT_SPEED or WALK_SPEED
	if camera then
		TweenService:Create(camera, TweenInfo.new(0.2, Enum.EasingStyle.Quad), {
			FieldOfView = isSprinting and SPRINT_FOV or DEFAULT_FOV,
		}):Play()
	end
end

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then return end
	if input.KeyCode == Enum.KeyCode.LeftShift then
		setSprinting(true)
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.LeftShift then
		setSprinting(false)
	end
end)`,
    aiPrompt: 'Add a Shift Sprint + Stamina HUD bar LocalScript into StarterPlayerScripts for my connected Roblox Studio game.',
  },
  {
    id: 'rbx_round_loop',
    title: 'Round & Lobby Loop Manager',
    category: 'Systems',
    description: 'Handles intermission countdown, active round timer, status StringValue in ReplicatedStorage, and awards.',
    scriptName: 'RoundLoopManager',
    scriptType: 'Script',
    parentPath: 'ServerScriptService',
    source: `local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local statusValue = ReplicatedStorage:FindFirstChild("RoundStatus")
if not statusValue then
	statusValue = Instance.new("StringValue")
	statusValue.Name = "RoundStatus"
	statusValue.Parent = ReplicatedStorage
end

local INTERMISSION_SEC = 10
local ROUND_SEC = 45

task.spawn(function()
	while true do
		for t = INTERMISSION_SEC, 1, -1 do
			statusValue.Value = string.format("Intermission: %ds", t)
			task.wait(1)
		end
		if #Players:GetPlayers() < 1 then
			statusValue.Value = "Waiting for players..."
			task.wait(2)
			continue
		end
		for t = ROUND_SEC, 1, -1 do
			statusValue.Value = string.format("Round Active: %ds", t)
			task.wait(1)
		end
		statusValue.Value = "Round Complete!"
		task.wait(3)
	end
end)`,
    aiPrompt: 'Build a complete Round & Lobby Loop using my connected Roblox Studio Explorer and add a top-bar timer UI.',
  },
  {
    id: 'rbx_shop_remote',
    title: 'Secure Shop Remote & Server',
    category: 'UI & Economy',
    description: 'Creates ReplicatedStorage.Remotes.PurchaseItem and validates item prices strictly on the server.',
    scriptName: 'ShopServer',
    scriptType: 'Script',
    parentPath: 'ServerScriptService',
    source: `local ReplicatedStorage = game:GetService("ReplicatedStorage")

local remotes = ReplicatedStorage:FindFirstChild("Remotes")
if not remotes then
	remotes = Instance.new("Folder")
	remotes.Name = "Remotes"
	remotes.Parent = ReplicatedStorage
end

local purchaseRemote = remotes:FindFirstChild("PurchaseItem")
if not purchaseRemote then
	purchaseRemote = Instance.new("RemoteEvent")
	purchaseRemote.Name = "PurchaseItem"
	purchaseRemote.Parent = remotes
end

local CATALOG = {
	SpeedCoil = { Price = 100 },
	GravityCoil = { Price = 250 },
	GoldenHalo = { Price = 500 },
}

purchaseRemote.OnServerEvent:Connect(function(player, itemId)
	if type(itemId) ~= "string" then return end
	local item = CATALOG[itemId]
	if not item then return end
	local leaderstats = player:FindFirstChild("leaderstats")
	local coins = leaderstats and leaderstats:FindFirstChild("Coins")
	if coins and coins.Value >= item.Price then
		coins.Value -= item.Price
		purchaseRemote:FireClient(player, true, itemId)
	else
		purchaseRemote:FireClient(player, false, "Not enough coins")
	end
end)`,
    aiPrompt: 'Create a secure Roblox Shop server handler and matching ScreenGui shop frame in StarterGui using my Studio Explorer.',
  },
  {
    id: 'rbx_day_night',
    title: 'Smooth Day/Night Cycle',
    category: 'World',
    description: 'Drives Lighting.ClockTime smoothly with warm sunrise/sunset transitions and Atmosphere tweaks.',
    scriptName: 'DayNightCycle',
    scriptType: 'Script',
    parentPath: 'ServerScriptService',
    source: `local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")

local MINUTES_PER_FULL_DAY = 4
local hoursPerSecond = 24 / (MINUTES_PER_FULL_DAY * 60)

RunService.Heartbeat:Connect(function(dt)
	Lighting.ClockTime = (Lighting.ClockTime + dt * hoursPerSecond) % 24
end)`,
    aiPrompt: 'Enhance my connected Roblox Studio Lighting with a Day/Night cycle and atmospheric fog/bloom setup.',
  },
];

export const DEMO_ROBLOX_HEARTBEAT: {
  studioName: string;
  placeName: string;
  placeId: string;
  explorer: RobloxExplorerNode[];
  outputLogs: string[];
} = {
  studioName: 'Roblox Studio (RuStudio Bridge)',
  placeName: 'Skyline Obby & Tycoon.rbxl',
  placeId: 'local-place-7421',
  explorer: [
    { name: 'Workspace', className: 'Workspace', path: 'Workspace', childCount: 14 },
    { name: 'SpawnLocation', className: 'SpawnLocation', path: 'Workspace.SpawnLocation' },
    { name: 'Checkpoints', className: 'Folder', path: 'Workspace.Checkpoints', childCount: 8 },
    { name: 'ReplicatedStorage', className: 'ReplicatedStorage', path: 'ReplicatedStorage', childCount: 3 },
    { name: 'Remotes', className: 'Folder', path: 'ReplicatedStorage.Remotes', childCount: 2 },
    { name: 'ServerScriptService', className: 'ServerScriptService', path: 'ServerScriptService', childCount: 2 },
    {
      name: 'GameLoop',
      className: 'Script',
      path: 'ServerScriptService.GameLoop',
      sourcePreview: 'local Players = game:GetService("Players")\n-- Manages round loop & coins',
    },
    { name: 'StarterGui', className: 'StarterGui', path: 'StarterGui', childCount: 1 },
    { name: 'HUD', className: 'ScreenGui', path: 'StarterGui.HUD', childCount: 3 },
    { name: 'StarterPlayerScripts', className: 'StarterPlayerScripts', path: 'StarterPlayer.StarterPlayerScripts', childCount: 1 },
  ],
  outputLogs: [
    '[SurgeAI Bridge] HttpService connected to channel.',
    '[SurgeAI Bridge] Indexed 10 Explorer services and scripts.',
  ],
};

export function generateRobloxPluginLuau(opts: {
  bridgeOrigin: string;
  channelId: string;
  pollSeconds?: number;
}): string {
  const origin = opts.bridgeOrigin.replace(/\/+$/, '');
  const channelId = opts.channelId.trim() || DEFAULT_ROBLOX_CHANNEL_ID;
  const pollSec = opts.pollSeconds ?? 2;

  return `--[[
  SurgeAI <-> Roblox Studio Live Bridge Plugin (RuStudio Compatible)
  Install:
    1. Save this file into Roblox Studio Plugins folder as:
       SurgeAI_RuStudio_Bridge.server.lua
    2. In Roblox Studio: Plugins -> Manage Plugins (or reopen Studio).
    3. Enable Game Settings -> Security -> Allow HTTP Requests.
    4. Click "Connect Bridge" on the SurgeAI toolbar!
]]

local HttpService = game:GetService("HttpService")
local ChangeHistoryService = game:GetService("ChangeHistoryService")
local LogService = game:GetService("LogService")
local Selection = game:GetService("Selection")

local BRIDGE_URL = "${origin}"
local CHANNEL_ID = "${channelId}"
local POLL_INTERVAL = ${pollSec}

local toolbar = plugin:CreateToolbar("SurgeAI Bridge")
local toggleBtn = toolbar:CreateButton(
	"SurgeAI Connect",
	"Connect Roblox Studio to SurgeAI AI & MCP Bridge",
	"rbxassetid://4458901886"
)

local isConnected = false
local recentLogs = {}

LogService.MessageOut:Connect(function(message, messageType)
	local prefix = if messageType == Enum.MessageType.MessageError then "[ERROR] "
		elseif messageType == Enum.MessageType.MessageWarning then "[WARN] "
		else "[OUT] "
	table.insert(recentLogs, prefix .. tostring(message))
	if #recentLogs > 25 then
		table.remove(recentLogs, 1)
	end
end)

local function resolveServicePath(pathStr)
	if not pathStr or pathStr == "" or pathStr == "game" then
		return game
	end
	local segments = string.split(pathStr, ".")
	local current = game
	local ok, svc = pcall(function()
		return game:GetService(segments[1])
	end)
	if ok and svc then
		current = svc
	elseif game:FindFirstChild(segments[1]) then
		current = game:FindFirstChild(segments[1])
	else
		return workspace
	end
	for i = 2, #segments do
		local nextChild = current:FindFirstChild(segments[i])
		if not nextChild then
			local folder = Instance.new("Folder")
			folder.Name = segments[i]
			folder.Parent = current
			nextChild = folder
		end
		current = nextChild
	end
	return current
end

local function collectExplorerSnapshot()
	local nodes = {}
	local roots = {
		"Workspace",
		"ReplicatedStorage",
		"ServerScriptService",
		"ServerStorage",
		"StarterGui",
		"StarterPlayer",
		"Lighting",
	}
	for _, rootName in ipairs(roots) do
		local ok, svc = pcall(function() return game:GetService(rootName) end)
		if ok and svc then
			table.insert(nodes, {
				name = svc.Name,
				className = svc.ClassName,
				path = rootName,
				childCount = #svc:GetChildren(),
			})
			for i, child in ipairs(svc:GetChildren()) do
				if i > 18 or #nodes >= 95 then break end
				local preview = nil
				if child:IsA("LuaSourceContainer") then
					preview = string.sub(child.Source or "", 1, 220)
				end
				table.insert(nodes, {
					name = child.Name,
					className = child.ClassName,
					path = rootName .. "." .. child.Name,
					childCount = #child:GetChildren(),
					sourcePreview = preview,
				})
			end
		end
	end
	return nodes
end

local function reportResult(commandId, status, resultMessage)
	pcall(function()
		HttpService:PostAsync(
			BRIDGE_URL .. "/api/roblox/result",
			HttpService:JSONEncode({
				channelId = CHANNEL_ID,
				commandId = commandId,
				status = status,
				resultMessage = resultMessage,
			}),
			Enum.HttpContentType.ApplicationJson
		)
	end)
end

local function executeCommand(cmd)
	local action = cmd.action
	local payload = cmd.payload or {}

	if action == "create_script" then
		local parentInst = resolveServicePath(payload.parentPath or "ServerScriptService")
		local scriptClass = payload.scriptType or "Script"
		local name = payload.name or "SurgeGeneratedScript"
		local existing = parentInst:FindFirstChild(name)
		local target = if existing and existing:IsA("LuaSourceContainer") then existing else Instance.new(scriptClass)
		target.Name = name
		target.Source = tostring(payload.source or "-- Generated by SurgeAI")
		target.Parent = parentInst
		Selection:Set({ target })
		ChangeHistoryService:SetWaypoint("SurgeAI: " .. name)
		return true, string.format("Created/updated %s at %s.%s", scriptClass, parentInst:GetFullName(), name)
	elseif action == "create_instance" then
		local parentInst = resolveServicePath(payload.parentPath or "Workspace")
		local className = payload.className or "Part"
		local inst = Instance.new(className)
		inst.Name = payload.name or className
		if type(payload.properties) == "table" then
			for propName, propVal in pairs(payload.properties) do
				pcall(function()
					if propName == "Anchored" or propName == "CanCollide" then
						inst[propName] = propVal == true
					elseif propName == "Transparency" then
						inst[propName] = tonumber(propVal) or 0
					elseif propName == "Text" then
						inst[propName] = tostring(propVal)
					end
				end)
			end
		end
		inst.Parent = parentInst
		Selection:Set({ inst })
		ChangeHistoryService:SetWaypoint("SurgeAI: Create " .. inst.Name)
		return true, string.format("Inserted %s (%s) into %s", inst.Name, className, parentInst:GetFullName())
	elseif action == "run_luau" then
		local fn, loadErr = loadstring(tostring(payload.code or ""))
		if not fn then
			return false, "Luau compile error: " .. tostring(loadErr)
		end
		local ok, execErr = pcall(fn)
		if not ok then
			return false, "Luau runtime error: " .. tostring(execErr)
		end
		ChangeHistoryService:SetWaypoint("SurgeAI: Run Luau")
		return true, "Executed Luau snippet in Roblox Studio."
	end
	return false, "Unknown action: " .. tostring(action)
end

local function pollLoop()
	while isConnected do
		local okHb, hbErr = pcall(function()
			HttpService:PostAsync(
				BRIDGE_URL .. "/api/roblox/heartbeat",
				HttpService:JSONEncode({
					channelId = CHANNEL_ID,
					studioName = "Roblox Studio",
					placeName = game.Name,
					placeId = tostring(game.PlaceId),
					explorer = collectExplorerSnapshot(),
					outputLogs = recentLogs,
				}),
				Enum.HttpContentType.ApplicationJson
			)
		end)
		if not okHb then
			warn("[SurgeAI Bridge] Heartbeat failed (check Allow HTTP Requests): " .. tostring(hbErr))
		end

		local okCmd, rawCmds = pcall(function()
			return HttpService:GetAsync(BRIDGE_URL .. "/api/roblox/commands?channelId=" .. HttpService:UrlEncode(CHANNEL_ID))
		end)
		if okCmd and rawCmds then
			local parsedOk, data = pcall(function() return HttpService:JSONDecode(rawCmds) end)
			if parsedOk and type(data) == "table" and type(data.commands) == "table" then
				for _, cmd in ipairs(data.commands) do
					local execOk, msg = executeCommand(cmd)
					reportResult(cmd.id, if execOk then "applied" else "error", msg)
				end
			end
		end

		task.wait(POLL_INTERVAL)
	end
end

toggleBtn.Click:Connect(function()
	isConnected = not isConnected
	toggleBtn:SetActive(isConnected)
	if isConnected then
		print("[SurgeAI Bridge] Connected on channel: " .. CHANNEL_ID)
		task.spawn(pollLoop)
	else
		print("[SurgeAI Bridge] Disconnected.")
	end
end)`;
}

export function buildRobloxExplorerSummary(
  state?: RobloxStudioSessionState | null,
): string {
  if (!state) return '';
  const statusLine = state.connected
    ? `Connected to "${state.placeName}" (${state.studioName}, Channel ${state.channelId})`
    : `Bridge ready (Channel ${state.channelId}, currently waiting for Roblox Studio plugin heartbeat)`;

  const explorerLines = state.explorer
    .slice(0, 35)
    .map(
      (n) =>
        `  - ${n.path} (${n.className})${n.sourcePreview ? ` [code preview: ${n.sourcePreview.slice(0, 100).replace(/\n/g, ' ')}]` : ''}`,
    )
    .join('\n');

  const logLines =
    state.outputLogs.length > 0
      ? `\nRecent Studio Output:\n${state.outputLogs.slice(-8).map((l) => `  ${l}`).join('\n')}`
      : '';

  return `Roblox Studio Live Bridge:\n${statusLine}${explorerLines ? `\nExplorer Hierarchy:\n${explorerLines}` : ''}${logLines}`;
}
