import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const zh = JSON.parse(read('locale/zh.json'))
const en = JSON.parse(read('locale/en.json'))
const screenshots = JSON.parse(read('screenshots.json'))
const readmeZh = read('README.md')
const readmeEn = read('README_en.md')

test('package description and both locale descriptions stay in sync', () => {
  assert.equal(pkg.description, `${zh.meta.description} · ${en.meta.description}`)
  assert.ok(pkg.description.includes('0.2.2-rc.5'))
  assert.ok(pkg.description.includes('0.4.0-rc.2'))
  assert.ok(!pkg.description.includes('0.3.0-rc.5'))
})

test('every declared screenshot exists and is shown in both READMEs', () => {
  assert.equal(screenshots.length, 5)
  for (const path of screenshots) {
    assert.ok(read(path).length > 0, `${path} exists and is non-empty`)
    assert.ok(readmeZh.includes(path), `README.md references ${path}`)
    assert.ok(readmeEn.includes(path), `README_en.md references ${path}`)
  }
})
