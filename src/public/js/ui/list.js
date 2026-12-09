// Middle column: the items of the current filter or search.
import { h } from './dom.js';
import { icon } from './icons.js';
import { envNameGroups, isExpiring, itemLiveEnvs, liveEnvs, liveItems, liveProjects, sharedChip } from '../vault-query.js';

export const TYPE_LABELS = Object.freeze({ login: 'Login', api_key: 'API key', token: 'Token', ssh: 'SSH', db: 'Database', server: 'Server', vpn: 'VPN', doc: 'Doc', note: 'Note' });

function filterName(app) {
  const { filter } = app.state;
  const v = app.vault;
  if (filter.k === 'project') return liveProjects(v).find((p) => p.id === filter.id)?.name ?? '';
  if (filter.k === 'env') {
    const e = liveEnvs(v).find((x) => x.id === filter.id);
    const p = e && liveProjects(v).find((x) => x.id === e.projectId);
    return e ? `${p.name} › ${e.name}` : '';
  }
  if (filter.k === 'envname') return envNameGroups(v).find((g) => g.key === filter.id)?.name ?? '';
  return { all: 'Tất cả', unassigned: 'Chưa gán', expiring: 'Sắp hết hạn' }[filter.k];
}

// KM-015 FR16: while searching, the heading names both the words and the filter they are searched in.
function heading(app) {
  const { filter, query } = app.state;
  if (!query) return filterName(app);
  return filter.k === 'all' ? `Kết quả cho “${query}”` : `Kết quả cho “${query}” trong ${filterName(app)}`;
}

function emptyMessage(app) {
  const { filter, query } = app.state;
  const v = app.vault;
  if (query && filter.k !== 'all') return `Không có item nào khớp “${query}” trong ${filterName(app)}.`;
  if (query) return 'Không tìm thấy item nào. Hãy thử từ khác; tìm kiếm không xét giá trị bí mật.';
  if (liveItems(v).length === 0) return 'Vault chưa có item nào. Bấm Thêm item để tạo item đầu tiên.';
  if (filter.k === 'project' && liveEnvs(v, filter.id).length === 0) return 'Project này chưa có env. Thêm env trong Quản lý project, rồi gán item vào đó.';
  if (filter.k === 'unassigned') return 'Mọi item đều đã gán vào env.';
  if (filter.k === 'expiring') return 'Không có item nào sắp hết hạn.';
  return 'Chưa có item nào ở đây. Bấm Thêm item, hoặc sửa một item để gán vào đây.';
}

// KM-015 FR17: nothing found inside a filter offers the same words over the whole vault.
function empty(app) {
  const { filter, query } = app.state;
  const wider = query && filter.k !== 'all'
    ? h('button', { fk: 'search-everywhere', on: { click: () => app.showAllWithQuery() } }, 'Tìm trên cả vault')
    : null;
  return h('div', { class: 'empty' }, h('p', null, emptyMessage(app)), wider);
}

function row(app, item, now) {
  const v = app.vault;
  const envs = itemLiveEnvs(v, item);
  const shared = sharedChip(v, item, app.state.filter);
  const expiring = isExpiring(item, now);
  return h('button', {
    class: `row${item.id === app.state.selectedId ? ' on' : ''}`,
    fk: `item-${item.id}`,
    'aria-label': item.conflict ? `${item.title}, có xung đột` : item.title,
    'aria-current': item.id === app.state.selectedId ? 'true' : null,
    on: { click: () => app.selectItem(item.id) },
  },
  h('span', { class: 't' },
    h('span', { class: 'badge' }, TYPE_LABELS[item.type]),
    h('span', { class: 'ttl grow' }, item.title),
    shared ? h('span', { class: 'flag shared', title: shared }, icon('link'), h('span', { class: 'visually-hidden' }, 'Dùng chung')) : null,
    expiring ? h('span', { class: 'flag exp', title: 'Sắp hết hạn' }, icon('clock'), h('span', { class: 'visually-hidden' }, 'Sắp hết hạn')) : null,
    item.conflict ? h('span', { class: 'flag badge-conflict', title: 'Có xung đột' }, h('span', { 'aria-hidden': 'true' }, '⚠'), h('span', { class: 'visually-hidden' }, 'Có xung đột')) : null),
  h('span', { class: 'sub' }, envs.length ? envs.map((e) => e.name).join(', ') : 'Chưa gán'));
}

// Narrow screens only (CSS): the envs of the project in view, to move between uat and staging in one tap.
function envTabs(app) {
  const { filter } = app.state;
  if (filter.k !== 'project' && filter.k !== 'env') return null;
  const v = app.vault;
  const projectId = filter.k === 'project' ? filter.id : liveEnvs(v).find((e) => e.id === filter.id)?.projectId;
  const envs = projectId ? liveEnvs(v, projectId) : [];
  if (envs.length === 0) return null;
  const tab = (label, to, on) => h('button', {
    class: `env-tab${on ? ' on' : ''}`,
    'aria-current': on ? 'true' : null,
    fk: `tab-${to.id}`,
    on: { click: () => app.setFilter(to) },
  }, label);
  return h('div', { class: 'env-tabs', role: 'group', 'aria-label': 'Env của project' },
    tab('Tất cả env', { k: 'project', id: projectId }, filter.k === 'project'),
    envs.map((e) => tab(e.name, { k: 'env', id: e.id }, filter.id === e.id)));
}

export function renderList(app) {
  const now = Date.now();
  const items = app.items();
  return [
    h('div', { class: 'list-head' },
      h('h2', { tabindex: -1, fk: 'list-head' }, heading(app)),
      h('button', { class: 'primary', fk: 'add-item', on: { click: () => app.startNew() } }, icon('plus'), 'Thêm item')),
    envTabs(app),
    items.length ? items.map((i) => row(app, i, now)) : empty(app),
  ];
}
