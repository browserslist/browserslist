let Module = require('module')
let { test } = require('uvu')
let { equal, ok, throws } = require('uvu/assert')

let indexPath = require.resolve('..')
let nodePath = require.resolve('../node.js')
let origIndex = require.cache[indexPath]
let origNode = require.cache[nodePath]

// Load Browserslist the way bundlers do, with browser.js instead of node.js
let browserEnv = new Module(nodePath)
browserEnv.filename = nodePath
browserEnv.loaded = true
browserEnv.exports = require('../browser.js')
require.cache[nodePath] = browserEnv
delete require.cache[indexPath]
let browserslist = require('..')

if (origIndex) require.cache[indexPath] = origIndex
else delete require.cache[indexPath]
if (origNode) require.cache[nodePath] = origNode
else delete require.cache[nodePath]

function isBrowserslistError(e) {
  return e.name === 'BrowserslistError'
}

test('throws BrowserslistError on sharable stats', () => {
  throws(
    () => browserslist('> 1% in browserslist-config-test stats'),
    isBrowserslistError
  )
  throws(
    () => browserslist('cover 50% in browserslist-config-test stats'),
    isBrowserslistError
  )
})

test('throws BrowserslistError on queries it does not support', () => {
  throws(
    () => browserslist('extends browserslist-config-test'),
    isBrowserslistError
  )
  throws(() => browserslist('> 1% in US'), isBrowserslistError)
  throws(() => browserslist('supports es6-module'), isBrowserslistError)
  throws(
    () => browserslist(undefined, { config: 'browserslist' }),
    isBrowserslistError
  )
})

test('uses defaults without a config', () => {
  equal(browserslist(), browserslist('defaults'))
})

test('uses a maintained Node.js for current node', () => {
  let current = browserslist('current node')
  equal(current.length, 1)
  ok(browserslist('maintained node versions').includes(current[0]))
})

test.run()
