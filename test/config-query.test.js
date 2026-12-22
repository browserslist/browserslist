let { join } = require('path')
let { test } = require('uvu')
let { equal } = require('uvu/assert')

delete require.cache[require.resolve('..')]
let browserslist = require('..')

let FILE = join(__dirname, 'fixtures', 'env-config', 'test.css')
let IE = join(__dirname, 'fixtures', 'explorers')
let MY_STATS = join(__dirname, 'fixtures', 'my-stats-config')
let STATS = join(__dirname, 'fixtures', 'stats.json')

test('supports config query', () => {
  equal(
    browserslist('browserslist config, not chrome >0', {
      path: FILE,
      env: 'development'
    }),
    ['firefox 50']
  )
})

test('allows arbitrary whitespaces in config query', () => {
  equal(
    browserslist('browserslist  config, not chrome >0', {
      path: FILE,
      env: 'development'
    }),
    ['firefox 50']
  )
})

test('uses config option in config query', () => {
  equal(browserslist('browserslist config, not ie 8', { config: IE }), ['ie 9'])
})

test('uses stats option in config query', () => {
  equal(
    browserslist('browserslist config', { config: MY_STATS, stats: STATS }),
    ['ie 11']
  )
})

test.run()
