# Student Workflow: Build Any App with Codex (or another AI tool)

This is the exact workflow used to build this project. You can reuse it for any app idea.

## Tool used for this project

- Primary build assistant: **Codex (GPT-5 coding agent)**
- Stack generated: Java 21 + Spring Boot + HTML/CSS/JS

You can replace Codex with any tool you prefer (ChatGPT, Claude, Gemini, Cursor, Copilot, etc.) and follow the same steps.

## 10-step workflow

1. Define the app in one sentence.
2. Define constraints (tech stack, style, device support, deadlines).
3. Ask the AI to scaffold a runnable starter.
4. Run locally and validate one end-to-end user path.
5. Iterate by feature (one clear request at a time).
6. Keep a running README with setup and limits.
7. Add quality checks (build/test/lint) before publishing.
8. Refine UX and remove noise.
9. Commit with meaningful messages.
10. Publish to a public repo and document the process.

## Prompt pattern you can reuse

Use this format regardless of AI tool:

```text
Goal:
Build a [type of app] that does [main function].

Stack:
Use [language/framework].

Requirements:
- Feature 1
- Feature 2
- Feature 3

UI direction:
- [theme/palette/layout]

Output:
1) Create project files
2) Explain run steps
3) Add README with architecture and limits
4) Add tests/checks if possible
```

## Example iteration prompts

- "Add filtering to hide unneeded records and persist hidden items."
- "Add a map mode and keep current mode as fallback."
- "Refactor the frontend JS into smaller modules."
- "Create a deployment guide for Render/Fly/railway/etc."

## Quality checklist before sharing

- Project builds from clean checkout.
- README has exact run commands.
- Known limitations are clearly stated.
- UI is usable on mobile and desktop.
- Sensitive data and local artifacts are excluded (`.gitignore`).

## If you use a tool other than Codex

The process is the same. Only change how you interact:

- Chat tool: request full file outputs and apply manually.
- IDE assistant: ask it to edit files directly, then run checks yourself.
- Agentic tool: ask it to run build/test and summarize failures.

## Academic integrity reminder

If this is for class, disclose AI assistance and document your own decisions, testing, and revisions.
