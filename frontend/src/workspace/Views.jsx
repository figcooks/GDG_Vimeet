import { useState } from 'react';
import Icon from '../components/ui/Icon';
import { Link } from 'react-router-dom';
import { Activity, Deadlines, Field, Heading, Out, ProjectsList, Section, TaskRows } from './Shared';
import {
  address,
  closed,
  overdue,
  queue,
  canReview,
  shortDate,
  statuses,
  taskSort,
  projectMatches,
  projectProgress,
  taskPreset,
  recentCompletions,
  timestamp,
  useWorkspace,
} from './model';

function QuickFilters({ label, values, current, choose }) {
  return (
    <div role="group" aria-label={label} className="ws-quick">
      {values.map((value) => (
        <button key={value} aria-pressed={current === value} onClick={() => choose(value)}>
          {value}
        </button>
      ))}
    </div>
  );
}

export function Overview() {
  const { data: d, edit } = useWorkspace();
  const tasks = d.tasks;
  const decisions = tasks.filter((t) => (d.lead ? canReview(t, d) : queue(t, d))).sort(taskSort);
  const followUp = tasks
    .filter(
      (t) =>
        !decisions.includes(t) &&
        !closed(t) &&
        ((d.lead && queue(t, d)) ||
          (t.owner === d.actor.id && ['Accepted', 'In progress'].includes(t.status))),
    )
    .sort(taskSort);
  const counts = [
    [
      d.lead ? 'For review' : 'Awaiting response',
      decisions,
      { status: d.lead ? 'Review queue' : 'Needs response' },
    ],
    ...(d.lead
      ? [['Declined', tasks.filter((t) => t.status === 'Declined'), { status: 'Declined' }]]
      : []),
    ['Overdue', tasks.filter((t) => overdue(t, d)), { deadline: 'Overdue' }],
    ['In progress', tasks.filter((t) => t.status === 'In progress'), { status: 'In progress' }],
    ['Completed', tasks.filter((t) => t.status === 'Completed'), { status: 'Completed' }],
  ];
  const projects = d.projects.filter((p) => !p.archived);
  const finished = recentCompletions(tasks, d.events);
  return (
    <>
      <Heading
        action={d.lead && (projects.length ? 'New task' : 'New project')}
        open={() => edit({ kind: projects.length ? 'task' : 'project' })}
      >
        {d.lead ? 'Team overview' : 'My overview'}
      </Heading>
      <div className="ws-counts">
        {counts.map(([label, rows, filters]) => (
          <Link key={label} to={address({ view: 'tasks', ...filters })}>
            {label} <b data-stat={label}>{rows.length}</b>
          </Link>
        ))}
      </div>
      <div className="ws-columns">
        <div className="ws-stack">
          {(decisions.length > 0 || !followUp.length) && (
            <Section
              title={d.lead ? 'Needs review' : 'Needs your response'}
              link={<Link to="?view=tasks">All tasks</Link>}
            >
              <TaskRows
                tasks={decisions}
                empty={
                  d.lead
                    ? 'No submissions waiting for your review.'
                    : 'No pending assignments or revisions. Check My tasks for ongoing work.'
                }
              />
            </Section>
          )}
          {followUp.length > 0 && (
            <Section
              title={d.lead ? 'Needs follow-up' : 'Continue working'}
              link={!decisions.length && <Link to="?view=tasks">All tasks</Link>}
            >
              <TaskRows tasks={followUp} />
            </Section>
          )}
          <Section title="Active projects" link={<Link to="?view=projects">View all</Link>}>
            <ProjectsList rows={projects.slice(0, 4)} />
          </Section>
          <Section
            title="Recently completed"
            link={<Link to="?view=tasks&status=Completed">View all</Link>}
          >
            <TaskRows tasks={finished.slice(0, 3)} compact empty="Completed work will appear here." />
          </Section>
        </div>
        <div className="ws-stack">
          <Deadlines />
          <Section title="Recent activity" link={<Link to="?view=activity">View all</Link>}>
            <Activity events={d.events.slice(0, 4)} />
          </Section>
        </div>
      </div>
    </>
  );
}
export function Tasks() {
  const { data: d, params: p, go, edit, person, project } = useWorkspace();
  const [expanded, setExpanded] = useState(false);
  const filters = ['deadline', 'projectId', 'owner', 'sort'].filter((key) => p[key]).length;
  const filter = (name) => ({
    name,
    required: false,
    controlled: p[name] || '',
    onChange: (e) => go({ ...p, [name]: e.target.value }, true),
  });
  const rows = d.tasks
    .filter((t) => {
      const search = [t.title, t.category, t.brief, person(t.owner), project(t.projectId)]
        .join(' ')
        .toLowerCase();
      return (
        search.includes((p.q || '').toLowerCase()) &&
        (!p.owner || p.owner === t.owner) &&
        (!p.projectId || p.projectId === t.projectId) &&
        (!p.status ||
          p.status === t.status ||
          (p.status === 'Review queue' && canReview(t, d)) ||
          (p.status === 'Needs response' && queue(t, d)) ||
          (p.status === 'Revision requested' && t.revision)) &&
        (!p.deadline ||
          (p.deadline === 'Overdue' && overdue(t, d)) ||
          (p.deadline === 'Upcoming' &&
            !closed(t) &&
            !['Draft', 'Declined'].includes(t.status) &&
            t.due >= d.today) ||
          (p.deadline === 'Next 7 days' && !closed(t) && t.due >= d.today && t.due <= d.weekEnd))
      );
    })
    .sort((a, b) => {
      if (p.sort === 'Title') return a.title.localeCompare(b.title);
      if (p.sort === 'Recently updated') return b.updatedAt.localeCompare(a.updatedAt);
      if (p.sort === 'Priority')
        return (
          ['Urgent', 'High', 'Normal', 'Low'].indexOf(a.priority) -
          ['Urgent', 'High', 'Normal', 'Low'].indexOf(b.priority)
        );
      return taskSort(a, b);
    });
  const active = d.projects.some((item) => !item.archived);
  const preset =
    p.status && p.deadline
      ? null
      : p.deadline || (p.status === 'Review queue' ? 'Needs review' : p.status) || 'All';
  return (
    <>
      <Heading
        action={d.lead && (active ? 'New task' : 'New project')}
        open={() => edit({ kind: active ? 'task' : 'project' })}
      >
        {d.lead ? 'Team tasks' : 'My tasks'}
      </Heading>
      <QuickFilters
        label="Task shortcuts"
        values={['All', ...(d.lead ? ['Needs review'] : []), 'Overdue', 'In progress', 'Completed']}
        current={preset}
        choose={(label) => go(taskPreset(p, label), true)}
      />
      <div className={'ws-filters' + (expanded ? ' ws-expanded' : '')}>
        <Field
          label="Search"
          name="q"
          type="search"
          placeholder="Task or category"
          required={false}
          controlled={p.q || ''}
          onChange={(e) => go({ ...p, q: e.target.value }, true)}
        />
        <Field
          label="Status"
          {...filter('status')}
          options={[
            ['', 'All statuses'],
            ...statuses,
            'Revision requested',
            d.lead ? 'Review queue' : 'Needs response',
          ]}
        />
        <button className="ws-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Fewer filters' : 'More filters'}
          {filters ? ' (' + filters + ')' : ''}
        </button>
        <div className="ws-extra">
          <Field
            label="Deadline"
            {...filter('deadline')}
            options={[['', 'Any date'], 'Overdue', 'Next 7 days', 'Upcoming']}
          />
          <Field
            label="Project"
            {...filter('projectId')}
            options={[['', 'All projects'], ...d.projects.map((item) => [item.id, item.title])]}
          />
          {d.lead && (
            <Field
              label="Owner"
              {...filter('owner')}
              options={[['', 'Everyone'], ...d.people.map((item) => [item.id, item.name])]}
            />
          )}
          <Field
            label="Sort by"
            {...filter('sort')}
            options={[['', 'Due date'], 'Priority', 'Title', 'Recently updated']}
          />
        </div>
        <button
          onClick={() => {
            setExpanded(false);
            go({ view: 'tasks' }, true);
          }}
        >
          Reset
        </button>
      </div>
      <Section title={rows.length + ' task' + (rows.length === 1 ? '' : 's')}>
        <TaskRows
          columns
          tasks={rows}
          empty={!d.tasks.length ? 'No assignments yet. New tasks will appear here.' : undefined}
        />
      </Section>
    </>
  );
}
export function Projects() {
  const { data: d, params, edit, person, go } = useWorkspace();
  const choices = ['All projects', 'Active', ...(d.lead ? ['Fully delivered'] : []), 'Archived'];
  const filter = choices.includes(params.state) ? params.state : choices[0];
  const rows = d.projects.filter((row) => projectMatches(row, d.tasks, filter));
  const p = d.projects.find((row) => row.id === params.project);
  if (params.project && !p)
    return (
      <p role="alert">
        Project unavailable. <Link to="?view=projects">All projects</Link>
      </p>
    );
  if (!p)
    return (
      <>
        <Heading action={d.lead && 'New project'} open={() => edit({ kind: 'project' })}>
          Projects
        </Heading>
        <QuickFilters
          label="Project status"
          values={choices}
          current={filter}
          choose={(state) => go({ view: 'projects', state }, true)}
        />
        <Section title={rows.length + ' project' + (rows.length === 1 ? '' : 's')}>
          <ProjectsList rows={rows} columns />
        </Section>
      </>
    );
  const tasks = d.tasks.filter((t) => t.projectId === p.id);
  return (
    <>
      <Link to={address({ view: 'projects', state: filter })}>Back to projects</Link>
      <Heading
        action={d.lead && !p.archived && 'New task'}
        open={() => edit({ kind: 'task', projectId: p.id })}
      >
        {p.title}
      </Heading>
      <Section title={p.archived ? 'Archived project' : 'Objective'}>
        <div className="ws-body">
          <p>{p.objective}</p>
          {d.lead && projectProgress(p, d.tasks).delivered && (
            <p>All tasks complete. This project remains active until a lead archives it.</p>
          )}
          <p>
            Owner · {person(p.owner)} &nbsp; / &nbsp; {p.priority} priority &nbsp; / &nbsp; Due{' '}
            {shortDate(p.due)}
          </p>
          <p>Contributors · {p.contributors.map(person).join(', ') || 'None'}</p>
          <div className="ws-actions">
            <Out url={p.repository}>GitHub repository</Out>
            <Out url={p.documentation}>Documentation</Out>
            {d.lead && !p.archived && (
              <>
                <button onClick={() => edit({ kind: 'project', row: p })}>Edit project</button>
                <button onClick={() => edit({ kind: 'archive', row: p })}>Archive project</button>
              </>
            )}
          </div>
        </div>
      </Section>
      <Section title={d.lead ? 'Project tasks' : 'My project tasks'}>
        <TaskRows tasks={tasks} empty="No tasks here yet." />
      </Section>
    </>
  );
}
export function Requests() {
  const { data, edit, person } = useWorkspace();
  function requestStatus(request) {
    const task = data.tasks.find((item) => item.id === request.taskId);
    if (task?.status === 'Completed' && request.type === 'Bug') return 'Resolved by team';
    if (task) return 'Task · ' + task.status;
    if (request.converted) return 'Converted';
    return request.evaluation ? 'Evaluated' : 'New';
  }
  return (
    <>
      <Heading action="New request" open={() => edit({ kind: 'request' })}>
        Requests
      </Heading>
      <Section title={data.lead ? 'Technical intake' : 'My requests'}>
        {!data.requests.length && (
          <p className="ws-empty">Create a request to report a bug or suggest work.</p>
        )}
        {data.requests.map((r) => (
          <article key={r.id} className="ws-body">
            <div className="ws-line">
              <h3>{r.title}</h3>
              <span>{requestStatus(r)}</span>
            </div>
            <small>
              {r.type} · {person(r.author)} · {r.priority} priority
            </small>
            <p>{r.brief}</p>
            {r.evaluation && <p>Evaluation · {r.evaluation}</p>}
            <div className="ws-actions">
              <Out url={r.issue}>Open GitHub issue</Out>
              {r.taskId ? (
                <Link to={address({ view: 'requests', task: r.taskId })}>Open task</Link>
              ) : (
                data.lead && (
                  <>
                    <button
                      className={!r.evaluation ? 'ws-primary' : ''}
                      onClick={() => edit({ kind: 'evaluate', row: r })}
                    >
                      {r.evaluation ? 'Edit evaluation' : 'Evaluate'}
                    </button>
                    {r.evaluation && (
                      <button className="ws-primary" onClick={() => edit({ kind: 'task', request: r })}>
                        Convert to task
                      </button>
                    )}
                  </>
                )
              )}
            </div>
          </article>
        ))}
      </Section>
    </>
  );
}
export function Knowledge() {
  const { data: d, edit, person, params, go } = useWorkspace();
  const topics = [...new Set(d.resources.map((r) => r.topic))].sort();
  const icons = {
    Onboarding: 'sprout',
    'Local setup': 'hammer',
    Database: 'grid',
    API: 'code',
    Standards: 'check',
    Troubleshooting: 'info',
    Workshops: 'users',
    Handover: 'book',
  };
  const rows = d.resources.filter(
    (r) =>
      (!params.topic || params.topic === r.topic) &&
      [r.topic, r.title, r.tags, person(r.owner)]
        .join(' ')
        .toLowerCase()
        .includes((params.q || '').toLowerCase()),
  );
  return (
    <>
      <Heading action={d.lead && 'New resource'} open={() => edit({ kind: 'resource' })}>
        Knowledge base
      </Heading>
      <div className="ws-library">
        <Field
          label="Search resources"
          placeholder="Search titles, tags, categories or owners"
          type="search"
          name="q"
          controlled={params.q || ''}
          onChange={(e) => go({ ...params, q: e.target.value }, true)}
        />
        <Field
          label="Category"
          name="topic"
          required={false}
          options={[['', 'All categories'], ...topics]}
          controlled={params.topic || ''}
          onChange={(e) => go({ ...params, topic: e.target.value }, true)}
        />
        <button onClick={() => go({ view: 'knowledge' }, true)}>Reset</button>
      </div>
      <Section title={rows.length + ' resource' + (rows.length === 1 ? '' : 's')}>
        {!rows.length && (
          <p className="ws-empty">
            No matching resources. Try a different search or reset the category.
          </p>
        )}
        {rows.map((r) => (
          <div className="ws-entry ws-resource" key={r.id}>
            <Icon name={icons[r.topic] || 'book'} />
            <span>
              <Out url={r.url}>{r.title}</Out>
              <small>
                {r.topic} · {r.tags} · {person(r.owner)}
              </small>
            </span>
            {d.lead && <button onClick={() => edit({ kind: 'resource', row: r })}>Edit</button>}
          </div>
        ))}
      </Section>
    </>
  );
}
export function Team() {
  const { data: d } = useWorkspace();
  return (
    <>
      <Heading>Team</Heading>
      <Section title="Technical directory">
        {d.people.map((p) => {
          const tasks = d.tasks.filter((t) => !closed(t) && t.owner === p.id);
          return (
            <div key={p.id} className="ws-entry">
              <span>
                <strong>
                  {p.name} · {p.role}
                </strong>
                <small>
                  {p.specialization} · {p.skills}
                </small>
                <Out url={p.github}>GitHub profile</Out>
              </span>
              {(d.lead || d.actor.id === p.id) && (
                <span>
                  {tasks.length
                    ? tasks.map((t) => (
                        <Link key={t.id} className="ws-link" to={address({ view: 'team', task: t.id })}>
                          {t.title}
                        </Link>
                      ))
                    : 'No current tasks'}
                </span>
              )}
            </div>
          );
        })}
      </Section>
    </>
  );
}
export function Updates() {
  const { data: d, view, save, params, busy } = useWorkspace();
  const [failure, setFailure] = useState('');
  const unread = params.filter === 'unread';
  const rows = d.notices.filter((n) => !unread || !n.read);
  async function markRead(id) {
    setFailure('');
    try {
      await save('/notice/' + id + '/read', {});
    } catch {
      setFailure('Could not mark the notification as read. Try again.');
    }
  }
  return view === 'activity' ? (
    <>
      <Heading>Activity</Heading>
      <Section title={'Task history · ' + d.zone}>
        <Activity events={d.events} />
      </Section>
    </>
  ) : (
    <>
      <Heading>Notifications</Heading>
      {failure && (
        <p className="ws-error" role="alert">
          {failure}
        </p>
      )}
      <Section
        title={(unread ? 'Unread' : 'Updates') + ' · ' + d.zone}
        link={
          <Link to={unread ? '?view=inbox' : '?view=inbox&filter=unread'}>
            {unread ? 'View all' : 'Unread only'}
          </Link>
        }
      >
        {!rows.length && (
          <p className="ws-empty">{unread ? 'You’re all caught up.' : 'You have no notifications.'}</p>
        )}
        {rows.map((n) => (
          <div key={n.id} className="ws-entry">
            <span>
              <Link to={address({ ...params, task: n.taskId })}>
                {n.event} · {d.tasks.find((t) => t.id === n.taskId)?.title}
              </Link>
              <small>{timestamp(n.at, d.zone)}</small>
            </span>
            {!n.read && (
              <button disabled={busy} onClick={() => markRead(n.id)}>
                Mark read
              </button>
            )}
          </div>
        ))}
      </Section>
    </>
  );
}
