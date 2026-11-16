import { vi } from 'vitest';
import { optimisticWrite } from './optimistic-write';
import { deferred } from './optimistic-write.testing';

describe('optimisticWrite (TICKET-NG-22)', () => {
  const setup = (initial: number[] = []) => {
    let state = initial;
    const replies: ReturnType<typeof deferred<number>>[] = [];
    const persist = vi.fn(() => {
      const reply = deferred<number>();
      replies.push(reply);
      return reply.promise;
    });
    const write = optimisticWrite(
      () => state,
      (value) => (state = value),
      persist,
    );
    // What a toggle does: build the next list from the current one.
    const toggle = (id: number) =>
      write(state.includes(id) ? state.filter((x) => x !== id) : [...state, id]);
    const overwrite = (value: number[]) => (state = value);
    return { state: () => state, persist, replies, toggle, overwrite };
  };

  it('applies at once, so a second click within one round trip builds on the first', async () => {
    const { state, persist, replies, toggle } = setup();

    const first = toggle(1);
    const second = toggle(2);

    expect(state()).toEqual([1, 2]);
    await Promise.resolve();
    expect(persist).toHaveBeenCalledExactlyOnceWith([1]);

    replies[0].resolve(1);
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(2));
    expect(persist).toHaveBeenLastCalledWith([1, 2]);
    replies[1].resolve(1);
    await Promise.all([first, second]);

    expect(state()).toEqual([1, 2]);
  });

  it('rolls back to the last confirmed list when a write is rejected', async () => {
    const { state, replies, toggle } = setup([7]);

    const first = toggle(1);
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    replies[0].resolve(1);
    await first;

    const second = toggle(2);
    expect(state()).toEqual([7, 1, 2]);
    await vi.waitFor(() => expect(replies).toHaveLength(2));
    replies[1].reject(new Error('500'));

    await expect(second).rejects.toThrow('500');
    expect(state()).toEqual([7, 1]);
  });

  it('drops the writes queued behind a rejected one, and lets a later click through', async () => {
    const { state, persist, replies, toggle } = setup();

    const first = toggle(1);
    const queued = toggle(2);
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    replies[0].reject(new Error('500'));

    await expect(first).rejects.toThrow('500');
    await expect(queued).resolves.toBeUndefined();
    expect(persist).toHaveBeenCalledOnce();
    expect(state()).toEqual([]);

    const later = toggle(3);
    await vi.waitFor(() => expect(replies).toHaveLength(2));
    replies[1].resolve(1);
    await later;
    expect(persist).toHaveBeenLastCalledWith([3]);
    expect(state()).toEqual([3]);
  });

  it('re-applies on the last reply, so a hydration that landed mid-flight leaves no stale list', async () => {
    const { state, replies, toggle, overwrite } = setup();

    const write = toggle(1);
    overwrite([]); // the first-injection read resolving with the server's old row
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    replies[0].resolve(1);
    await write;

    expect(state()).toEqual([1]);
  });
});
