import { addDays } from '../utils/dates.js';

// Due dates are relative to today so that "this week" and "overdue" always have examples.
export function seedTasks(taskService) {
  const today = taskService.today();
  const seeds = [
    ['Fix login page crash on Safari', 'The page goes blank after tapping Sign in on iOS Safari. Reported by two customers.', 'in_progress', 'high', 0],
    ['Write login API tests', 'Cover wrong password, locked account and expired session.', 'pending', 'medium', 4],
    ['Update onboarding guide', 'Replace the old screenshots and add the new workspace step.', 'pending', 'low', 12],
    ['Renew SSL certificate', 'The staging certificate has expired. Renew it and note the new expiry date.', 'pending', 'high', -2],
    ['Design empty state for reports', 'Agree the copy and hand the final layout to the frontend.', 'completed', 'medium', -5],
    ['Prepare sprint demo', 'Pick three finished stories and rehearse the walkthrough.', 'pending', 'medium', 1],
  ];
  for (const [title, description, status, priority, offset] of seeds) {
    taskService.createTask({ title, description, status, priority, dueDate: addDays(today, offset) });
  }
}
