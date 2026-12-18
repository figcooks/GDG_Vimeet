import { Link } from 'react-router-dom';
import Icon from '../components/ui/Icon';
import { useWorkspace, address, overdue, shortDate, timestamp, nextStep, taskSort } from './model';

export function Field({ label, name, options, area, value, controlled, required = true, ...props }) {
  const common = {
    name,
    required,
    ...(controlled === undefined ? { defaultValue: value } : { value: controlled }),
    ...props,
  };
  return (
    <label className="ws-field">
      {label}
      {options ? (
        <select {...common}>
          {options.map((o) =>
            Array.isArray(o) ? (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ) : (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      ) : area ? (
        <textarea rows={3} maxLength={3000} {...common} />
      ) : (
        <input {...common} />
      )}
    </label>
  );
}
export function Out({ url, children }) {
  return url ? (
    <a className="ws-link" href={url} rel="noopener noreferrer" target="_blank">
      {children}
      <Icon name="external" />
    </a>
  ) : null;
}
export function Heading({ children, action, open }) {
  return (
    <header className="ws-line">
      <h1 tabIndex={-1}>{children}</h1>
      {action && (
        <button className="ws-primary" onClick={open}>
          <Icon name="plus" />
          {action}
        </button>
      )}
    </header>
  );
}
export function Section({ title, link, children }) {
  return (
    <section className="ws-section">
      <div className="ws-line">
        <h2>{title}</h2>
        {link}
      </div>
      {children}
    </section>
  );
}
export function Status({ task: t }) {
  const label = t.revision ? 'Revision requested' : t.status;
  const tone =
    {
      Approved: 'good',
      Completed: 'good',
      'In progress': 'blue',
      Submitted: 'amber',
      'Under review': 'amber',
      'Revision requested': 'amber',
      Declined: 'red',
    }[label] || 'neutral';
  return <span className={'ws-status ws-' + tone}>{label}</span>;
}
export function Due({ task: t }) {
  const { data } = useWorkspace();
  const late = overdue(t, data);
  return (
    <time dateTime={t.due} title={t.due} className={late ? 'ws-late' : ''}>
      {late && <span>Overdue </span>}
      {t.due === data.today ? 'Today' : shortDate(t.due)}
    </time>
  );
}
export function TaskRows({
  tasks,
  empty = 'No matching tasks. Try changing the filters.',
  compact = false,
  columns = false,
}) {
  const { data, person, project, params } = useWorkspace();
  return tasks.length ? (
    <>
      {columns && (
        <div className="ws-task ws-labels" aria-hidden="true">
          <span>{data.lead ? 'Task, project and owner' : 'Task and project'}</span>
          <span>Due</span>
          <span>Status</span>
          <span>Next step</span>
        </div>
      )}
      <ul>
        {tasks.map((t) => (
          <li key={t.id}>
            <Link
              className={'ws-task' + (compact ? ' ws-compact' : '')}
              to={address({ ...params, task: t.id })}
              state={{ fromList: true }}
            >
              <span className="ws-title">
                <strong>{t.title}</strong>
                <small>
                  {project(t.projectId)}
                  {data.lead ? ' · ' + person(t.owner) : ''}
                </small>
              </span>
              <Due task={t} />
              {!compact && <Status task={t} />}
              <span className="ws-next">
                {nextStep(t, data)} <Icon name="chevron-right" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  ) : (
    <p className="ws-empty">{empty}</p>
  );
}
export function Activity({ events }) {
  const { data, person, params } = useWorkspace();
  return events.length ? (
    <ul>
      {events.map((e) => {
        const task = data.tasks.find((t) => t.id === e.taskId);
        return (
          <li key={e.id}>
            <Link
              to={address({ ...params, task: e.taskId })}
              state={{ fromList: true }}
              className="ws-entry"
            >
              <span>
                <strong>
                  {e.event} · {person(e.actor)}
                </strong>
                <small>{task.title}</small>
              </span>
              <small>{timestamp(e.at, data.zone)}</small>
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="ws-empty">Task changes will appear here.</p>
  );
}
export function ProjectsList({ rows }) {
  const { data, person } = useWorkspace();
  return rows.length ? (
    <ul>
      {rows.map((p) => {
        const tasks = data.tasks.filter((t) => t.projectId === p.id && t.status !== 'Withdrawn');
        const done = tasks.filter((t) => t.status === 'Completed').length;
        return (
          <li key={p.id}>
            <Link className="ws-entry" to={address({ view: 'projects', project: p.id })}>
              <span>
                <strong>{p.title}</strong>
                <small>
                  {person(p.owner)} · {p.priority} priority · Due {shortDate(p.due)}
                </small>
              </span>
              <span className="ws-progress">
                {done} of {tasks.length} {data.lead ? '' : 'personal '}tasks complete
                <progress max={tasks.length || 1} value={done} aria-label={p.title + ' completion'} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="ws-empty">
      {data.lead ? 'No projects here. Create a project to organize work.' : 'No projects to show yet.'}
    </p>
  );
}
export function Deadlines() {
  const { data, params } = useWorkspace();
  const rows = data.tasks
    .filter(
      (t) => !['Completed', 'Withdrawn', 'Draft', 'Declined'].includes(t.status) && t.due >= data.today,
    )
    .sort(taskSort)
    .slice(0, 4);
  return (
    <Section title="Upcoming deadlines" link={<Link to="?view=tasks&deadline=Upcoming">View all</Link>}>
      {rows.length ? (
        <ul>
          {rows.map((t) => (
            <li key={t.id}>
              <Link
                className="ws-deadline"
                to={address({ ...params, task: t.id })}
                state={{ fromList: true }}
              >
                <span>
                  <small>{shortDate(t.due).split(' ')[1]}</small>
                  {shortDate(t.due).split(' ')[0]}
                </span>
                <span>
                  <strong>{t.title}</strong>
                  <small>{t.due === data.today ? 'Due today' : t.category}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ws-empty">No upcoming deadlines.</p>
      )}
    </Section>
  );
}
