import { setTimeout as delay } from "node:timers/promises";

function responseError(detail) {
  const message = detail.replace(/\s+/g, " ").trim().slice(0, 600);
  const unavailable = /Unix_Socket|open64|dispatcher_client|database unavailable/i.test(message);
  const error = new Error(
    unavailable
      ? `Overpass-database niet bereikbaar: ${message}`
      : `Onvolledige Overpass-respons: ${message}`,
  );
  error.retryable = !/parse error|static error/i.test(message);
  error.resourceLimit =
    !unavailable && /out of memory|timed out|timeout|runtime error: query/i.test(message);
  error.switchServer = true;
  return error;
}

async function readOverpass(response) {
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    // Overpass can return a successful HTTP status with an XHTML error page.
    const plain = text
      .slice(0, 8192)
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ");
    const detail = plain.match(
      /(?:\berror\s*:|\bremark\s*:|runtime error|parse error|static error).*/i,
    );
    throw responseError(detail?.[0] ?? "De server leverde geen geldige JSON.");
  }
  if (data?.remark || !Array.isArray(data?.elements))
    throw responseError(
      typeof data?.remark === "string" ? data.remark : "De lijst met OSM-objecten ontbreekt.",
    );
  return data;
}

export function retryDelay(value, now = Date.now()) {
  if (!value) return 0;
  const seconds = Number(value);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - now;
  return Number.isFinite(ms) ? Math.max(0, ms) : 0;
}
export async function requestOverpass(
  query,
  {
    fetcher = fetch,
    wait = (ms) => delay(ms),
    report = console.log,
    signal,
    timeoutMs = 90000,
    fullResponse = false,
    endpoint = "https://overpass-api.de/api/interpreter",
    fallbackEndpoint,
  } = {},
) {
  let server = endpoint;
  for (let attempt = 1; attempt <= 3; attempt++) {
    signal?.throwIfAborted();
    try {
      const timeout = AbortSignal.timeout(timeoutMs);
      const response = await fetcher(server, {
        method: "POST",
        body: new URLSearchParams({ data: query }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: {
          Accept: "application/json",
          "User-Agent":
            "Fietsroutes-Vlaanderen-data-import/1.3 (https://github.com/MGeurts/fietsroutes)",
        },
      });
      if (!response.ok) {
        const error = new Error(`Overpass HTTP ${response.status}`);
        error.status = response.status;
        error.retryable = [429, 500, 502, 503, 504].includes(response.status);
        error.delay = Math.max(
          retryDelay(response.headers?.get("retry-after")),
          response.status === 429 ? 60000 : 0,
        );
        // Release the connection even when the server returns an error page.
        await response.body?.cancel();
        throw error;
      }
      const data = await readOverpass(response);
      return fullResponse ? data : data.elements;
    } catch (error) {
      signal?.throwIfAborted();
      if (attempt === 3 || error.retryable === false || error.resourceLimit)
        throw new Error(`${error.message} (${server}); bestaande snapshot behouden.`, {
          cause: error,
        });
      if (
        fallbackEndpoint &&
        (error.switchServer ||
          [502, 503, 504].includes(error.status) ||
          error.name === "TimeoutError" ||
          error instanceof TypeError)
      ) {
        server = server === endpoint ? fallbackEndpoint : endpoint;
      }
      let remaining = Math.max(10000 * 2 ** (attempt - 1), error.delay || 0);
      report(
        `${error.message}. Nieuwe poging ${attempt + 1}/3 via ${server} over ${Math.ceil(remaining / 1000)} seconden…`,
      );
      while (remaining > 0) {
        signal?.throwIfAborted();
        const part = Math.min(remaining, 60000);
        await wait(part);
        remaining -= part;
      }
    }
  }
}
