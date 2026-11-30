import { CherkoeTgParser, findUnparsedQueues } from '../../../services/cherkoe/cherkoe-tg-parser';
import { getParseLog, recordMessage, recordResponse, resetParseLog } from '../../../common/parse-log';
import { IEoffEvent, ISchedule } from '../../../common/types-and-interfaces';
import { regionThenUman, umanThenRegion } from './stubs/multi-block-messages';

const sut = new CherkoeTgParser();

// Real 28 Nov post #2084: queues 1.2, 2.1, 2.2, 3.2 had U+00A0 after the queue number
const nbspPost = `Оновлення графіка погодинних відключень (ГПВ) на 28 листопада
Години відсутності електропостачання для всіх споживачів Черкаської області:
1.1 12:30 - 15:30, 19:00 - 22:00
1.2 14:30 - 17:00
2.1 13:00 - 16:00, 19:00 - 22:00
2.2 14:00 - 17:00, 20:00 - 22:00
3.1 15:00 - 18:00, 21:00 - 22:00
3.2 15:30 - 19:00
4.1 15:00 - 18:00, 21:00 - 23:00
4.2 16:00 - 19:00, 22:00 - 24:00
5.1 17:00 - 20:00, 23:00 - 24:00
5.2 12:30 - 15:00, 18:00 - 21:00
6.1 17:00 - 20:00, 22:00 - 24:00
6.2 12:00 - 15:00, 18:00 - 21:00`;

// Real 24 Nov evening update #2071: only queues with outages left are listed
const partialPost = `Оновлення графіка погодинних відключень (ГПВ) на 24 листопада
Години відсутності електропостачання по області:
1.1 22:00 - 24:00
1.2 23:00 - 24:00
2.2 23:00 - 24:00
3.1 23:00 - 24:00
5.1 21:00 - 23:00
5.2 21:00 - 23:00
6.2 21:00 - 23:00`;

const event = (queue: string): IEoffEvent => ({ queue } as IEoffEvent);

describe('findUnparsedQueues', () => {
  it('is empty when every listed queue was parsed (NBSP post, current parser)', () => {
    expect(findUnparsedQueues(nbspPost, sut.parseMessage(nbspPost)!.eventsList!)).toEqual([]);
  });

  it('reports the queues the old parser dropped from the NBSP post', () => {
    const oldEvents = ['1.1', '3.1', '4.1', '4.2', '5.1', '5.2', '6.1', '6.2'].map(event);
    expect(findUnparsedQueues(nbspPost, oldEvents)).toEqual(['1.2', '2.1', '2.2', '3.2']);
  });

  it('accepts a partial evening update listing fewer than 12 queues', () => {
    expect(findUnparsedQueues(partialPost, sut.parseMessage(partialPost)!.eventsList!)).toEqual([]);
  });

  it('accepts a region-wide block plus a sub-region block repeating some queues', () => {
    [regionThenUman, umanThenRegion].forEach((post) => {
      expect(findUnparsedQueues(post, sut.parseMessage(post)!.eventsList!)).toEqual([]);
    });
  });

  it('reads roman sub-queues (2.І / 2.ІІ) as 2.1 / 2.2', () => {
    expect(findUnparsedQueues('2.І 10:00 - 12:00\n2.ІІ 12:00 - 14:00', [])).toEqual(['2.1', '2.2']);
  });
});

describe('parse log', () => {
  beforeEach(resetParseLog);

  it('keeps one entry per message id, updated on re-read', () => {
    const msg = { id: 2084, date: 1_764_331_503, message: nbspPost };
    recordMessage(msg, '2026-11-28', [event('1.1')], ['1.2']);
    recordMessage({ ...msg, editDate: 1_764_331_600 }, '2026-11-28', [event('1.1'), event('1.2')], []);

    const { messages } = getParseLog();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({ id: 2084, queues: ['1.1', '1.2'], unparsedQueues: [], eventsCount: 2 });
    expect(messages[0].editedAt).not.toBeNull();
  });

  it('stores a response only when it changes', () => {
    const a = { events: [], hasTodayData: true, hasTomorrowData: false, queueStatuses: [] } as ISchedule;
    recordResponse(a);
    recordResponse({ ...a });
    recordResponse({ ...a, hasTomorrowData: true });

    const { responses } = getParseLog();
    expect(responses).toHaveLength(2);
    expect(responses[0].response.hasTomorrowData).toBe(true); // newest first
    expect(responses[1]).not.toHaveProperty('json');
  });
});
