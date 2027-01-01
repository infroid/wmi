/** IPC channel names shared by the main process and the preload script. */
export const CHANNEL = {
  toolCall: 'wmi:tool-call',
  toolReply: 'wmi:tool-reply',
  toolListening: 'wmi:tool-listening',
  mcpStatus: 'wmi:mcp-status',
  mcpSetEnabled: 'wmi:mcp-set-enabled',
  mcpNewKey: 'wmi:mcp-new-key',
  keyLoad: 'wmi:key-load',
  keySave: 'wmi:key-save',
  saveFile: 'wmi:save-file',
} as const
