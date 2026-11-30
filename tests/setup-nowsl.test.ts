import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { planSetup } from '../src/setup'
import type { Config } from '../src/config'

// A plain Linux box (CI) mounts no Windows drive: the SES handoff dir cannot be guessed there.
vi.mock('../src/cli', async (orig) => ({
  ...(await orig<typeof import('../src/cli')>()),
  driveRoots: async () => [],
  detectExe: async () => ({ searched: [], found: undefined }),
}))

describe('planSetup without a Windows-visible drive', () => {
  it('fills the jar but never invents a SES dir', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-lceda-home-'))
    const own = path.join(home, '.local', 'share', 'dsh-lceda', 'freerouting')
    fs.mkdirSync(own, { recursive: true })
    const jar = path.join(own, 'freerouting-2.5.0.jar')
    fs.writeFileSync(jar, '')
    const cfg: Config = {
      exePath: '', spawnCwd: '', projectPath: '', pcbUuid: '', schUuid: '',
      freeroutingJar: '', javaBin: 'java', sesDirWin: '', workDir: '.dsh-lceda',
      invokeTimeoutMs: 120000, routeTimeoutMs: 900000,
      reportRepo: 'samuelwhg/dsh-lceda', allowGuiConcurrent: false,
    }

    const report = await planSetup(cfg, home)
    expect(report.writes).toEqual({ freeroutingJar: jar })
    expect(report.sesDirWin).toBeUndefined()
    expect(report.problems.join('\n')).toContain('SES dir')
  })
})
