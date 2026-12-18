class WorkspaceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function check(ok, status = 400, message = 'Check your entries.') {
  if (!ok) throw new WorkspaceError(status, message);
}
function text(value, label, max = 3000) {
  check(
    typeof value === 'string' && value.trim() && value.trim().length <= max,
    400,
    `Enter ${label} (up to ${max} characters).`,
  );
  return value.trim();
}
function choice(value, allowed, label) {
  check(allowed.includes(value), 400, 'Choose a valid ' + label + '.');
  return value;
}
function date(value) {
  check(
    typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
    400,
    'Choose a valid date.',
  );
  return value;
}
function link(value, kind) {
  const raw = text(value, 'an HTTPS link', 2048);
  let url;
  try {
    url = new URL(raw);
  } catch {
    check(false, 400, 'Enter a valid HTTPS link.');
  }
  check(
    /^https:\/\//i.test(raw) &&
      !/[\s\\]/.test(raw) &&
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      url.hostname.includes('.'),
    400,
    'Use an HTTPS link without credentials.',
  );
  if (['Pull request', 'Issue', 'Repository'].includes(kind)) {
    const suffix = { 'Pull request': 'pull/[1-9]\\d*', Issue: 'issues/[1-9]\\d*', Repository: '' }[kind];
    check(
      url.host === 'github.com' &&
        new RegExp('^/[\\w.-]+/[\\w.-]+' + (suffix ? '/' + suffix : '') + '/?$').test(url.pathname),
      400,
      'Enter a GitHub ' + kind.toLowerCase() + ' URL.',
    );
  }
  return url.href;
}
const options = {
  priority: ['Normal', 'High', 'Low', 'Urgent'],
  category: [
    'Frontend',
    'Backend',
    'Database',
    'Testing',
    'Documentation',
    'Maintenance',
    'Workshop preparation',
    'Research',
    'General',
  ],
  topic: [
    'Onboarding',
    'Local setup',
    'API',
    'Database',
    'Standards',
    'Troubleshooting',
    'Workshops',
    'Handover',
  ],
  type: ['Requirement', 'Workshop', 'Maintenance', 'Bug'],
  evidenceType: ['Testing evidence', 'Pull request', 'Issue', 'Document', 'Workshop resource'],
  test: ['Not recorded', 'Passed', 'Failed'],
};
module.exports = { check, text, date, choice, link, options, WorkspaceError };
