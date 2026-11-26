# BulutBot

**Autonomous Multi-Agent Command Center** built with Electron, React 19, TypeScript, Vite, and Tailwind CSS.

## Features

- **Multi-Agent Orchestration:** Create and customize multiple AI agents/bots, configure avatars, and run coordinated group chats (`orchestratorService`).
- **AI & Tool Integrations:** Built-in support for Gemini (`@google/generative-ai`), Model Context Protocol (`mcpService`), and Composio (`composioService`).
- **Workspace Modules:** Embedded browser, internal mailbox, scheduled tasks, and persistent memory (`memoryService`).
- **Command Security Guard:** Protected local terminal execution bridge in `electron/main.cjs` that blocks destructive shell patterns.
- **Localization & Theming:** Multi-language support (`en` / `tr`) and light/dark theme switching.

## Downloads

Pre-built desktop packages are available on the [Releases](https://github.com/YagizEfe-Yavuz/bulutbot/releases) page:

- **Windows (x64):** `BulutBot_Kurulum_1.0.0.exe` ([Windows Release](https://github.com/YagizEfe-Yavuz/bulutbot/releases/tag/windows))
- **Linux (x64):** `bulutbot_1.0.0_amd64.deb` & `BulutBot-1.0.0.AppImage` ([Linux Release](https://github.com/YagizEfe-Yavuz/bulutbot/releases/tag/linux))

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
