let { ensureDir, writeFile, remove, mkdir } = require('fs-extra')
let { tmpdir } = require('os')
let { join } = require('path')
let { test } = require('uvu')
let { equal, not, ok } = require('uvu/assert')

delete require.cache[require.resolve('..')]
let browserslist = require('..')

let DIR = join(tmpdir(), 'browserslist-' + Math.random())
let CONFIG = join(DIR, 'browserslist')
let originCwd = process.cwd()
let originBrowserslistEnv = process.env.BROWSERSLIST_ENV

async function install(dir, name, config) {
  let pkg = join(dir, 'node_modules', 'browserslist-config-' + name)
  await ensureDir(pkg)
  await writeFile(
    join(pkg, 'index.js'),
    'module.exports = ' + JSON.stringify(config)
  )
}

test.before(async () => {
  await mkdir(DIR)
})

test.after.each(() => {
  process.chdir(originCwd)
  browserslist.clearCaches()
  delete process.env.BROWSERSLIST_DISABLE_CACHE
  if (typeof originBrowserslistEnv === 'undefined') {
    delete process.env.BROWSERSLIST_ENV
  } else {
    process.env.BROWSERSLIST_ENV = originBrowserslistEnv
  }
})

test.after(async () => {
  await Promise.all([remove(CONFIG), remove(DIR)])
})

test('caches configuration but the cache is clearable', async () => {
  await writeFile(CONFIG, 'ie 8', 'UTF-8')
  let result1 = browserslist.findConfig(DIR)

  await writeFile(CONFIG, 'chrome 56', 'UTF-8')
  let result2 = browserslist.findConfig(DIR)

  equal(result1, result2)

  browserslist.clearCaches()
  let result3 = browserslist.findConfig(DIR)
  not.equal(result1, result3)
})

test('keys extends results by the current directory', async () => {
  let first = join(DIR, 'project-a')
  let second = join(DIR, 'project-b')
  await Promise.all([
    install(first, 'project', ['chrome 110']),
    install(second, 'project', ['ie 11'])
  ])

  try {
    process.chdir(first)
    equal(browserslist('extends browserslist-config-project', { path: '.' }), [
      'chrome 110'
    ])
    process.chdir(second)
    equal(browserslist('extends browserslist-config-project', { path: '.' }), [
      'ie 11'
    ])
  } finally {
    process.chdir(originCwd)
  }
})

test('keys relative config files by absolute path', async () => {
  let first = join(DIR, 'file-a')
  let second = join(DIR, 'file-b')
  await Promise.all([ensureDir(first), ensureDir(second)])
  await Promise.all([
    writeFile(join(first, 'cfg'), 'chrome 110'),
    writeFile(join(second, 'cfg'), 'ie 11')
  ])

  try {
    process.chdir(first)
    equal(browserslist(undefined, { config: './cfg' }), ['chrome 110'])
    process.chdir(second)
    equal(browserslist(undefined, { config: './cfg' }), ['ie 11'])
  } finally {
    process.chdir(originCwd)
  }
})

test('keys shared config results by environment', async () => {
  await install(DIR, 'shared', {
    development: ['chrome 110'],
    production: ['ie 11']
  })

  try {
    process.chdir(DIR)
    process.env.BROWSERSLIST_ENV = 'development'
    equal(browserslist('extends browserslist-config-shared'), ['chrome 110'])
    process.env.BROWSERSLIST_ENV = 'production'
    equal(browserslist('extends browserslist-config-shared'), ['ie 11'])
  } finally {
    process.chdir(originCwd)
    if (typeof originBrowserslistEnv === 'undefined') {
      delete process.env.BROWSERSLIST_ENV
    } else {
      process.env.BROWSERSLIST_ENV = originBrowserslistEnv
    }
  }
})

test('keeps the cached query list separate from parse results', () => {
  let query = 'ie 10, ie 11'
  browserslist.parse(query).pop()
  equal(browserslist.parse(query).length, 2)
})

test('does not resolve queries with edits to parsed nodes', () => {
  let query = 'ie 10, ie 11'
  browserslist.parse(query)[1].not = true
  equal(browserslist(query), ['ie 11', 'ie 10'])
})

test('clearCaches clears the result cache', () => {
  let first = browserslist('ie 11')
  equal(browserslist('ie 11'), first)

  browserslist.clearCaches()
  not.ok(browserslist('ie 11') === first)
})

test('clearCaches clears the feature cache', () => {
  browserslist('supports css-grid')
  ok(Object.keys(browserslist.cache).length > 0)

  browserslist.clearCaches()
  equal(browserslist.cache, {})
})

test('evicts oldest entries once the in-memory cache is full', () => {
  let first = browserslist('since 1990')
  equal(browserslist('since 1990'), first)

  // Fill the cache past its maximum so the first query is evicted
  for (let year = 1991; year <= 2590; year++) {
    browserslist('since ' + year)
  }

  // Evicted query is recomputed (new reference), same value
  let recomputed = browserslist('since 1990')
  not.ok(recomputed === first)
  equal(recomputed, first)

  // Recently cached query still returns the cached reference
  let recent = browserslist('since 2590')
  ok(browserslist('since 2590') === recent)
})

test('does not use cache when ENV variable set', async () => {
  process.env.BROWSERSLIST_DISABLE_CACHE = '1'

  await writeFile(CONFIG, 'ie 8', 'UTF-8')
  let result1 = browserslist.findConfig(DIR)

  await writeFile(CONFIG, 'chrome 56', 'UTF-8')
  let result2 = browserslist.findConfig(DIR)

  not.equal(result1, result2)
})

test.run()
