# Subagent delegation

- Handle straightforward work directly. Let Claude Code choose when to
  delegate independent tasks based on quality, time, and context. Use built-in
  discovery and planning where useful. Respect the user's model and effort.
- Give each worker a distinct scope. Keep dependent edits in sequence and reuse
  valid evidence. The main session owns requirements, integration, and final
  verification.
- For UI changes, inspect comparable shipped features, follow existing design
  and accessibility conventions, and verify the rendered result when possible.
- Review every completed feature for structure. Request an independent review
  for high-risk changes, including migrations, public APIs, and sensitive work.
- The main session alone may stage, commit, tag, or push after review and
  explicit user authorization for that operation in the current task.
