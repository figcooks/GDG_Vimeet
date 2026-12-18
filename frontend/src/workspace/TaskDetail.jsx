import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useWorkspace, address, timestamp, review } from './model';
import { Section, Heading, Status, Due, Out } from './Shared';

function Decision({ task: t, latest }) {
  const { data: d, edit, save, busy, refresh } = useWorkspace();
  const [error, setError] = useState('');
  async function advance(command) {
    setError('');
    try {
      await save('/task/' + t.id + '/' + command, { version: t.version, submissionId: t.latestId });
    } catch (err) {
      setError(err.message);
    }
  }
  function direct(command, label) {
    return (
      <>
        <button disabled={busy} className="ws-primary" onClick={() => advance(command)}>
          {busy ? 'Saving…' : label}
        </button>
        {error && (
          <p role="alert" className="ws-error">
            {error} <button onClick={refresh}>Reload</button>
          </p>
        )}
      </>
    );
  }
  const mine = d.actor.id === t.owner;
  const open = (kind) => edit({ kind, row: t });
  const selfReview = mine && review(t);
  const blocked = latest && (latest.test === 'Failed' || (t.testsRequired && latest.test !== 'Passed'));
  const action = (kind, label, secondary = false, disabled = false) => (
    <button disabled={disabled} className={secondary ? '' : 'ws-primary'} onClick={() => open(kind)}>
      {label}
    </button>
  );
  if (mine && t.status === 'Assigned')
    return (
      <div className="ws-actions">
        {action('accept', 'Accept task')}
        {action('decline', 'Decline', true)}
      </div>
    );
  if (mine && t.status === 'Accepted') return direct('start', 'Start work');
  if (mine && t.status === 'In progress')
    return action('submit', latest ? 'Resubmit work' : 'Submit work');
  if (selfReview) return <p>Another lead must review your submission.</p>;
  if (!d.lead)
    return review(t) ? (
      <p>Waiting for a leadership review.</p>
    ) : t.status === 'Approved' ? (
      <p>Approved. A lead can now complete this task.</p>
    ) : null;
  if (t.status === 'Declined')
    return (
      <div className="ws-actions">
        {action('reassign', 'Reassign')}
        {action('withdraw', 'Withdraw', true)}
      </div>
    );
  if (t.status === 'Draft') return action('assign', 'Assign task');
  if (t.status === 'Submitted') return direct('review', 'Start review');
  if (t.status === 'Under review')
    return (
      <>
        {blocked && (
          <p className="ws-error">Approval requires a passing manual test. Request updated evidence.</p>
        )}
        <div className="ws-actions">
          {action('approve', 'Approve deliverable', false, blocked)}
          {action('revise', 'Request changes', true)}
        </div>
      </>
    );
  if (t.status === 'Approved') return action('complete', 'Complete task');
  if (t.status === 'Assigned') return <p>Waiting for the owner to accept.</p>;
  if (t.status === 'Accepted') return <p>The owner can now start work.</p>;
  if (t.status === 'In progress') return <p>Waiting for the owner to submit work.</p>;
  if (t.status === 'Withdrawn') return <p>This assignment was withdrawn.</p>;
  return null;
}
function Evidence({ submission: s }) {
  const { data: d, person } = useWorkspace();
  const feedback = d.reviews.find((r) => r.submissionId === s.id);
  return (
    <div className="ws-body">
      <strong>
        Version {s.number} · {person(s.actor)}
      </strong>
      <small>{timestamp(s.at, d.zone)}</small>
      <p>{s.notes}</p>
      <Out url={s.evidence}>
        {s.evidenceType === 'Pull request'
          ? 'Open PR on GitHub'
          : 'Open ' + s.evidenceType.toLowerCase()}
      </Out>
      <p className={s.test === 'Failed' ? 'ws-late' : ''}>
        Manual test · {s.test}
        {s.testNotes && ' — ' + s.testNotes}
      </p>
      <small>No external checks performed.</small>
      {feedback && (
        <div className="ws-feedback">
          <strong>
            {feedback.decision} · {person(feedback.actor)}
          </strong>
          <p>{feedback.reason}</p>
        </div>
      )}
    </div>
  );
}
export default function TaskDetail() {
  const { data: d, person, params, project } = useWorkspace();
  const navigate = useNavigate();
  const { state } = useLocation();
  const t = d.tasks.find((row) => row.id === params.task);
  const query = { ...params };
  delete query.task;
  const back = state?.fromList ? (
    <button onClick={() => navigate(-1)}>Back to list</button>
  ) : (
    <Link to={address(query)}>Back to list</Link>
  );
  if (!t)
    return (
      <>
        {back}
        <p role="alert" className="ws-error">
          Access denied or task unavailable.
        </p>
      </>
    );
  const versions = d.submissions.filter((s) => s.taskId === t.id).sort((a, b) => b.number - a.number);
  const events = d.events.filter((e) => e.taskId === t.id);
  const latest = versions[0];
  return (
    <>
      {back}
      <Heading>{t.title}</Heading>
      <div className="ws-meta">
        <Status task={t} />
        <span>{person(t.owner)}</span>
        <Due task={t} />
        <span>{t.priority} priority</span>
        <span>{t.category}</span>
        <Link to={address({ view: 'projects', project: t.projectId })}>{project(t.projectId)}</Link>
      </div>
      <div className="ws-detail">
        <Section title="Brief">
          <div className="ws-body">
            <p>{t.brief}</p>
            <h3>Acceptance criteria</h3>
            <p>{t.criteria}</p>
            <small>{t.testsRequired ? 'Passing manual tests required' : 'Test record optional'}</small>
            <Out url={t.reference}>Open reference</Out>
            {t.requestId && d.requests.some((r) => r.id === t.requestId) && (
              <Link className="ws-link" to="?view=requests">
                From request · {d.requests.find((r) => r.id === t.requestId).title}
              </Link>
            )}
          </div>
        </Section>
        <Section title={latest ? 'Latest submission' : 'Assignment'}>
          {latest && <Evidence submission={latest} />}
          <div className="ws-body">
            {t.status === 'Declined' && <p>Decline reason · {events[0].reason}</p>}
            {t.status === 'Completed' && <p>Chapter review complete.</p>}
            <Decision task={t} latest={latest} />
          </div>
        </Section>
      </div>
      {versions.length > 1 && (
        <Section title="Previous submissions">
          {versions.slice(1).map((s) => (
            <details key={s.id}>
              <summary>
                Version {s.number} · {timestamp(s.at, d.zone)}
              </summary>
              <Evidence submission={s} />
            </details>
          ))}
        </Section>
      )}
      <Section title={'History · ' + d.zone}>
        {events.map((e) => (
          <div key={e.id} className="ws-entry">
            <span>
              <strong>
                {e.from && e.from + ' → '}
                {e.to}
              </strong>
              <small>
                {person(e.actor)} · Assigned to {person(e.owner)} · Change {e.version}
              </small>
              {e.reason && <p>{e.reason}</p>}
            </span>
            <small>{timestamp(e.at, d.zone)}</small>
          </div>
        ))}
      </Section>
    </>
  );
}
