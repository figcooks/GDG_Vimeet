import { createContext, useContext } from 'react';
export const Context = createContext(null);
export const useWorkspace = () => useContext(Context);
export const views = {
  overview: ['Overview', 'grid'],
  tasks: ['My tasks', 'check'],
  projects: ['Projects', 'code'],
  requests: ['Requests', 'flag'],
  knowledge: ['Knowledge base', 'book'],
  team: ['Team', 'users'],
  activity: ['Activity', 'clock'],
  inbox: ['Notifications', 'mail'],
};
export const statuses = [
  'Draft',
  'Assigned',
  'Accepted',
  'In progress',
  'Submitted',
  'Under review',
  'Approved',
  'Completed',
  'Declined',
  'Withdrawn',
];
export const closed = (t) => ['Completed', 'Withdrawn'].includes(t.status);
export const review = (t) => ['Submitted', 'Under review'].includes(t.status);
export const canReview = (t, d) => d.lead && review(t) && t.owner !== d.actor.id;
export const overdue = (t, d) => !closed(t) && t.due < d.today;
export const queue = (t, d) =>
  d.lead
    ? canReview(t, d) ||
      ['Declined', 'Draft', 'Approved'].includes(t.status) ||
      overdue(t, d) ||
      (t.owner === d.actor.id && (t.revision || t.status === 'Assigned'))
    : t.revision || t.status === 'Assigned';
export function nextStep(t, d) {
  if (d.actor.id === t.owner) {
    const step = {
      Assigned: 'Respond',
      Accepted: 'Start work',
      'In progress': t.revision ? 'Revise' : 'Submit',
    };
    if (step[t.status]) return step[t.status];
  }
  if (d.lead) {
    if (canReview(t, d)) return 'Review v' + t.submissions;
    if (t.status === 'Approved') return 'Complete';
    if (t.status === 'Declined') return 'Reassign';
    if (t.status === 'Draft') return 'Assign';
  }
  return 'Open';
}
export const taskSort = (a, b) => a.due.localeCompare(b.due);
export const shortDate = (value) =>
  new Date(value + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
export const timestamp = (value, zone) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: zone,
  });
export function address(params) {
  return '?' + new URLSearchParams(params);
}
export async function api(route = '', body) {
  const response = await fetch(
    '/api/workspace' + route,
    body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { cache: 'no-store' },
  );
  const json = await response.json();
  if (!response.ok) throw Object.assign(new Error(json.error), { status: response.status });
  return json;
}
