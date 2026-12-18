import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Link,
  ScrollRestoration,
  useLocation,
  useNavigationType,
  useSearchParams,
} from 'react-router-dom';
import Icon from '../components/ui/Icon';
import { Context, views, address, api } from './model';
import { Field } from './Shared';
import { Overview, Tasks, Projects, Requests, Knowledge, Team, Updates } from './Views';
import TaskDetail from './TaskDetail';
import Editor from './Editor';
import './workspace.css';

function SignIn({ refresh, denied }) {
  const [error, setError] = useState(denied);
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setPending(true);
    try {
      await api('/login', Object.fromEntries(new FormData(event.currentTarget)));
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="ws-center">
      <form onSubmit={submit} className="ws-login">
        <div className="ws-brand">
          <img src="/images/gdg-symbol.png" alt="" />
          GDG ViMEET
        </div>
        <h1>Technical sign in</h1>
        <p>Use your chapter workspace account.</p>
        <Field name="login" label="Username" autoComplete="username" />
        <Field name="password" label="Password" type="password" autoComplete="current-password" />
        {error && (
          <p className="ws-error" role="alert">
            {error}
          </p>
        )}
        <button className="ws-primary" disabled={pending}>
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
function Navigation({ data, view, close, logout, lastTasks }) {
  const { actor, lead, notices } = data;
  const unread = notices.filter((n) => !n.read).length;
  return (
    <div className="ws-nav">
      <div className="ws-brand">
        <img src="/images/gdg-symbol.png" alt="" />
        GDG ViMEET
        {close && (
          <button aria-label="Close navigation" onClick={close}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <div className="ws-dept">
        <strong>Technical</strong>
        <small>Team workspace</small>
      </div>
      <nav aria-label="Technical workspace">
        {Object.entries(views).map(([key, [label, icon]]) => (
          <Link
            key={key}
            aria-current={view === key ? 'page' : undefined}
            onClick={close}
            to={
              key === 'tasks'
                ? lastTasks
                : key === 'inbox' && unread
                  ? '?view=inbox&filter=unread'
                  : address({ view: key })
            }
          >
            <Icon name={icon} />
            {key === 'tasks' && lead ? 'Team tasks' : label}
            {key === 'inbox' && unread > 0 && <b>{unread}</b>}
          </Link>
        ))}
      </nav>
      <div className="ws-account">
        <span className="ws-avatar">
          {actor.name
            .split(' ')
            .map((x) => x[0])
            .join('')}
        </span>
        <span>
          <strong>{actor.name}</strong>
          <small>{actor.role}</small>
        </span>
      </div>
      <button onClick={logout}>
        <Icon name="arrow-left" />
        Sign out
      </button>
    </div>
  );
}
export default function Workspace() {
  const [data, setData] = useState(null);
  const [failure, setFailure] = useState(null);
  const [editor, edit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const type = useNavigationType();
  const query = Object.fromEntries(params);
  const view = Object.hasOwn(views, query.view) ? query.view : 'overview';
  const drawer = useRef(null);
  const lastTasks = useRef('?view=tasks');
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++request.current;
    try {
      const result = await api('/session');
      if (!result.authenticated) throw Object.assign(new Error(), { status: 401 });
      if (id === request.current) {
        setData(result);
        setFailure(null);
      }
    } catch (error) {
      if (id === request.current) {
        setFailure(error);
        if ([401, 403].includes(error.status)) {
          setData(null);
          edit(null);
        }
      }
    }
  }, []);
  useEffect(() => {
    const original = document.title;
    document.title = 'Technical · GDG ViMEET';
    refresh();
    return () => {
      document.title = original;
    };
  }, [refresh]);
  useEffect(() => {
    if (view === 'tasks' && !query.task) lastTasks.current = search;
  }, [search, view, query.task]);
  useEffect(() => {
    if (data && !editor) {
      const handle = () => {
        if (document.visibilityState === 'visible') refresh();
      };
      window.addEventListener('focus', handle);
      return () => window.removeEventListener('focus', handle);
    }
  }, [data, refresh, editor]);
  useEffect(() => {
    if (type === 'PUSH')
      document.querySelector('[data-team-workspace] h1')?.focus({ preventScroll: true });
  }, [type, view, query.task, query.project]);
  async function save(route, body, after) {
    setBusy(true);
    try {
      const result = await api(route, body);
      await refresh();
      edit(null);
      after?.(result);
    } catch (error) {
      if (error.status === 401) {
        setData(null);
        edit(null);
        setFailure(error);
      } else {
        if (error.status === 403) await refresh();
        throw error;
      }
    } finally {
      setBusy(false);
    }
  }
  const logout = async () => {
    try {
      await api('/logout', {});
      request.current++;
      setFailure(Object.assign(new Error(), { status: 401 }));
      setData(null);
      edit(null);
      lastTasks.current = '?view=tasks';
      setParams({}, { replace: true });
    } catch (e) {
      setFailure(e);
    }
  };
  if (!data)
    return (
      <div data-team-workspace="">
        {!failure ? (
          <main className="ws-center" role="status">
            Loading workspace…
          </main>
        ) : [401, 403].includes(failure.status) ? (
          <SignIn refresh={refresh} denied={failure.status === 403 ? failure.message : ''} />
        ) : (
          <main className="ws-center">
            <div role="alert">
              Workspace unavailable. <button onClick={refresh}>Try again</button>
            </div>
          </main>
        )}
      </div>
    );
  const person = (id) => data.people.find((p) => p.id === id)?.name || 'Former member';
  const project = (id) => data.projects.find((p) => p.id === id)?.title;
  const props = { data, view, lastTasks: lastTasks.current, logout };
  const View = query.task
    ? TaskDetail
    : {
        overview: Overview,
        tasks: Tasks,
        projects: Projects,
        requests: Requests,
        knowledge: Knowledge,
        team: Team,
        activity: Updates,
        inbox: Updates,
      }[view];
  const go = (params, replace = false) =>
    setParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v)), {
      replace,
      preventScrollReset: replace,
    });
  return (
    <Context.Provider
      value={{ data, view, person, project, params: query, go, edit, save, busy, refresh }}
    >
      <div data-team-workspace="" className="ws-shell">
        <aside>
          <Navigation {...props} />
        </aside>
        <div className="ws-main">
          <div className="ws-top">
            <button
              className="ws-menu"
              aria-label="Open navigation"
              onClick={() => drawer.current.showModal()}
            >
              <Icon name="menu" />
            </button>
            <span>Technical</span>
            <Icon name="chevron-right" />
            <span>{view === 'tasks' && data.lead ? 'Team tasks' : views[view][0]}</span>
            <button className="ws-refresh" onClick={refresh} disabled={busy}>
              Refresh
            </button>
          </div>
          <main>
            {failure && (
              <p className="ws-error" role="alert">
                Connection interrupted. <button onClick={refresh}>Retry</button>
              </p>
            )}
            <View key={pathname + view + (query.task || query.project || '')} />
          </main>
        </div>
        <dialog
          className="ws-drawer"
          aria-label="Navigation"
          ref={drawer}
          onClick={(e) => {
            if (e.target === drawer.current) drawer.current.close();
          }}
        >
          <Navigation {...props} close={() => drawer.current.close()} />
        </dialog>
        {editor && <Editor {...editor} />}
        <ScrollRestoration />
      </div>
    </Context.Provider>
  );
}
