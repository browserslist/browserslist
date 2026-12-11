let { test } = require('uvu')
let { equal, throws } = require('uvu/assert')

delete require.cache[require.resolve('..')]
let browserslist = require('..')

test('selects opera mini', () => {
  equal(browserslist('op_mini all'), ['op_mini all'])
})

test('selects opera mini case insensitive', () => {
  equal(browserslist('OperaMini All'), ['op_mini all'])
})

test('rejects queries that only contain opera mini all', () => {
  throws(() => browserslist('xop_mini all'), /Unknown browser query/)
  throws(() => browserslist('operamini allx'), /Unknown browser query/)
  throws(
    () => browserslist('last 2 operamini all versions'),
    /Unknown browser query/
  )
})

test.run()
