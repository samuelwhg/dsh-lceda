import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * The user's iron rule (2026-11-30): layered loading — SKILL.md is injected on every
 * invocation, so it stays routing + red lines only; everything else waits in
 * references/ until the step that needs it. These tests keep it from growing back.
 */
const dir = join(dirname(fileURLToPath(import.meta.url)), '../skills/lceda-dev')
const skill = readFileSync(join(dir, 'SKILL.md'), 'utf8')

describe('lceda-dev keeps its layering', () => {
  it('keeps every skill layer 1 (SKILL.md) to routing and limits', () => {
    for (const name of ['lceda-dev', 'lceda-init']) {
      const text = readFileSync(join(dir, '..', name, 'SKILL.md'), 'utf8')
      expect(text.split('\n').length, name).toBeLessThanOrEqual(40)
    }
  })

  it('keeps lceda-dev layer 1 to routing and red lines', () => {
    expect(skill.split('\n').length).toBeLessThanOrEqual(40)
    // 纪律文字只许待在 references/workflow.md，不许回流到每次都会注入的主文件
    for (const leaked of ['一步不绿', '三选一', '同一个会话', '完整改版'])
      expect(skill, leaked).not.toContain(leaked)
  })

  it('sends the reader to every reference file that exists', () => {
    const refs = readdirSync(join(dir, 'references')).filter((f) => f.endsWith('.md'))
    expect(refs.length).toBeGreaterThan(0)
    for (const f of refs) expect(skill).toContain(`references/${f}`)
  })

  it('keeps every reference small enough to load alone', () => {
    for (const f of readdirSync(join(dir, 'references')))
      expect(readFileSync(join(dir, 'references', f), 'utf8').split('\n').length, f).toBeLessThanOrEqual(40)
  })

  it('keeps the frontmatter description on one line (the loader takes one line)', () => {
    const fm = skill.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    expect(fm?.[1].match(/^description:/gm)).toHaveLength(1)
  })
})
