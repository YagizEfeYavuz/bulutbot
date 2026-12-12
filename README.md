# BulutBot

**Autonomous Multi-Agent Command Center** built with Electron, React 19, TypeScript, Vite, and Tailwind CSS.

<p align="center">
  <img src="docs/gemini-flow.svg" alt="Animated: a chat message goes from you through BulutBot to the Gemini API and back, with a tool call approved on the way" width="860">
</p>

## Features

- **Multi-Agent Orchestration:** Create and customize multiple AI agents/bots, configure avatars, and run coordinated group chats (`orchestratorService`).

<p align="center">
  <img src="docs/multi-agent.svg" alt="Animated: three bots in a group chat take turns and hand the conversation to each other" width="860">
</p>

- **Providers:** Gemini, OpenAI, Anthropic, Groq, OpenRouter, Nvidia NIM, Ollama / LM Studio (local), and the Antigravity CLI (`agy`). Multiple keys per provider with automatic failover.
- **MCP client:** Connects to MCP servers over Streamable HTTP or stdio (`electron/mcpClient.cjs`). Tools are discovered from the server when you press *Verify*; only verified, enabled servers are offered to the bots (`[TOOL:MCP:name] {json}`). Desktop app only.
- **Composio (optional):** Gmail / GitHub / Calendar actions through your own Composio API key. Errors from Composio are reported as errors.
- **Workspace Modules:** Embedded browser, internal mailbox, scheduled tasks, persistent memory, local knowledge base (keyword matching, no embeddings), custom shell tools, usage tracking, backup/export.
- **Command Security Guard:** A tripwire in the main process (`electron/commandGuard.cjs`) that refuses clearly destructive commands (recursive deletes of system/home dirs, disk formatting, pipe-to-shell, shutdown, ...). It is **not a sandbox**: by default every command needs your approval, and "full access" mode runs commands without asking, so use it deliberately. Scheduled tasks only run commands in full-access mode.

<p align="center">
  <img src="docs/command-safety.svg" alt="Animated: a safe command passes the guard and your approval; a destructive command is blocked" width="860">
</p>

- **Auto-update:** The packaged app checks GitHub Releases a few seconds after start-up (and on demand in *Settings*), shows a banner, downloads only after you click, verifies the sha512 and installs silently.
- **Localization & Theming:** Multi-language support (`en` / `tr`) and light/dark theme switching.

### Known limitations

- API keys, chats and memories are stored in `localStorage` (unencrypted, ~5 MB limit).
- The knowledge base is keyword based, not semantic.
- Remote MCP servers using the legacy HTTP+SSE transport are not supported.

## Downloads

Grab the latest build from the [Releases](https://github.com/YagizEfeYavuz/bulutbot/releases/latest) page:

- **Windows (x64):** `BulutBot_Kurulum_<version>.exe`
- **Linux (x64):** `bulutbot_<version>_amd64.deb` or `BulutBot-<version>.AppImage`

```bash
# Debian / Ubuntu
sudo dpkg -i bulutbot_<version>_amd64.deb

# AppImage
chmod +x BulutBot-<version>.AppImage && ./BulutBot-<version>.AppImage
```

### How updates work

<p align="center">
  <img src="docs/auto-update.svg" alt="Animated: BulutBot checks GitHub for a new release, shows a banner, downloads it, installs silently and relaunches" width="860">
</p>

Updates are delivered by `electron-updater` from the GitHub release that carries a `latest.yml` (Windows) / `latest-linux.yml` (AppImage) manifest. The `.deb` package does not self-update; install a newer `.deb` manually.

### Publishing a release (maintainers)

```bash
npm version <x.y.z> --no-git-tag-version   # also update `VERSION` default in installer.nsi
./scripts/build-release.sh                 # AppImage, deb, Windows setup (wine + NSIS) and both manifests
gh release create v<x.y.z> release/BulutBot-<x.y.z>.AppImage release/bulutbot_<x.y.z>_amd64.deb \
  release/BulutBot_Kurulum_<x.y.z>.exe release/latest.yml release/latest-linux.yml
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
