(() => {
  'use strict';
  const form = document.getElementById('demo-form');
  const fieldset = document.getElementById('sample-effort');
  const result = document.getElementById('demo-result');
  const title = document.getElementById('result-title');
  const evidence = document.getElementById('result-evidence');
  const reason = document.getElementById('result-reason');
  const options = Object.freeze({
    7: ['Keep the planned 185 lb', 'The sample set was easier than planned. One easier set is not enough evidence to raise the load. Log another comparable set before considering an increase.'],
    8: ['Keep the planned 185 lb', 'You hit the prescribed reps at the target effort. Keep the plan for now and compare your next bench session.'],
    9: ['Review the next load before increasing', 'The set felt harder than the target even though you hit all five reps. Don’t increase based on this set. Compare another similar session and review the plan if the pattern repeats.'],
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const selected = new FormData(form).get('effort');
    if (!Object.hasOwn(options, selected)) return;
    const [recommendation, explanation] = options[selected];
    title.textContent = recommendation;
    evidence.textContent = 'Logged: 185 lb × 5 at ' + selected + '/10 effort · target: 8/10';
    reason.textContent = explanation;
    result.hidden = false;
    title.focus();
  });
  fieldset.disabled = false;
  document.getElementById('demo-fallback').hidden = true;
})();
