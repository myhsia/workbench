// The OS-level sandbox for Plan and Explore shell commands.  Pure logic, no
// plugin imports, so it can be tested with plain node beside guard.js.
//
// The text heuristic in guard.js only gives a friendly error message for the
// common write forms; it cannot see a write performed by an interpreter
// (`python helper.py`) or a process whose effect is remote (`oathpass rsync`,
// `hpc-job submit`).  The kernel can: every Plan/Explore shell command is run
// under macOS Seatbelt (`sandbox-exec`), which denies all file writes outside
// the temporary roots and denies the network for the whole process tree.

import { homedir, tmpdir } from "node:os"
import { join, resolve } from "node:path"

export const SANDBOX = "/usr/bin/sandbox-exec"
export const SHELL = "/bin/zsh"

// A path on macOS has an alias under /private (tmpdir() reports
// /var/folders/.../T while the kernel matches /private/var/folders/.../T).
const spellings = (p) => (p.startsWith("/private/") ? [p] : [p, "/private" + p])

// The directories a Plan or Explore shell may write: the same temp roots the
// text guard always allowed, plus the plan directory.
export function sandboxRoots(tmpRoot) {
  const roots = [
    ...spellings(resolve(tmpRoot)),
    ...spellings(resolve(tmpdir())),
    ...spellings("/tmp"),
    join(homedir(), ".opencode", "plan"),
  ]
  return [...new Set(roots)]
}

export function profileText(roots) {
  const lines = [
    "(version 1)",
    "(allow default)",
    "(deny network*)",
    "(deny file-write*)",
    "(allow file-write*",
    ...roots.map((r) => `  (subpath ${JSON.stringify(r)})`),
    '  (literal "/dev/null")',
    '  (literal "/dev/tty")',
    ")",
  ]
  return lines.join("\n") + "\n"
}

export function shellQuote(s) {
  return "'" + String(s).replace(/'/g, "'\\''") + "'"
}

// Keep the command's stdout/stderr semantics: the wrapper is one shell line.
// PYTHONDONTWRITEBYTECODE/GIT_OPTIONAL_LOCKS stop the common read-only tools
// from attempting cache/index writes that the sandbox would refuse anyway.
export function wrapCommand(command, profile, shell = SHELL) {
  return (
    `PYTHONDONTWRITEBYTECODE=1 GIT_OPTIONAL_LOCKS=0 ` +
    `${SANDBOX} -f ${shellQuote(profile)} ${shell} -c ${shellQuote(command)}`
  )
}
