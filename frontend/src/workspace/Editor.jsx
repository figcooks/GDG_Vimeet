import { useLayoutEffect, useRef, useState } from 'react';
import Icon from '../components/ui/Icon';
import { useWorkspace } from './model';
import { Field } from './Shared';

const labels = {
  archive: 'Archive project',
  evaluate: 'Save evaluation',
  accept: 'Accept task',
  assign: 'Assign task',
  decline: 'Decline task',
  start: 'Start work',
  submit: 'Submit for review',
  review: 'Start review',
  approve: 'Approve deliverable',
  revise: 'Request changes',
  complete: 'Complete task',
  reassign: 'Reassign task',
  withdraw: 'Withdraw task',
};
function Inputs({ kind, row: r, request, projectId }) {
  const { data: d } = useWorkspace();
  const [test, setTest] = useState('Not recorded');
  const options = d.options;
  const people = d.people.map((p) => [p.id, p.name + ' · ' + p.role]);
  const projects = d.projects.filter((p) => !p.archived).map((p) => [p.id, p.title]);
  const priority = (
    <Field
      label="Priority"
      name="priority"
      options={options.priority}
      value={r.priority || request?.priority}
    />
  );
  const owner = (
    <Field
      label="Owner"
      name="owner"
      options={people}
      value={r.owner || (kind === 'task' ? d.people.find((p) => p.role === 'Member')?.id : d.actor.id)}
    />
  );
  const title = <Field label="Title" name="title" maxLength={180} value={r.title || request?.title} />;
  const due = <Field label="Due date" name="due" type="date" value={r.due} />;
  if (kind === 'project')
    return (
      <>
        {title}
        <Field area label="Objective" name="objective" value={r.objective} />
        <div className="ws-pair">
          {owner}
          {priority}
          {due}
        </div>
        <fieldset>
          <legend>Contributors</legend>
          {d.people.map((p) => (
            <label className="ws-check" key={p.id}>
              <input
                name="contributors"
                value={p.id}
                type="checkbox"
                defaultChecked={r.contributors?.includes(p.id)}
              />
              {p.name}
            </label>
          ))}
        </fieldset>
        <Field
          label="GitHub repository (optional)"
          type="url"
          name="repository"
          value={r.repository}
          required={false}
        />
        <Field
          label="Documentation URL (optional)"
          type="url"
          name="documentation"
          value={r.documentation}
          required={false}
        />
      </>
    );
  if (kind === 'task')
    return (
      <>
        {title}
        <Field name="projectId" label="Project" options={projects} value={projectId} />
        <div className="ws-pair">
          {owner}
          <Field label="Category" name="category" options={options.category} />
          {priority}
          {due}
        </div>
        <Field name="brief" area label="Brief" value={request?.brief} />
        <Field name="criteria" area label="Acceptance criteria" />
        <Field
          name="reference"
          type="url"
          label="Reference URL (optional)"
          required={false}
          value={request?.issue}
        />
        <label className="ws-check">
          <input type="checkbox" name="testsRequired" defaultChecked />
          Require passing manual tests
        </label>
        <label className="ws-check">
          <input type="checkbox" name="assign" defaultChecked />
          Assign now
        </label>
      </>
    );
  if (kind === 'request')
    return (
      <>
        {title}
        <Field name="type" label="Request type" options={options.type} />
        <Field name="brief" area label="Details" />
        <Field label="GitHub issue URL (optional)" type="url" name="issue" required={false} />
      </>
    );
  if (kind === 'evaluate')
    return (
      <>
        {priority}
        <Field name="evaluation" area label="Evaluation" value={r.evaluation} />
      </>
    );
  if (kind === 'resource')
    return (
      <>
        {title}
        {owner}
        <Field label="Topic" name="topic" options={options.topic} value={r.topic} />
        <Field label="Tags" name="tags" maxLength={200} value={r.tags} />
        <Field label="Resource URL" type="url" name="url" value={r.url} />
      </>
    );
  if (kind === 'submit')
    return (
      <>
        <Field name="notes" area label="Delivery notes" />
        <Field name="evidenceType" label="Evidence type" options={options.evidenceType} />
        <Field name="evidence" type="url" label="Evidence URL" placeholder="https://" />
        <Field
          name="test"
          label="Manual test result"
          options={options.test}
          onChange={(e) => setTest(e.target.value)}
        />
        {test !== 'Not recorded' && <Field name="testNotes" area label="Manual test details" />}
        <small>
          {r.testsRequired ? 'Approval requires a passing manual test. ' : ''}Links are saved as
          references. GitHub and CI results are not checked.
        </small>
      </>
    );
  if (kind === 'reassign') return owner;
  if (['revise', 'decline', 'approve'].includes(kind))
    return (
      <>
        {kind === 'approve' && (
          <p>
            Approve version {r.submissions} for the chapter. This records acceptance only. GitHub and
            deployments are separate.
          </p>
        )}
        <Field
          area
          name="reason"
          label={
            kind === 'approve'
              ? 'Review note (optional)'
              : kind === 'revise'
                ? 'Revision feedback'
                : 'Decline reason'
          }
          required={kind !== 'approve'}
        />
      </>
    );
  return (
    <p>
      {
        {
          archive: 'Archived projects stay readable. Finish all open tasks first.',
          withdraw: 'Withdraw this assignment from active work?',
          complete: 'Record this approved task as completed?',
          review: 'Begin chapter review of version ' + r.submissions + '?',
          assign: 'Send this assignment to its owner?',
          accept: 'Accept responsibility for this assignment?',
          start: 'Move this assignment to In progress?',
        }[kind]
      }
    </p>
  );
}

export default function Editor({ kind, row = {}, request, projectId }) {
  const { edit, save, busy, go, refresh, data } = useWorkspace();
  const dialog = useRef();
  const [error, setError] = useState(null);
  const heading = labels[kind] || (request ? 'Convert to task' : (row.id ? 'Edit ' : 'New ') + kind);
  const label =
    labels[kind] || (request ? 'Convert to task' : row.id ? 'Save changes' : 'Create ' + kind);
  const noProject = kind === 'task' && !data.projects.some((p) => !p.archived);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  function close() {
    if (!busy) edit(null);
  }
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const fields = Object.fromEntries(form);
    let route = '/' + kind;
    if (row.id) {
      fields.version = row.version;
      fields.submissionId = row.latestId;
      if (['project', 'resource'].includes(kind)) route += '/' + row.id + '/edit';
      else
        route =
          '/' +
          (kind === 'evaluate' ? 'request' : kind === 'archive' ? 'project' : 'task') +
          '/' +
          row.id +
          '/' +
          kind;
    }
    if (kind === 'project') fields.contributors = form.getAll('contributors');
    if (kind === 'task') {
      fields.assign = form.has('assign');
      fields.testsRequired = form.has('testsRequired');
      if (request) {
        route = '/request/' + request.id + '/convert';
        fields.version = request.version;
      }
    }
    setError(null);
    try {
      await save(route, fields, (result) => {
        if (kind === 'task') go({ view: 'tasks', task: result.id });
        if (kind === 'project') go({ view: 'projects', project: result.id });
      });
    } catch (err) {
      setError(err);
    }
  }
  return (
    <dialog
      aria-labelledby="ws-editor-title"
      className="ws-editor"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <form onSubmit={submit}>
        <div className="ws-line">
          <h2 id="ws-editor-title">{heading}</h2>
          <button type="button" onClick={close} aria-label="Close dialog" disabled={busy}>
            <Icon name="close" />
          </button>
        </div>
        <div className="ws-form">
          {row.id && <strong>{row.title}</strong>}
          {noProject ? (
            <p>Create an active project before adding a task.</p>
          ) : (
            <Inputs {...{ kind, row, request, projectId }} />
          )}
        </div>
        <footer>
          {error && (
            <div role="alert" className="ws-error">
              {error.message}{' '}
              {error.status === 409 && (
                <button
                  type="button"
                  onClick={() => {
                    refresh();
                    close();
                  }}
                >
                  Reload
                </button>
              )}
            </div>
          )}
          <div className="ws-actions">
            <button type="button" onClick={close} disabled={busy}>
              Cancel
            </button>
            {noProject ? (
              <button type="button" className="ws-primary" onClick={() => edit({ kind: 'project' })}>
                New project
              </button>
            ) : (
              <button className="ws-primary" disabled={busy}>
                {busy ? 'Saving…' : label}
              </button>
            )}
          </div>
        </footer>
      </form>
    </dialog>
  );
}
