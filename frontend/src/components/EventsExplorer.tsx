import { useState, type FormEvent } from 'react';
import { ApiError, queryEvents, type EventRecord, type EventsQueryParams } from '../api';

type Filters = Omit<EventsQueryParams, 'cursor'>;

export function EventsExplorer() {
  const [deviceId, setDeviceId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState('');
  const [order, setOrder] = useState<'asc' | 'desc'>('desc');

  // The filters behind the results on screen. A cursor is only valid for the
  // query that produced it, so paging must ignore unsubmitted form edits.
  const [submitted, setSubmitted] = useState<Filters | null>(null);
  const [cursorStack, setCursorStack] = useState<(string | undefined)[]>([undefined]);
  const [results, setResults] = useState<EventRecord[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // `onSuccess` commits a cursor-stack change only once the request actually
  // succeeds. Without this, a failed navigation would leave cursorStack
  // pointing somewhere the last-known-good results don't correspond to,
  // desyncing the Previous/Next buttons from what's on screen.
  async function runQuery(filters: Filters, cursor: string | undefined, onSuccess?: (string | undefined)[]) {
    setLoading(true);
    setError(null);
    try {
      const response = await queryEvents({ ...filters, cursor });
      setResults(response.events);
      setNextCursor(response.next_cursor);
      if (onSuccess) {
        setCursorStack(onSuccess);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setCursorStack([undefined]);
    setNextCursor(null);
    const filters: Filters = {
      deviceId: Number(deviceId),
      from: from || undefined,
      to: to || undefined,
      limit: limit ? Number(limit) : undefined,
      order,
    };
    setSubmitted(filters);
    void runQuery(filters, undefined);
  }

  function handleNext() {
    if (!nextCursor || !submitted) return;
    const newStack = [...cursorStack, nextCursor];
    void runQuery(submitted, nextCursor, newStack);
  }

  function handlePrevious() {
    if (cursorStack.length <= 1 || !submitted) return;
    const newStack = cursorStack.slice(0, -1);
    void runQuery(submitted, newStack[newStack.length - 1], newStack);
  }

  return (
    <div className="events-explorer">
      <form onSubmit={handleSubmit}>
        <input aria-label="device_id" type="number" required value={deviceId} onChange={(e) => setDeviceId(e.target.value)} />
        <input aria-label="from" placeholder="from (YYYY-MM-DDTHH:mm:ssZ)" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input aria-label="to" placeholder="to (YYYY-MM-DDTHH:mm:ssZ)" value={to} onChange={(e) => setTo(e.target.value)} />
        <input aria-label="limit" type="number" placeholder="100" value={limit} onChange={(e) => setLimit(e.target.value)} />
        <select aria-label="order" value={order} onChange={(e) => setOrder(e.target.value as 'asc' | 'desc')}>
          <option value="desc">desc</option>
          <option value="asc">asc</option>
        </select>
        <button type="submit" disabled={loading}>
          {loading ? 'Querying…' : 'Query'}
        </button>
      </form>

      {error && <div role="alert">{error}</div>}

      {results !== null &&
        (results.length === 0 ? (
          <p>No events found</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>timestamp</th>
                <th>device_id</th>
                <th>temperature</th>
                <th>battery</th>
                <th>latitude</th>
                <th>longitude</th>
                <th>event_type</th>
              </tr>
            </thead>
            <tbody>
              {results.map((event, index) => (
                <tr key={`${event.timestamp}-${index}`}>
                  <td>{event.timestamp}</td>
                  <td>{event.device_id}</td>
                  <td>{event.temperature}</td>
                  <td>{event.battery}</td>
                  <td>{event.latitude}</td>
                  <td>{event.longitude}</td>
                  <td>{event.event_type}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}

      <div className="pagination">
        {cursorStack.length > 1 && (
          <button type="button" onClick={handlePrevious} disabled={loading}>
            ← Previous
          </button>
        )}
        {nextCursor && (
          <button type="button" onClick={handleNext} disabled={loading}>
            Next →
          </button>
        )}
      </div>
    </div>
  );
}
