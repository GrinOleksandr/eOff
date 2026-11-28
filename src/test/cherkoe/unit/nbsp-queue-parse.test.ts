import { CherkoeTgParser } from '../../../services/cherkoe/cherkoe-tg-parser';

const sut = new CherkoeTgParser();

describe('NBSP after queue number', () => {
  it('parses queues when NBSP separates queue from times (Telegram format)', () => {
    jest.useFakeTimers({ now: new Date('2026-11-28T16:00:00+02:00') });

    // Real 28 Nov update: queues 1.2, 2.1, 2.2, 3.2 used U+00A0 instead of a normal space
    const message = `Оновлення графіка погодинних відключень (ГПВ) на 28 листопада

Години відсутності електропостачання для всіх споживачів Черкаської області:

1.1 12:30 - 15:30, 19:00 - 22:00

1.2\u00a014:30 - 17:00

2.1\u00a013:00 - 16:00, 19:00 - 22:00

2.2\u00a014:00 - 17:00, 20:00 - 22:00

3.1 15:00 - 18:00, 21:00 - 22:00

3.2\u00a015:30 - 19:00

4.1 15:00 - 18:00, 21:00 - 23:00

4.2 16:00 - 19:00, 22:00 - 24:00

5.1 17:00 - 20:00, 23:00 - 24:00

5.2 12:30 - 15:00, 18:00 - 21:00

6.1 17:00 - 20:00, 22:00 - 24:00

6.2 12:00 - 15:00, 18:00 - 21:00`;

    const parsed = sut.parseMessage(message);
    const byQueue = Object.fromEntries(
      [...new Set((parsed?.eventsList || []).map((e) => e.queue))]
        .sort()
        .map((q) => [
          q,
          (parsed!.eventsList || [])
            .filter((e) => e.queue === q)
            .map((e) => `${e.startTime}-${e.endTime}`),
        ])
    );

    expect(byQueue).toEqual({
      '1.1': ['12:30-15:30', '19:00-22:00'],
      '1.2': ['14:30-17:00'],
      '2.1': ['13:00-16:00', '19:00-22:00'],
      '2.2': ['14:00-17:00', '20:00-22:00'],
      '3.1': ['15:00-18:00', '21:00-22:00'],
      '3.2': ['15:30-19:00'],
      '4.1': ['15:00-18:00', '21:00-23:00'],
      '4.2': ['16:00-19:00', '22:00-24:00'],
      '5.1': ['17:00-20:00', '23:00-24:00'],
      '5.2': ['12:30-15:00', '18:00-21:00'],
      '6.1': ['17:00-20:00', '22:00-24:00'],
      '6.2': ['12:00-15:00', '18:00-21:00'],
    });

    jest.useRealTimers();
  });
});
