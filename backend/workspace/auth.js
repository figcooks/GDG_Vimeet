const bcrypt = require('bcryptjs');
const { randomBytes, createHash } = require('node:crypto');
const { team, ttl, today } = require('./config');
const { check } = require('./validation');
const digest = (value) => createHash('sha256').update(value).digest('hex');
const isLead = (actor) => ['Head', 'Co-Head'].includes(actor.role);
function identity(repo, id) {
  const people = repo.directory(team, today()).filter((p) => isLead(p) || p.role === 'Member');
  const matches = people.filter((p) => p.id === id);
  check(matches.length === 1, 403, 'Access denied. An active Technical membership is required.');
  const actor = matches[0];
  return {
    actor,
    lead: isLead(actor),
    people: people.filter((p) => p.tenure === actor.tenure),
    store: repo.scoped(actor),
  };
}
function login(repo, { login, password } = {}) {
  check(
    typeof login === 'string' && typeof password === 'string' && password.length <= 72,
    400,
    'Enter a username and password.',
  );
  const user = repo.user(login.trim().toLowerCase());
  check(user && bcrypt.compareSync(password, user.hash), 401, 'Incorrect username or password.');
  const { actor } = identity(repo, user.id);
  const token = randomBytes(32).toString('hex');
  repo.issue(digest(token), actor, Date.now() + ttl);
  return token;
}
function authorize(repo, token) {
  const session = token && repo.session(digest(token));
  check(session && session.expires > Date.now(), 401, 'Sign in to access Technical.');
  const context = identity(repo, session.userId);
  check(
    ['membership', 'team', 'tenure', 'role'].every((k) => context.actor[k] === session[k]),
    403,
    'Membership changed. Sign in again.',
  );
  return context;
}
module.exports = { login, authorize, identity, isLead, digest };
