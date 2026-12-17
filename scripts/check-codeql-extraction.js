'use strict';
// A successful scanner process can still report incomplete native extraction.
function assess(report) {
  if (report?.version !== '2.1.0' || !Array.isArray(report.runs) || !report.runs.length)
    throw Error('Missing usable Java SARIF runs');
  let lines = 0;
  const errors = [];
  for (const run of report.runs) {
    if (run.tool?.driver?.name !== 'CodeQL' || !Array.isArray(run.invocations) || !run.invocations.length)
      throw Error('Missing CodeQL execution evidence');
    for (const invocation of run.invocations) {
      if (invocation.executionSuccessful !== true) errors.push('Scanner execution did not succeed');
      for (const notice of invocation.toolExecutionNotifications || []) {
        if (notice.level === 'error') errors.push(notice.message?.text || 'Native extraction error');
      }
    }
    for (const metric of run.properties?.metricResults || []) {
      if (metric.ruleId === 'java/summary/lines-of-code-java' && Number.isFinite(metric.value) && metric.value > 0)
        lines += metric.value;
    }
  }
  if (errors.length) throw Error('Java extraction incomplete: ' + errors.join('; '));
  if (!lines) throw Error('No extracted Java source lines reported');
  return { javaLines: lines };
}
if (require.main === module) {
  try {
    const report = JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8'));
    console.log('Java extraction evidence passed: ' + assess(report).javaLines + ' source lines; inspect security findings separately.');
  } catch (error) {
    console.error(error.message); process.exitCode = 1;
  }
}
module.exports = { assess };
