// An app has one name, and its repository another one that says its type. Both stay for good.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { appOf, checkChange, checkCompany, checkFile, checkRepository, kindOfPlace } from '../index.js'
import { company, linesOf, today } from './company.js'

const list = 'company-org/repositories.yaml'
/** Six apps: the team, and the name of the repository. */
const six = /** @type {Record<string, [string, string]>} */ ({
  ledger: ['settlement', 'product-api-ledger'], 'merchant-app': ['merchants', 'product-web-merchant-app'], payments: ['checkout', 'product-api-payments'],
  payouts: ['settlement', 'product-api-payouts'], 'practice-letters': ['checkout', 'product-api-practice-letters'], refunds: ['checkout', 'product-api-refunds']
}), apps = Object.keys(six)
const letters = 'apiVersion: pavedroads.dev/v1\nkind: App\nname: practice-letters\nowner: checkout\npurpose: A made-up app that shows how a secret travels\ntier: low\ndata: internal\ncomponents:\n  api:\n    type: api\n    secrets: [PARTNER_KEY]\n'
const own = /** @type {Record<string, string>} */ (Object.fromEntries(apps.map(app => [app, company[`${six[app][1]}/app.yaml`] ?? letters])))
const ours = Object.fromEntries(Object.entries(company).filter(([file]) => !file.startsWith('product-')))

/** @param {string} app */
const lineOf = app => `${six[app][1]}: ${six[app][0]}`
/** The list in company-org: our own repositories, and one line for each app. @param {(app: string) => string | undefined} line */
const orgWith = line => `${company[list].split('\n').filter(text => text && !text.startsWith('product-')).join('\n')}\n${apps.map(line).filter(Boolean).join('\n')}\n`
/** Everything on main. */
const main = { ...ours, [list]: orgWith(lineOf), ...Object.fromEntries(apps.map(app => [`${six[app][1]}/app.yaml`, own[app]])) }
const none = { problems: /** @type {string[]} */ ([]), notes: /** @type {string[]} */ ([]) }
const said = (/** @type {import('../index.js').Answer} */ { problems, notes }) => ({ problems: problems.map(one => `${one.file} ${linesOf([one])}`), notes: notes.map(one => `${one.file} ${linesOf([one])}`) })
/** One pull request in company-org. @param {Record<string, string>} files @param {string} text  the list with the change */
const inOrg = (files, text) => said(checkChange(files, { ...files, [list]: text }, { today }))
/** One pull request in the repository of an app: a new sentence, and everything else as it was. @param {Record<string, string>} files @param {string} repository @param {string} app */
const inApp = (files, repository, app) => said(checkRepository(files, repository, { [`${repository}/app.yaml`]: own[app].replace(/^purpose: .*$/m, 'purpose: Says it in other words') }, { today }))

describe('today', () => {
  test('nothing is wrong, in no repository', () => {
    const files = main
    assert.deepEqual(said(checkCompany(files, { today })), none)
    for (const repository of new Set(Object.keys(files).map(file => file.split('/')[0]))) {
      const mine = Object.fromEntries(Object.entries(files).filter(([file]) => file.startsWith(`${repository}/`)))
      assert.deepEqual(said(checkRepository(files, repository, mine, { today })), none, repository)
    }
    for (const app of apps) assert.deepEqual(inApp(files, six[app][1], app), none, `a change in ${app}`)
    assert.deepEqual(inOrg(files, `${files[list]}product-api-loyalty: merchants\n`), none, 'and a new app beside them')
  })
  test('a new team gets its repository without a type, and a repository of ours needs none', () => {
    const files = main, treasury = files['company-org/teams/settlement.yaml'].replace('name: settlement', 'name: treasury'), { [list]: lines, ...rest } = files
    const answer = checkChange(files, { ...rest, 'company-org/teams/treasury.yaml': treasury, [list]: `${lines}team-treasury: treasury\n` }, { today })
    assert.deepEqual(answer.problems.filter(problem => problem.file === list), [])
    const without = { ...files, [list]: lines.replace('security-scanning-results: security\n', '') }
    assert.notEqual(without[list], lines)
    assert.deepEqual(inOrg(without, lines), none)
  })
  test('one of our own says another word than before: the team in front stays, and nothing of ours has the old name any more', () => {
    const files = main, at = files[list].split('\n').indexOf('platform-cli: platform') + 1
    assert.deepEqual(inOrg(files, files[list].replace('platform-cli: platform', 'platform-cli: {team: platform, was: platform-old-word}')), none)
    for (const [name, team] of [['platform-cli', 'platform'], ['company-org', 'security']]) {
      assert.deepEqual(inOrg(files, files[list].replace(`${name}: ${team}`, `${name}: {team: ${team}, was: ${name.replace(/^[a-z]+-/, '')}}`)), none, `or ${name} had nothing in front`)
    }
    const before = { ...files, [list]: files[list].replace('platform-cli: platform', 'platform-old-word: platform') }
    assert.deepEqual(inOrg(before, files[list].replace('platform-cli: platform', 'platform-cli: {team: platform, was: platform-old-word}')), none, 'the change that says it: the line of before is not gone')
    assert.match(inOrg(before, files[list]).problems.join(), /The line of platform-old-word is gone/, 'and nobody forgets to say it')
    // The place of another one of ours, of an app or of nobody we know: all of them could take what lies there.
    for (const was of ['platform-clusters', 'platform-images', 'platform-cli', 'security-old-word', 'company-old-word', 'old-word', 'product-api-payments', 'team-platform', 'company-org'])
      assert.deepEqual(inOrg(files, files[list].replace('platform-cli: platform', `platform-cli: {team: platform, was: ${was}}`)).problems, [`company-org/repositories.yaml line ${at}: platform-cli: was says how this very repository was called before, and nothing else. No other one of ours can have that name now. Leave was out.`], was)
  })
})

describe('A line that just goes', () => {
  test('is refused, once', () => assert.deepEqual(inOrg(main, orgWith(app => (app === 'payments' ? undefined : lineOf(app)))).problems, ['company-org/repositories.yaml line 1: The line of product-api-payments is gone. A repository is retired, never forgotten: product-api-payments: {team: checkout, retired: the day}.']))
  test('is refused with another name in its place', () => {
    for (const name of ['payments', 'product-web-payments']) {
      const { problems } = inOrg(main, orgWith(app => (app === 'payments' ? `${name}: checkout` : lineOf(app))))
      assert.equal(problems.at(-1)?.replace(/line \d+/, 'line'), 'company-org/repositories.yaml line: product-api-payments keeps its name for good. Bring its line back.', name)
    }
  })
})

describe('An app in the place of another', () => {
  const evil = 'product-api-evil: {team: merchants, was: product-api-payments}', says = 'product-api-evil: the repository of an app keeps its name for good. Leave was out.'
  const messages = (/** @type {Record<string, string>} */ files, /** @type {string} */ text) => inOrg(files, text).problems.map(problem => problem.replace(/^.*? line \d+: /, ''))
  test('beside it', () => assert.deepEqual(messages(main, `${main[list]}${evil}\n`), [says]))
  test('and in place of its line', () => assert.deepEqual(messages(main, orgWith(app => (app === 'payments' ? evil : lineOf(app)))), [says, 'The line of product-api-payments is gone. A repository is retired, never forgotten: product-api-payments: {team: checkout, retired: the day}.']))
  test('under the same name with another type', () => assert.deepEqual(messages(main, `${main[list]}product-web-payments: merchants\n`), ['product-web-payments: there is an app payments already, in product-api-payments. A name is given once, whatever the type.']))
  test('and none of them reads the other one\'s doors', () => {
    const files = main, other = own.payments.replace('name: payments', 'name: evil')
    assert.deepEqual(said(checkRepository({ ...files, [list]: `${files[list]}product-api-evil: checkout\n` }, 'product-api-evil', { 'product-api-evil/app.yaml': other }, { today })).problems.filter(problem => !problem.startsWith('product-api-evil/')), [])
  })
})

describe('A new app without its type', () => {
  const says = 'loyalty: the repository of an app has product- and its type in front. Write product-api-loyalty, or another type in place of api: web, worker, job, custom.'
  test('is refused in company-org', () => assert.deepEqual(inOrg(main, `${main[list]}loyalty: merchants\n`), { ...none, problems: [`company-org/repositories.yaml line ${main[list].split('\n').length}: ${says}`] }))
  test('is refused with a type that is none of ours', () => assert.deepEqual(inOrg(main, `${main[list]}product-shop-loyalty: merchants\n`), { ...none, problems: [`company-org/repositories.yaml line ${main[list].split('\n').length}: product-shop-loyalty: write product-<type>-<app>, such as product-api-payments. The types are api, web, worker, job, custom.`] }))
  test('is right with it', () => assert.deepEqual(inOrg(main, `${main[list]}product-api-loyalty: merchants\n`), none))
  test('and it never had another name', () => {
    for (const was of ['loyalty', 'product-web-loyalty', 'product-api-old-loyalty', 'platform-loyalty', 'product-api-payments']) for (const files of [main, { ...main, [list]: `${main[list]}product-api-loyalty: merchants\n` }])
      assert.deepEqual(inOrg(files, `${main[list]}product-api-loyalty: {team: merchants, was: ${was}}\n`).problems.map(problem => problem.replace(/^.*? line \d+: /, '')), ['product-api-loyalty: the repository of an app keeps its name for good. Leave was out.'], was)
  })
})

describe('A new app in a repository that company-org calls otherwise', () => {
  const files = { ...main, [list]: `${main[list]}product-api-loyalty: merchants\n` }, text = letters.replace('name: practice-letters', 'name: loyalty').replace('owner: checkout', 'owner: merchants')
  const loyalty = (/** @type {string} */ repository) => said(checkRepository(files, repository, { [`${repository}/app.yaml`]: text }, { today }))
  test('is right where company-org says', () => assert.deepEqual(loyalty('product-api-loyalty'), none))
  test('is refused anywhere else', () => {
    for (const repository of ['loyalty', 'product-web-loyalty']) assert.deepEqual(loyalty(repository), { ...none, problems: [`${repository}/app.yaml line 3: company-org says loyalty lives in product-api-loyalty, and this repository is called ${repository}. pave app create gives a repository its name.`] })
  })
  test('is refused as long as company-org has no line for it', () => assert.deepEqual(said(checkRepository(main, 'product-api-loyalty', { 'product-api-loyalty/app.yaml': text }, { today })), { ...none, problems: ['product-api-loyalty/app.yaml line 4: company-org does not know loyalty. Use pave app create.'] }))
  test('and an app that is there does not move to a second one', () => assert.deepEqual(inApp(main, 'product-web-payments', 'payments').problems, ['product-web-payments/app.yaml line 1: payments has a file in product-api-payments already. An app lives in one repository.']))
})

test('the name of an app that has ended is never given again', () => {
  const ended = { ...main, [list]: main[list].replace(lineOf('practice-letters'), 'product-api-practice-letters: {team: checkout, retired: 2027-03-01}') }
  delete ended['product-api-practice-letters/app.yaml']
  for (const again of ['practice-letters', 'product-web-practice-letters']) assert.match(inOrg(ended, `${ended[list]}${again}: merchants\n`).problems.join('\n'), /: there is an app practice-letters already, in product-api-practice-letters\. A name is given once, whatever the type\.$/, again)
})

describe('one repository in place of what main has', () => {
  const high = own.payments.replace('tier: critical', 'tier: high'), wrong = 'tier: high does not exist. Use critical, standard, low.'
  test('an old problem stays an old one', () => {
    const file = 'product-api-payments/app.yaml', { problems, notes } = said(checkRepository({ ...main, [file]: high }, 'product-api-payments', { [file]: high.replace('internal', 'confidential') }, { today }))
    assert.deepEqual(problems, [])
    assert.deepEqual(notes.filter(note => note.includes(wrong)), [`${file} line 6: This was wrong before, so it holds nothing up: ${wrong}`])
  })
  test('and it excuses no new one in a file of another kind with the same name', () => {
    const partner = 'security-guardrails/partners/bank.yaml', cut = (/** @type {string} */ text) => text.replace(/^apiVersion.*\n/, ''), files = { ...main, [partner]: cut(company[partner]) }
    const team = cut(company['company-org/teams/merchants.yaml'].replace('name: merchants', 'name: bank'))
    assert.deepEqual(said(checkChange(files, { ...files, [partner]: company[partner], 'company-org/teams/bank.yaml': team }, { today })).problems, ['company-org/teams/bank.yaml line 1: apiVersion is missing. Write pavedroads.dev/v1.'])
  })
  test('a file that the change takes away is gone', () => {
    const files = main, mine = Object.fromEntries(Object.entries(files).filter(([file]) => file.startsWith('company-org/') && file !== 'company-org/teams/settlement.yaml'))
    assert.ok(said(checkRepository(files, 'company-org', mine, { today })).problems.includes('product-api-payouts/app.yaml line 4: There is no team settlement.'))
  })
  test('two files for one app are one too many', () => {
    const files = main
    for (const second of ['payments', 'product-web-payments']) {
      const { problems } = said(checkChange(files, { ...files, [`${second}/app.yaml`]: own.payments }, { today }))
      assert.ok(problems.some(problem => /lives in (product-api-payments|one repository)/.test(problem)), problems.join('\n'))
    }
  })
  test('a repository that is called like an app of our own words takes nothing else away', () => {
    const { problems } = said(checkRepository(main, 'product-api-org', { 'product-api-org/app.yaml': letters.replace('name: practice-letters', 'name: org') }, { today }))
    assert.deepEqual(problems, ['product-api-org/app.yaml line 3: org is taken: it is a word or a repository of ours.', 'product-api-org/app.yaml line 4: company-org does not know org. Use pave app create.'])
  })
})

test('whoever mends a list that nobody could read is not asked for the lines that seem to be new', () => {
  const files = main, broken = { ...files, [list]: files[list].replace('product-api-payments:', '\tproduct-api-payments:') }
  assert.deepEqual(said(checkChange(broken, files, { today })).problems, [])
})

test('The file in product-api-payments says payments', () => {
  for (const [file, text] of Object.entries(company)) {
    const place = kindOfPlace(file)
    if (place?.kind !== 'App') continue
    assert.match(file, /^product-(api|web)-/)
    assert.equal(place.name, appOf(file.split('/')[0]))
    assert.ok(text.includes(`\nname: ${place.name}\n`), file)
    assert.doesNotMatch(text, /\b(product|app)-(api|web)-/, 'calls and openTo go by the name of the app')
  }
  assert.deepEqual(said(checkCompany(company, { today })), none)
})

test('a cell in a folder called after the repository belongs into the folder of its app', () => {
  const { 'platform-deployments/apps/refunds/production.yaml': cell, ...others } = company
  const lies = (/** @type {string} */ folder) => said(checkChange(company, { ...others, [`platform-deployments/apps/${folder}/production.yaml`]: cell }, { today })).problems
  assert.deepEqual(lies('refunds'), [])
  assert.deepEqual(lies('product-api-refunds'), ['platform-deployments/apps/product-api-refunds/production.yaml line 3: app: product-api-refunds is the repository, and a cell lies in the folder of its app. Move this file to apps/refunds.'])
  assert.deepEqual(lies('payouts'), ['platform-deployments/apps/payouts/production.yaml line 3: app: this file lies in the folder of payouts. Write payouts.'])
})
