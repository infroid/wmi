/** How to point each AI app at the studio, as each app's own documentation describes it. */
import type { McpStatus } from './bridge'

export type SetUp = { app: string; steps: string; text: string }

const NAME = 'wear-my-india'

export function setUps({ stdio, url, token }: McpStatus): SetUp[] {
  const out: SetUp[] = []
  if (stdio) {
    out.push({
      app: 'Claude Desktop',
      steps: `Open Settings, then Developer, then Edit Config, and put this in claude_desktop_config.json. If the file already lists servers, add only the "${NAME}" entry inside "mcpServers". Save, then quit Claude Desktop completely and open it again.`,
      text: JSON.stringify({ mcpServers: { [NAME]: { command: stdio.command, args: stdio.args, env: stdio.env } } }, null, 2),
    })
  }
  if (url && token) {
    out.push({
      app: 'Claude Code',
      // Without --scope, Claude Code knows the server only in the folder where the command was run.
      steps: `Run this in a terminal. It then works in every folder. If you added the studio before, first run: claude mcp remove --scope user ${NAME}`,
      text: `claude mcp add --transport http --scope user ${NAME} ${url} --header "Authorization: Bearer ${token}"`,
    })
    out.push({
      app: 'Codex',
      steps: `Add this to ~/.codex/config.toml, in place of any earlier [mcp_servers.${NAME}] entry, then start Codex again.`,
      text: `[mcp_servers.${NAME}]\nurl = "${url}"\nhttp_headers = { Authorization = "Bearer ${token}" }`,
    })
  }
  return out
}
