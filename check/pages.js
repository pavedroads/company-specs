// The page for people that explains a kind of file. The public site shows the folder contracts/ under /schemas/.
import { kinds, pageOf } from '../words.js'

/** @type {Record<string, string>} */
const lists = {
  accounts: 'company-org-lists', 'strong-accounts': 'company-org-lists', guests: 'company-org-lists', rota: 'company-org-lists', repositories: 'company-org-lists',
  'build-versions': 'security-guardrails-lists', blocked: 'security-guardrails-lists', versions: 'platform-archetypes-lists', 'stand-in': 'app-file'
}
/** @param {string | undefined} kind */
export const contractOf = kind => {
  const contract = kind && (/** @type {Record<string, string>} */ (kinds)[kind] ?? lists[kind])
  return contract && pageOf.contract(contract)
}
