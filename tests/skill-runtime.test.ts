import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import { apply, inject, Config } from '../src/index'

/**
 * Same shape the host loads the plugin with (`inject = ['tools']`), plus a skills
 * service, against real cordis: proves the bundled skill reaches the skills registry.
 */
describe('plugin wiring against real cordis', () => {
  it('registers tools and both bundled skills, and withdraws them on unload', async () => {
    const registered: Array<{ name: string, content: string }> = []
    const toolNames: string[] = []
    const ctx = new Context()
    ctx.plugin((c: Context) => {
      const skills = c.provide('skills' as never, {
        register: (skill: { name: string, content: string }) => {
          registered.push(skill)
          return () => { registered.splice(registered.indexOf(skill), 1) }
        },
      } as never)
      const tools = c.provide('tools' as never, {
        register: (tool: { name: string }) => { toolNames.push(tool.name) },
      } as never)
      c.effect(() => () => { skills(); tools() })
    })
    await new Promise((r) => setTimeout(r, 10))

    const fork = ctx.plugin({ inject, apply } as never, Config({} as never) as never)
    await new Promise((r) => setTimeout(r, 30))
    expect(toolNames).toHaveLength(11)
    expect(toolNames).toContain('lceda_report')
    expect(toolNames).toContain('lceda_rules')
    expect(toolNames).toContain('lceda_setup')
    expect(registered.map((s) => s.name)).toEqual(['lceda-dev', 'lceda-init'])
    expect(registered[0].content).toContain('勿整文件覆盖')
    expect(registered[1].content).toContain('lceda_setup')

    await fork.dispose()
    await new Promise((r) => setTimeout(r, 10))
    expect(registered).toEqual([])
  })
})

/** Setup is a skill + tool, so a plain request ("帮我配置 lceda 环境") can run it. */
describe('lceda_setup against real cordis', () => {
  it('reports the configured jar and refuses to rewrite a complete config', async () => {
    const defs: Array<{ name: string; execute: (args: unknown) => Promise<Record<string, unknown>> }> = []
    const ctx = new Context()
    ctx.plugin((c: Context) => {
      const tools = c.provide('tools' as never, {
        register: (tool: { name: string; execute: (args: unknown) => Promise<Record<string, unknown>> }) => {
          defs.push(tool)
          return () => { defs.splice(defs.indexOf(tool), 1) }
        },
      } as never)
      c.effect(() => () => { tools() })
    })
    await new Promise((r) => setTimeout(r, 10))

    const configured = { freeroutingJar: '/x/freerouting.jar', sesDirWin: 'D:\\lceda-ses' }
    const fork = ctx.plugin({ inject, apply } as never, Config(configured as never) as never)
    await new Promise((r) => setTimeout(r, 30))
    const tool = defs.find((d) => d.name === 'lceda_setup')!
    expect(tool).toBeDefined()

    const out = await tool.execute({})
    expect(out.freeroutingJar).toBe('/x/freerouting.jar')
    expect(out.sesDirWin).toBe('D:\\lceda-ses')
    expect(String(out.next)).toContain('配置无需改动')

    await fork.dispose()
  })
})
