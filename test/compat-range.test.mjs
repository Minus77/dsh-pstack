import assert from 'node:assert/strict'
import test from 'node:test'
import semver from 'semver'

import pkg from '../package.json' with { type: 'json' }

const TESTED = ['0.2.2-rc.5', '0.2.3-alpha.4', '0.3.0-rc.4', '0.3.0-rc.5', '0.4.0-rc.2']
const REJECTED = [
  '0.2.1',
  '0.2.2-rc.4',
  '0.3.0-alpha.1',
  '0.3.0-rc.3',
  '0.4.0-alpha.3',
  '0.4.0-rc.1',
  '0.5.0-rc.1',
  '0.5.0',
  '1.0.0'
]

for (const version of TESTED) {
  test(`engines.dsh accepts tested DSH ${version} under npm and DSH rules`, () => {
    assert.equal(semver.satisfies(version, pkg.engines.dsh), true, 'npm default semver')
    assert.equal(semver.satisfies(version, pkg.engines.dsh, { includePrerelease: true }), true, 'DSH includePrerelease')
  })
}

for (const version of REJECTED) {
  test(`engines.dsh rejects untested DSH ${version}`, () => {
    assert.equal(semver.satisfies(version, pkg.engines.dsh), false, 'npm default semver')
    assert.equal(semver.satisfies(version, pkg.engines.dsh, { includePrerelease: true }), false, 'DSH includePrerelease')
  })
}

test('npm semver excludes earlier 0.2.3 alphas even though DSH includePrerelease is broad', () => {
  assert.equal(semver.satisfies('0.2.3-alpha.3', pkg.engines.dsh), false, 'npm default semver')
  assert.equal(semver.satisfies('0.2.3-alpha.4', pkg.engines.dsh), true, 'first tested 0.2.3 alpha')
})

test('the stable 0.3 line is covered for future patch releases', () => {
  for (const version of ['0.3.0', '0.3.1', '0.3.9']) {
    assert.equal(semver.satisfies(version, pkg.engines.dsh), true, version)
  }
})

test('the stable 0.4 line is covered for future patch releases', () => {
  for (const version of ['0.4.0', '0.4.1', '0.4.9']) {
    assert.equal(semver.satisfies(version, pkg.engines.dsh), true, version)
  }
})
