import { PRIORITY_LABELS, STATUS_LABELS } from '../utils/tasks.js';

const Select = ({ label, value, onChange, children }) => (
  <label className="field inline">
    <span>{label}</span>
    <select value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
  </label>
);
const options = (labels) => Object.entries(labels).map(([value, text]) => <option key={value} value={value}>{text}</option>);

export function FilterBar({ filters, onChange, sort, onSort }) {
  const set = (name) => (value) => onChange({ ...filters, [name]: value });
  return (
    <div className="filters" role="search">
      <label className="field inline grow">
        <span>Search</span>
        <input type="search" value={filters.q} onChange={(e) => set('q')(e.target.value)} placeholder="Title or description" />
      </label>
      <Select label="Status" value={filters.status} onChange={set('status')}><option value="">All</option>{options(STATUS_LABELS)}</Select>
      <Select label="Priority" value={filters.priority} onChange={set('priority')}><option value="">All</option>{options(PRIORITY_LABELS)}</Select>
      <Select label="Sort by" value={sort} onChange={onSort}>
        <option value="due">Due date</option><option value="priority">Priority</option><option value="created">Newest</option>
      </Select>
    </div>
  );
}
