// Fails when a measured journey exceeds its budget.
//
//   node scripts/perf/measure-server.mjs http://127.0.0.1:3150 7 test-results/perf-current.json
//   node scripts/perf/check-budgets.mjs test-results/perf-current.json
import { readFileSync } from 'node:fs'
import { budgetViolations } from './budgets.mjs'

const file = process.argv[2] ?? 'test-results/perf-current.json'
const violations = budgetViolations(JSON.parse(readFileSync(file, 'utf8')))
if (violations.length) {
  console.error(`${violations.length} performance budget(s) exceeded:`)
  for (const violation of violations) console.error(`  ${violation}`)
  process.exitCode = 1
} else console.log(`All performance budgets met (${file}).`)
