export const EVENT_CATEGORIES = [
  'Conference',
  'Workshop',
  'Concert',
  'Sports',
  'Meetup',
  'Exhibition',
  'Webinar',
];

export const EVENT_STATUSES = [
  { value: 'draft', label: 'Draft', tone: 'neutral' },
  { value: 'published', label: 'Published', tone: 'good' },
  { value: 'ongoing', label: 'Live now', tone: 'brand' },
  { value: 'completed', label: 'Completed', tone: 'neutral' },
  { value: 'cancelled', label: 'Cancelled', tone: 'critical' },
];

export const REGISTRATION_STATUSES = [
  { value: 'confirmed', label: 'Confirmed', tone: 'good' },
  { value: 'pending', label: 'Payment pending', tone: 'warn' },
  { value: 'cancelled', label: 'Cancelled', tone: 'critical' },
];

export const TASK_STATUSES = [
  { value: 'todo', label: 'To do', tone: 'neutral' },
  { value: 'in_progress', label: 'In progress', tone: 'brand' },
  { value: 'blocked', label: 'Blocked', tone: 'critical' },
  { value: 'done', label: 'Done', tone: 'good' },
];

export const TASK_PRIORITIES = [
  { value: 'high', label: 'High', tone: 'critical' },
  { value: 'medium', label: 'Medium', tone: 'warn' },
  { value: 'low', label: 'Low', tone: 'neutral' },
];

export const COVER_COLORS = [
  '#2a78d6',
  '#eb6834',
  '#1baf7a',
  '#eda100',
  '#e87ba4',
  '#008300',
  '#4a3aa7',
  '#e34948',
];

export const labelFor = (list, value) => list.find((i) => i.value === value)?.label ?? value;
export const toneFor = (list, value) => list.find((i) => i.value === value)?.tone ?? 'neutral';
