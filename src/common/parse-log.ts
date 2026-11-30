import { IEoffEvent, ISchedule } from './types-and-interfaces';
import { toKyivDate } from './utils';

// What the parser saw and what the API answered, for GET /cherkoe/log.
// ponytail: in memory only, a deploy/restart empties it (Render free disk is wiped too).

const MAX_MESSAGES = 100;
const MAX_RESPONSES = 50;

const kyivNow = () => toKyivDate(Date.now()).format();

interface IMessageLogEntry {
  id: number;
  postedAt: string;
  editedAt: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
  targetDate: string | null; // null = not a schedule post, or ignored (see alerts)
  queues: string[];
  eventsCount: number;
  unparsedQueues: string[];
  text: string;
}

interface IResponseLogEntry {
  firstServedAt: string;
  lastServedAt: string;
  response: ISchedule;
}

const startedAt = kyivNow();
const messageLog = new Map<number, IMessageLogEntry>();
let responseLog: (IResponseLogEntry & { json: string })[] = [];

export const recordMessage = (
  message: { id: number; date: number; editDate?: number | null; message: string },
  targetDate: string | null,
  events: IEoffEvent[],
  unparsedQueues: string[]
): void => {
  const now = kyivNow();
  const prev = messageLog.get(message.id);
  messageLog.delete(message.id); // re-insert so the Map stays ordered by last seen
  messageLog.set(message.id, {
    id: message.id,
    postedAt: toKyivDate(message.date * 1000).format(),
    editedAt: message.editDate ? toKyivDate(message.editDate * 1000).format() : null,
    firstSeenAt: prev?.firstSeenAt ?? now,
    lastSeenAt: now,
    targetDate,
    queues: [...new Set(events.map((e) => e.queue))].sort(),
    eventsCount: events.length,
    unparsedQueues,
    text: message.message,
  });
  if (messageLog.size > MAX_MESSAGES) messageLog.delete(messageLog.keys().next().value!);
};

export const recordResponse = (response: ISchedule): void => {
  const now = kyivNow();
  const json = JSON.stringify(response);
  const last = responseLog[responseLog.length - 1];
  if (last?.json === json) {
    last.lastServedAt = now;
    return;
  }
  responseLog = [...responseLog, { firstServedAt: now, lastServedAt: now, response, json }].slice(-MAX_RESPONSES);
};

export const getParseLog = () => ({
  startedAt,
  messages: [...messageLog.values()].sort((a, b) => b.id - a.id),
  responses: responseLog.map(({ json, ...entry }) => entry).reverse(),
});

export const resetParseLog = (): void => {
  messageLog.clear();
  responseLog = [];
};
