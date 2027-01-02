import type { EmailLogRow } from './types';

/** The log keeps one row for every try. This puts the tries of one email together, newest first. */
export function groupTries(logs: EmailLogRow[]): { last: EmailLogRow; tries: number }[] {
  const groups: { last: EmailLogRow; first: EmailLogRow; tries: number }[] = [];
  for (const log of logs) {
    // An email that was sent is finished, so an older row can join a group but a sent one always starts its own.
    const group = log.status === 'sent' ? undefined : groups.find(({ first }) =>
      first.recipient_email === log.recipient_email &&
      first.subject === log.subject &&
      first.template_type === log.template_type &&
      first.created_at - log.created_at <= 3600
    );
    if (group) {
      group.first = log;
      group.tries += 1;
    } else {
      groups.push({ last: log, first: log, tries: 1 });
    }
  }
  return groups;
}
