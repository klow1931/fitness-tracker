const assert = require('node:assert/strict');
const { assess } = require('../scripts/check-codeql-extraction');
function report() {
  return { version: '2.1.0', runs: [{ tool: { driver: { name: 'CodeQL' } },
    invocations: [{ executionSuccessful: true, toolExecutionNotifications: [] }],
    properties: { metricResults: [{ ruleId: 'java/summary/lines-of-code-java', value: 126 }] }, results: [] }] };
}
assert.deepEqual(assess(report()), { javaLines: 126 });
// Reproduce a green scanner invocation with unusable Android type extraction.
const partial = report();
partial.runs[0].invocations[0].toolExecutionNotifications.push({ level: 'error', message: { text: 'Frontend errors in MainActivity.java' } });
assert.throws(() => assess(partial), /Java extraction incomplete.*MainActivity/);
const failed = report(); failed.runs[0].invocations[0].executionSuccessful = false;
assert.throws(() => assess(failed), /execution did not succeed/);
for (const value of [0, -1, null, '126']) {
  const empty = report(); empty.runs[0].properties.metricResults[0].value = value;
  assert.throws(() => assess(empty), /No extracted Java source/);
}
const absent = report(); delete absent.runs[0].properties;
assert.throws(() => assess(absent), /No extracted Java source/);
for (const invalid of [{}, { version: '2.1.0', runs: [] }, { version: '2.1.0', runs: [{}] }])
  assert.throws(() => assess(invalid), /Missing/);
const warning = report();
warning.runs[0].invocations[0].toolExecutionNotifications.push({ level: 'warning', message: { text: 'Diagnostic warning retained' } });
warning.runs[0].results.push({ ruleId: 'java/synthetic-security-finding', level: 'error' });
const before = JSON.stringify(warning);
assert.deepEqual(assess(warning), { javaLines: 126 });
assert.equal(JSON.stringify(warning), before, 'Extraction assessment must not filter findings or diagnostics');
console.log('Native SARIF rejects partial/failed/empty extraction while retaining findings and warnings');
