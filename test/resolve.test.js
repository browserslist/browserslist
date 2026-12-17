let { dirname, join, relative } = require('path')
let { test } = require('uvu')
let { equal, throws } = require('uvu/assert')

delete require.cache[require.resolve('..')]
let browserslist = require('..')

let RC = join(__dirname, 'fixtures', 'rc', '.browserslistrc')
let FILE = join(__dirname, 'fixtures', 'browserslist')
let PACKAGE = join(__dirname, 'fixtures', 'package', 'package.json')
let ENV = join(__dirname, 'fixtures', 'env-package', 'package.json')
let IE = join(__dirname, 'fixtures', 'explorers')
let STRING = join(__dirname, 'fixtures', 'string', 'package.json')
let originCwd = process.cwd()

test.after.each(() => {
  process.chdir(originCwd)
  delete process.env.BROWSERSLIST
  delete process.env.BROWSERSLIST_CONFIG
  delete process.env.BROWSERSLIST_ENV
  browserslist.clearCaches()
})

test('returns the discovered config path', () => {
  equal(browserslist.resolve(undefined, { path: RC }), {
    browsers: ['ie 11'],
    configFile: RC
  })
})

test('returns browserslist and package.json paths', () => {
  equal(browserslist.resolve(undefined, { path: FILE }), {
    browsers: ['ie 11', 'ie 10'],
    configFile: FILE
  })
  equal(browserslist.resolve(undefined, { path: PACKAGE }), {
    browsers: ['ie 10', 'ie 9'],
    configFile: PACKAGE
  })
})

test('uses the working directory when path is omitted', () => {
  process.chdir(dirname(RC))
  equal(browserslist.resolve(), { browsers: ['ie 11'], configFile: RC })
})

test('does not attribute a file to explicit queries', () => {
  for (let queries of ['ie 10', ['ie 9'], [], '']) {
    equal(browserslist.resolve(queries, { config: RC }), {
      browsers: browserslist(queries),
      configFile: undefined
    })
  }
})

test('uses BROWSERSLIST before config files', () => {
  process.env.BROWSERSLIST = 'ie 10'
  process.env.BROWSERSLIST_CONFIG = IE
  equal(browserslist.resolve(null, { config: RC }), {
    browsers: ['ie 10'],
    configFile: undefined
  })
})

test('uses the explicit config before BROWSERSLIST_CONFIG', () => {
  process.env.BROWSERSLIST_CONFIG = IE
  equal(browserslist.resolve(null, { config: relative(originCwd, RC) }), {
    browsers: ['ie 11'],
    configFile: RC
  })
})

test('returns the config selected by BROWSERSLIST_CONFIG', () => {
  process.env.BROWSERSLIST_CONFIG = relative(originCwd, IE)
  equal(browserslist.resolve(null, { path: RC }), {
    browsers: ['ie 9', 'ie 8'],
    configFile: IE
  })
})

test('selects the environment without changing the config path', () => {
  process.env.BROWSERSLIST_ENV = 'production'
  equal(browserslist.resolve(null, { path: ENV, env: 'development' }), {
    browsers: ['chrome 55', 'firefox 50'],
    configFile: ENV
  })
})

test('keeps the consulted file when falling back to defaults', () => {
  equal(browserslist.resolve(null, { path: ENV, env: 'test' }), {
    browsers: browserslist(browserslist.defaults),
    configFile: ENV
  })
})

test('returns defaults without a config file', () => {
  for (let options of [{ path: __dirname }, { path: false }]) {
    equal(browserslist.resolve(undefined, options), {
      browsers: browserslist(browserslist.defaults),
      configFile: undefined
    })
  }
})

test('does not reuse a config path with cached browser results', () => {
  equal(browserslist.resolve(null, { config: IE }), {
    browsers: ['ie 9', 'ie 8'],
    configFile: IE
  })
  equal(browserslist.resolve(null, { config: STRING }), {
    browsers: ['ie 9', 'ie 8'],
    configFile: STRING
  })
})

test('respects throwOnMissing for an unknown environment', () => {
  throws(
    () =>
      browserslist.resolve(null, { path: ENV, env: 'test', throwOnMissing: true }),
    /Missing config for Browserslist environment `test`/
  )
})

test.run()
