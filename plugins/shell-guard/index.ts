import { Plugin } from "@opencode/plugin"
import { appendFile, mkdir, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { violation, roots } from "./guard.js"
import { SANDBOX, profileText, sandboxRoots, wrapCommand } from "./sandbox.js"

// Plan and Explore may run commands, but their writes belong in the temporary
// tree and the network is closed.  The edit tool is path-scoped; the shell is
// not, so every shell call from those agents is run under the macOS Seatbelt
// sandbox (sandbox-exec), which denies writes outside the temp roots and all
// network use for the whole process tree - a helper script, oathpass, hpc-job
// or any future tool included.  guard.js stays as the readable pre-check for
// the common write forms.
const TEMP = join(tmpdir(), "opencode")
const ROOTS = roots(TEMP)
const DEBUG = join(TEMP, "shell-guard.log")
const PROFILE = join(TEMP, "shell-guard.sb")

let sandboxReady = false

const note = async (line: string) => {
  try {
    await appendFile(DEBUG, `${new Date().toISOString()} ${line}\n`)
  } catch {}
}

const commandOf = (event: any) =>
  event?.args?.command ?? event?.input?.command ?? event?.command ?? ""

export default Plugin.define({
  id: "shell-guard",
  async setup(ctx) {
    const session = (ctx as any).session
    try {
      await mkdir(TEMP, { recursive: true })
      await writeFile(PROFILE, profileText(sandboxRoots(TEMP)))
      sandboxReady = existsSync(SANDBOX)
    } catch (error) {
      sandboxReady = false
      await note(`sandbox setup failed: ${String(error)}`)
    }
    await note(
      `setup: session.get=${typeof session?.get} tool=${typeof (ctx as any).tool} ` +
        `sandbox=${SANDBOX} ready=${sandboxReady} profile=${PROFILE}`,
    )

    await (ctx as any).tool.hook("execute.before", async (event: any) => {
      const tool = event?.tool
      const command = commandOf(event)
      const sessionID = event?.sessionID ?? event?.session?.id ?? event?.id

      await note(
        `call: keys=${Object.keys(event ?? {}).join(",")} tool=${tool} ` +
          `id=${sessionID} agent=${event?.agent} cmd=${JSON.stringify(command).slice(0, 120)}`,
      )

      if (tool !== "shell" && tool !== "bash") return
      if (!command) return

      let info: any
      try {
        if (sessionID && typeof session?.get === "function") info = await session.get({ sessionID })
      } catch (error) {
        await note(`session.get failed: ${String(error)}`)
      }
      const agent = event?.agent ?? info?.agent ?? info?.info?.agent
      const directory = info?.directory ?? info?.info?.directory ?? process.cwd()
      if (agent !== "plan" && agent !== "explore") return

      const reason = violation(command, directory, ROOTS)
      if (reason) {
        throw new Error(
          `${agent} may not modify files in ${directory}: ${reason}. ` +
            `Run it against a copy under ${TEMP} (or ${tmpdir()}), or switch to build.`,
        )
      }

      if (!sandboxReady) {
        throw new Error(
          `${agent} may not run shell commands: the OS sandbox (${SANDBOX}) is unavailable; ` +
            `restore sandbox-exec or switch to build.`,
        )
      }
      if (!event?.input || typeof event.input !== "object" || !("command" in event.input)) {
        throw new Error(`${agent} may not run shell commands: cannot wrap an unknown shell input shape.`)
      }

      const wrapped = wrapCommand(command, PROFILE)
      event.input = { ...event.input, command: wrapped }
      await note(`sandboxed: id=${sessionID} agent=${agent} ${JSON.stringify(wrapped).slice(0, 200)}`)
    })
  },
})
