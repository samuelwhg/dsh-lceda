import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { defaultSesDirWin, findJar, javaVersion, planSetup } from '../src/setup'
import type { Config } from '../src/config'

function tempHome(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-lceda-home-'))
}

function cfg(over: Partial<Config> = {}): Config {
  return {
    exePath: '',
    spawnCwd: '',
    projectPath: '',
    pcbUuid: '',
    schUuid: '',
    freeroutingJar: '',
    javaBin: 'java',
    sesDirWin: '',
    workDir: '.dsh-lceda',
    invokeTimeoutMs: 120000,
    routeTimeoutMs: 900000,
    reportRepo: 'samuelwhg/dsh-lceda',
    allowGuiConcurrent: false,
    ...over,
  }
}

describe('freerouting discovery for /lceda-init', () => {
  it('picks the newest jar from the plugin dir before another tool dir', () => {
    const home = tempHome()
    const own = path.join(home, '.local', 'share', 'dsh-lceda', 'freerouting')
    fs.mkdirSync(own, { recursive: true })
    fs.writeFileSync(path.join(own, 'freerouting-2.4.0.jar'), '')
    fs.writeFileSync(path.join(own, 'freerouting-2.5.0.jar'), '')
    expect(findJar(home)).toBe(path.join(own, 'freerouting-2.5.0.jar'))
  })

  it('falls back to another local tool dir, then to undefined', () => {
    const home = tempHome()
    expect(findJar(home)).toBeUndefined()
    const other = path.join(home, '.local', 'share', 'dsh-kicad', 'freerouting')
    fs.mkdirSync(other, { recursive: true })
    fs.writeFileSync(path.join(other, 'freerouting-2.5.0.jar'), '')
    expect(findJar(home)).toBe(path.join(other, 'freerouting-2.5.0.jar'))
  })

  it('builds a Windows-visible SES dir on Windows', async () => {
    await expect(defaultSesDirWin('win32')).resolves.toBe(path.join(os.tmpdir(), 'lceda-ses'))
  })

  it('reports a missing java binary instead of throwing', () => {
    expect(javaVersion('dsh-lceda-no-such-java')).toBeUndefined()
  })

  it('fills only the empty fields and keeps configured ones', async () => {
    const home = tempHome()
    const own = path.join(home, '.local', 'share', 'dsh-lceda', 'freerouting')
    fs.mkdirSync(own, { recursive: true })
    const jar = path.join(own, 'freerouting-2.5.0.jar')
    fs.writeFileSync(jar, '')

    const empty = await planSetup(cfg(), home)
    expect(empty.writes.freeroutingJar).toBe(jar)
    expect(empty.jar).toBe(jar)
    // The default SES dir needs a Windows-visible drive; a plain Linux box has none.
    const detected = await defaultSesDirWin()
    expect(empty.writes.sesDirWin).toBe(detected || undefined)

    const kept = await planSetup(cfg({ freeroutingJar: '/x/custom.jar', sesDirWin: 'E:\\ses' }), home)
    expect(kept.writes).toEqual({})
    expect(kept.jar).toBe('/x/custom.jar')
    expect(kept.sesDirWin).toBe('E:\\ses')
  })
})
