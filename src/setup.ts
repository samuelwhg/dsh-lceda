import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { detectExe, driveRoots, soleProject, wslToWin } from './cli'
import type { Config } from './config'

/** Where a Freerouting jar is looked for when the config field is empty. */
export function jarDirs(home = os.homedir()): string[] {
  return [
    path.join(home, '.local', 'share', 'dsh-lceda', 'freerouting'),
    path.join(home, '.local', 'share', 'dsh-kicad', 'freerouting'),
  ]
}

/** Newest jar under the plugin-owned directory, else one another local tool already downloaded. */
export function findJar(home = os.homedir()): string | undefined {
  for (const dir of jarDirs(home)) {
    let names: string[]
    try {
      names = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.jar')).sort().reverse()
    } catch {
      continue
    }
    if (names.length) return path.join(dir, names[0])
  }
  return undefined
}

/** A Windows-visible directory for the SES handoff: LCEDA is a Windows program and reads it there. */
export async function defaultSesDirWin(platform: NodeJS.Platform = process.platform): Promise<string> {
  if (platform === 'win32') return path.join(os.tmpdir(), 'lceda-ses')
  const roots = await driveRoots()
  const pick = roots.find((r) => !/\/mnt\/c$/i.test(r)) ?? roots[0]
  return pick ? wslToWin(path.join(pick, 'lceda-ses')) : ''
}

/** First line of `java -version`; `undefined` when the binary cannot be started. */
export function javaVersion(bin = 'java'): string | undefined {
  try {
    const r = spawnSync(bin, ['-version'], { encoding: 'utf8', timeout: 20000 })
    const line = `${r.stderr ?? ''}${r.stdout ?? ''}`.split('\n').map((s) => s.trim()).find(Boolean)
    return r.status === 0 || line ? line : undefined
  } catch {
    return undefined
  }
}

export interface SetupReport {
  exe?: string
  java?: string
  jar?: string
  sesDirWin?: string
  project?: string
  /** Config keys the setup wrote because they were empty and a value was found. */
  writes: Partial<Config>
  problems: string[]
}

/**
 * What this machine needs configured for the plugin, given the current config.
 * Values that are already set are kept; only empty fields are filled.
 */
export async function planSetup(cfg: Config, home = os.homedir(), projectOverride?: string): Promise<SetupReport> {
  const writes: Partial<Config> = {}
  const problems: string[] = []

  let exe: string | undefined
  try {
    exe = cfg.exePath || (await detectExe()).found
  } catch (e) {
    problems.push(`LCEDA exe: ${(e as Error).message}`)
  }
  if (!exe) problems.push('LCEDA exe: not found on any mounted drive; set config exePath to lceda-pro.exe')

  const java = javaVersion(cfg.javaBin)
  if (!java) problems.push(`Java: cannot start "${cfg.javaBin}"; install a JRE (17+) or set config javaBin`)

  const jar = cfg.freeroutingJar || findJar(home)
  if (jar) {
    if (!cfg.freeroutingJar) writes.freeroutingJar = jar
  } else {
    problems.push('Freerouting jar: not found; download one (https://github.com/freerouting/freerouting/releases) or set config freeroutingJar')
  }

  const sesDirWin = cfg.sesDirWin || (await defaultSesDirWin()) || undefined
  if (sesDirWin) {
    if (!cfg.sesDirWin) writes.sesDirWin = sesDirWin
  } else {
    problems.push('SES dir: no Windows-visible drive found; set config sesDirWin to a Windows directory such as D:\\lceda-ses')
  }

  let project: string | undefined
  try {
    project = projectOverride || soleProject(cfg.projectPath)
  } catch (e) {
    const msg = (e as Error).message
    problems.push(
      msg.includes('no project path')
        ? '工程: 没找到 .eprj3——工程由会话的工作目录决定，在有工程的目录里开会话；或设置 config projectPath（换工程时要跟着改）'
        : msg,
    )
  }
  if (project && !cfg.projectPath) writes.projectPath = project

  return { exe, java, jar, sesDirWin, project, writes, problems }
}
