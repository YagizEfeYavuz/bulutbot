# BulutBot

**Autonomous Multi-Agent Command Center** built with Electron, React 19, TypeScript, Vite, and Tailwind CSS.

## Features

- **Multi-Agent Orchestration:** Create and customize multiple AI agents/bots, configure avatars, and run coordinated group chats (`orchestratorService`).
- **Providers:** Gemini, OpenAI, Anthropic, Groq, OpenRouter, Nvidia NIM, Ollama / LM Studio (local), and the Antigravity CLI (`agy`). Multiple keys per provider with automatic failover.
- **MCP client:** Connects to MCP servers over Streamable HTTP or stdio (`electron/mcpClient.cjs`). Tools are discovered from the server when you press *Verify*; only verified, enabled servers are offered to the bots (`[TOOL:MCP:name] {json}`). Desktop app only.
- **Composio (optional):** Gmail / GitHub / Calendar actions through your own Composio API key. Errors from Composio are reported as errors.
- **Workspace Modules:** Embedded browser, internal mailbox, scheduled tasks, persistent memory, local knowledge base (keyword matching, no embeddings), custom shell tools, usage tracking, backup/export.
- **Command Security Guard:** A tripwire in the main process (`electron/commandGuard.cjs`) that refuses clearly destructive commands (recursive deletes of system/home dirs, disk formatting, pipe-to-shell, shutdown, ...). It is **not a sandbox**: by default every command needs your approval, and "full access" mode runs commands without asking, so use it deliberately. Scheduled tasks only run commands in full-access mode.
- **Localization & Theming:** Multi-language support (`en` / `tr`) and light/dark theme switching.

### Known limitations

- API keys, chats and memories are stored in `localStorage` (unencrypted, ~5 MB limit).
- The knowledge base is keyword based, not semantic.
- Remote MCP servers using the legacy HTTP+SSE transport are not supported.

## Downloads

Pre-built desktop packages are available on the [Releases](https://github.com/YagizEfe-dev/bulutbot/releases) page:

- **Windows (x64):** `BulutBot_Kurulum_1.0.0.exe` ([Windows Release](https://github.com/YagizEfe-dev/bulutbot/releases/tag/windows))
- **Linux (x64):** `bulutbot_1.0.0_amd64.deb` & `BulutBot-1.0.0.AppImage` ([Linux Release](https://github.com/YagizEfe-dev/bulutbot/releases/tag/linux))

```bash
# Debian / Ubuntu
sudo dpkg -i bulutbot_1.0.0_amd64.deb

# AppImage
chmod +x BulutBot-1.0.0.AppImage && ./BulutBot-1.0.0.AppImage
```

## Development

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Build frontend (TypeScript + Vite)
npm run build

# Run tests
npm test
```

## Tech Stack

- **Desktop:** Electron
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **AI SDK:** `@google/generative-ai`
- **Testing:** Vitest, Testing Library, jsdom

## License

This project is licensed under the [MIT License](LICENSE) — Copyright (c) 2026 Yağız Efe.
