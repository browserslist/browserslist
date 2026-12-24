let {
  mkdirSync,
  mkdtempSync,
  rmdirSync,
  unlinkSync,
  writeFileSync
} = require('fs')
let { tmpdir } = require('os')
let { join } = require('path')
let { test } = require('uvu')
let { is, equal, throws } = require('uvu/assert')

delete require.cache[require.resolve('..')]
let browserslist = require('..')

let RC = join(__dirname, 'fixtures', 'rc', 'test.css')
let FILE = join(__dirname, 'fixtures', 'dir', 'test.css')
let TYPO = join(__dirname, 'fixtures', 'typo', 'test.css')
let BOTH1 = join(__dirname, 'fixtures', 'both1', 'test.css')
let BOTH2 = join(__dirname, 'fixtures', 'both2', 'test.css')
let BOTH3 = join(__dirname, 'fixtures', 'both3', 'test.css')
let WRONG1 = join(__dirname, 'fixtures', 'wrong1', 'test.css')
let WRONG2 = join(__dirname, 'fixtures', 'wrong2', 'test.css')
let STRING = join(__dirname, 'fixtures', 'string', 'test.css')
let PACKAGE = join(__dirname, 'fixtures', 'package', 'test.css')

let originWarn = console.warn
let warnCallCount = 0
test.before.each(() => {
  warnCallCount = 0
  console.warn = () => {
    warnCallCount++
    return true
  }
})

let originCwd = process.cwd()
test.after.each(() => {
  process.chdir(originCwd)
  console.warn = originWarn
})

test('parses queries', () => {
  equal(browserslist.parseConfig('ie 10\n> 1%'), {
    defaults: ['ie 10', '> 1%']
  })
})

test('parses comma', () => {
  equal(browserslist.parseConfig('ie 10, > 1%'), {
    defaults: ['ie 10', '> 1%']
  })
})

test('removes comments', () => {
  let config = '# support list\nie 10#bad\n> 1%'
  equal(browserslist.parseConfig(config), { defaults: ['ie 10', '> 1%'] })
})

test('supports sections', () => {
  equal(browserslist.parseConfig('ie 10\n[test]\nie 11'), {
    defaults: ['ie 10'],
    test: ['ie 11']
  })
})

test('throws on duplicate sections', () => {
  let config = '[test]\nie 10\n[production test]\nie 11'
  throws(() => {
    browserslist.parseConfig(config)
  }, /Duplicate section test in Browserslist config/)
})

test('supports explicit defaults section', () => {
  equal(browserslist.parseConfig('[defaults]\nie 10\n[test]\nie 11'), {
    defaults: ['ie 10'],
    test: ['ie 11']
  })
  equal(
    browserslist.parseConfig(
      '[production]\n> 0.5%, not dead\n\n[defaults]\nlast 2 versions'
    ),
    {
      defaults: ['last 2 versions'],
      production: ['> 0.5%', 'not dead']
    }
  )
  equal(browserslist.parseConfig('[production defaults]\nie 10'), {
    defaults: ['ie 10'],
    production: ['ie 10']
  })
  equal(browserslist.parseConfig('[test]\nie 11'), {
    defaults: [],
    test: ['ie 11']
  })
})

test('throws on duplicate defaults section', () => {
  throws(() => {
    browserslist.parseConfig('ie 10\n[defaults]\nie 11')
  }, /Duplicate section defaults in Browserslist config/)
  throws(() => {
    browserslist.parseConfig('[defaults]\n[test]\nie 10\n[defaults]\nie 11')
  }, /Duplicate section defaults in Browserslist config/)
  throws(() => {
    browserslist.parseConfig('[defaults]\nie 10\n[production defaults]\nie 11')
  }, /Duplicate section defaults in Browserslist config/)
})

test('uses explicit defaults section as fallback env from .browserslistrc', () => {
  let dir = mkdtempSync(join(tmpdir(), 'browserslist-'))
  let file = join(dir, '.browserslistrc')
  writeFileSync(file, '[production]\nie 10\n\n[defaults]\nie 11\n')
  try {
    equal(browserslist(undefined, { config: file, env: 'production' }), [
      'ie 10'
    ])
    equal(browserslist(undefined, { config: file, env: 'development' }), [
      'ie 11'
    ])
  } finally {
    unlinkSync(file)
    rmdirSync(dir)
  }
})

test('trims whitespaces', () => {
  equal(browserslist.parseConfig('ie 9\n\n [ test] \n \n  > 1%\n'), {
    defaults: ['ie 9'],
    test: ['> 1%']
  })
})

test('allows arbitrary whitespaces between section names', () => {
  equal(browserslist.parseConfig('[production  staging]\nie 11'), {
    defaults: [],
    production: ['ie 11'],
    staging: ['ie 11']
  })
  equal(browserslist.parseConfig('[production   staging]\nie 11'), {
    defaults: [],
    production: ['ie 11'],
    staging: ['ie 11']
  })
  equal(browserslist.parseConfig('[production\tstaging]\nie 11'), {
    defaults: [],
    production: ['ie 11'],
    staging: ['ie 11']
  })
})

test('returns undefined on no config', () => {
  equal(browserslist.findConfig(__dirname), undefined)
})

test('findConfigFile returns undefined on no config', () => {
  equal(browserslist.findConfigFile(__dirname), undefined)
})

test('reads config', () => {
  equal(browserslist.findConfig(FILE), { defaults: ['ie 11', 'ie 10'] })
})

test('findConfigFile returns browserslist', () => {
  equal(
    browserslist.findConfigFile(FILE),
    join(__dirname, 'fixtures', 'browserslist')
  )
})

test('reads .browserslistrc config', () => {
  equal(browserslist.findConfig(RC), { defaults: ['ie 11'] })
})

test('findConfigFile returns .browserslistrc config', () => {
  equal(
    browserslist.findConfigFile(RC),
    join(__dirname, 'fixtures', 'rc', '.browserslistrc')
  )
})

test('reads config from package.json', () => {
  equal(browserslist.findConfig(PACKAGE), { defaults: ['ie 9', 'ie 10'] })
})

test('findConfigFile returns package.json', () => {
  equal(
    browserslist.findConfigFile(PACKAGE),
    join(__dirname, 'fixtures', 'package', 'package.json')
  )
})

test('shows warning on broken package.json', () => {
  let dir = mkdtempSync(join(tmpdir(), 'browserslist-'))
  let subdir = join(dir, 'broken')
  mkdirSync(subdir)
  writeFileSync(join(dir, 'browserslist'), 'ie 11\nie 10')
  writeFileSync(join(subdir, 'package.json'), '{\n  "browserslist": [\n')
  try {
    equal(browserslist.findConfig(join(subdir, 'test.css')), {
      defaults: ['ie 11', 'ie 10']
    })
    is(warnCallCount, 1)
  } finally {
    unlinkSync(join(subdir, 'package.json'))
    unlinkSync(join(dir, 'browserslist'))
    rmdirSync(subdir)
    rmdirSync(dir)
  }
})

;[
  ['.browserlistrc', '.browserslistrc'],
  ['browserlist', 'browserslist']
].forEach(([typo, correct]) => {
  test(`rejects ${typo} typo unless the correct file exists`, () => {
    let dir = mkdtempSync(join(tmpdir(), 'browserslist-'))
    let subdir = join(dir, 'typo')
    mkdirSync(subdir)
    writeFileSync(join(dir, correct), 'ie 11\nie 10')
    writeFileSync(join(dir, typo), 'ie 8')
    writeFileSync(join(subdir, typo), 'ie 9')
    try {
      throws(
        () => browserslist.findConfig(join(subdir, 'test.css')),
        error =>
          error.name === 'BrowserslistError' &&
          error.message === `\`${typo}\` instead of \`${correct}\` in ${subdir}`
      )
      equal(browserslist.findConfig(dir), {
        defaults: ['ie 11', 'ie 10']
      })
      is(warnCallCount, 0)
    } finally {
      unlinkSync(join(subdir, typo))
      unlinkSync(join(dir, typo))
      unlinkSync(join(dir, correct))
      rmdirSync(subdir)
      rmdirSync(dir)
    }
  })
})

test('detects a package key typo alongside a browserslist dependency', () => {
  let dir = mkdtempSync(join(tmpdir(), 'browserslist-'))
  let file = join(dir, 'package.json')
  let config = { browserlist: ['ie 9'], devDependencies: { browserslist: '*' } }
  writeFileSync(file, JSON.stringify(config))
  try {
    throws(
      () => browserslist.findConfig(dir),
      /`browserlist` key instead of `browserslist`/
    )
    config.browserslist = ''
    writeFileSync(file, JSON.stringify(config))
    equal(browserslist.findConfig(dir), { defaults: '' })
  } finally {
    unlinkSync(file)
    rmdirSync(dir)
  }
})

test('shows error on key typo', () => {
  throws(() => {
    browserslist.findConfig(TYPO)
  }, /browserlist/)
})

test('reads from dir wich contains both browserslist and package.json', () => {
  throws(() => {
    browserslist.findConfig(BOTH1)
  }, /contains both browserslist and package\.json/)
})

test('reads from dir wich contains both .browserslistrc and package.json', () => {
  throws(() => {
    browserslist.findConfig(BOTH2)
  }, /contains both .browserslistrc and package\.json/)
})

test('reads from dir wich contains both .browserslistrc and browserslist', () => {
  throws(() => {
    browserslist.findConfig(BOTH3)
  }, /contains both .browserslistrc and browserslist/)
})

test('checks config format', () => {
  throws(() => {
    browserslist.findConfig(WRONG1)
  }, /Browserslist config should/)
  throws(() => {
    browserslist.findConfig(WRONG2)
  }, /Browserslist config should/)
})

test('reads config with one string', () => {
  equal(browserslist.findConfig(STRING), { defaults: 'ie 9, ie 8' })
})

test('stops at ROOT', () => {
  browserslist.clearCaches()
  process.env.BROWSERSLIST_ROOT_PATH = join(__dirname, 'fixtures', 'dir')
  equal(browserslist.findConfig(FILE), undefined)
})

test('allows up to ROOT', () => {
  browserslist.clearCaches()
  process.env.BROWSERSLIST_ROOT_PATH = join(__dirname, 'fixtures')
  equal(browserslist.findConfig(FILE), { defaults: ['ie 11', 'ie 10'] })
})

test('allows directories starting with .. inside ROOT', () => {
  browserslist.clearCaches()
  let root = mkdtempSync(join(tmpdir(), 'browserslist-root-'))
  let sub = join(root, '..foo')
  let nested = join(sub, 'bar')
  let config = join(root, '.browserslistrc')
  try {
    mkdirSync(sub)
    mkdirSync(nested)
    writeFileSync(config, 'ie 11\n')
    process.env.BROWSERSLIST_ROOT_PATH = root
    equal(browserslist.findConfig(sub), { defaults: ['ie 11'] })
    equal(browserslist.findConfig(nested), { defaults: ['ie 11'] })
  } finally {
    delete process.env.BROWSERSLIST_ROOT_PATH
    rmdirSync(nested)
    rmdirSync(sub)
    unlinkSync(config)
    rmdirSync(root)
  }
})

test('stops at parent of ROOT when path is outside ROOT', () => {
  browserslist.clearCaches()
  let parent = mkdtempSync(join(tmpdir(), 'browserslist-parent-'))
  let root = join(parent, 'root')
  let sibling = join(parent, 'sibling')
  let config = join(parent, '.browserslistrc')
  try {
    mkdirSync(root)
    mkdirSync(sibling)
    writeFileSync(config, 'ie 11\n')
    process.env.BROWSERSLIST_ROOT_PATH = root
    equal(browserslist.findConfig(parent), undefined)
    equal(browserslist.findConfig(sibling), undefined)
  } finally {
    delete process.env.BROWSERSLIST_ROOT_PATH
    rmdirSync(sibling)
    rmdirSync(root)
    unlinkSync(config)
    rmdirSync(parent)
  }
})

test.run()
