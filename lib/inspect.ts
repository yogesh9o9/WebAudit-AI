// Inspect a single public HTML document. No cookies, subresources or remote script execution.
class Notice extends Error {}
export function target(input: string) {
  const raw = input.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:/i.test(raw))
    throw new Notice("Use an HTTP or HTTPS address.");
  if (!raw || raw.length > 1600 || /\s|\\/.test(raw))
    throw new Notice("Enter a public website address, such as python.org.");
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    throw new Notice("That address is not a valid website URL.");
  }
  const h = u.hostname;
  if (
    !["http:", "https:"].includes(u.protocol) ||
    u.port ||
    u.username ||
    u.password ||
    h.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h) ||
    /(^|\.)(localhost|local|internal|invalid|test|home|arpa|onion|lan|example|localdomain)$/.test(
      h,
    )
  )
    throw new Notice(
      "Use a public HTTP or HTTPS domain without credentials or custom ports.",
    );
  if (
    Array.from(u.searchParams.keys()).some((k) =>
      /token|password|secret|signature|api.?key|access.?key|session|auth|^code$/i.test(
        k,
      ),
    )
  )
    throw new Notice("Remove private query parameters before auditing.");
  u.hash = "";
  return u;
}
async function consume(response: Response, max: number) {
  const reader = response.body?.getReader();
  if (!reader) throw new Notice("The website returned no content.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      void reader.cancel();
      throw new Notice("The document is too large. Try a page below 2 MB.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let cursor = 0;
  for (const c of chunks) {
    bytes.set(c, cursor);
    cursor += c.length;
  }
  return bytes;
}
export async function extract(bytes: Uint8Array, url: URL) {
  const d = {
    title: "",
    description: "",
    lang: "",
    h1: 0,
    heading: "",
    main: 0,
    skips: 0,
    viewport: "",
    canonical: "",
    robots: "",
    socialTitle: "",
    socialImage: "",
    images: 0,
    missing: 0,
    unsized: 0,
    scripts: 0,
    blocking: 0,
    css: 0,
    styles: 0,
    links: 0,
    anchors: 0,
    broken: 0,
    paras: [] as string[],
    bytes: bytes.length,
    charset: false,
    examples: [] as string[],
    icon: false,
  };
  let depth = 0,
    paragraph = "",
    count = 0;
  const ids = new Set<string>(),
    frags = new Set<string>();
  const h = new HTMLRewriter()
    .on("*", {
      element(e) {
        if (++count > 35000)
          throw new Notice(
            "The page contains too many HTML elements to analyze.",
          );
        const t = e.tagName,
          a = (k: string) => (e.getAttribute(k) || "").trim().slice(0, 500);
        if (a("id")) ids.add(a("id"));
        if (t === "html") d.lang = a("lang");
        if (t === "main" || a("role") === "main") d.main++;
        if (t === "meta") {
          const key = (a("name") || a("property")).toLowerCase(),
            v = a("content");
          if (a("charset")) d.charset = true;
          if (key === "viewport")
            d.viewport = v.toLowerCase().replace(/\s/g, "");
          if (key === "description" && !d.description) d.description = v;
          if (key === "robots") d.robots += v.toLowerCase() + " ";
          if (key === "og:title") d.socialTitle = v;
          if (key === "og:image") d.socialImage = v;
        }
        if (/^h[1-6]$/.test(t)) {
          if (t === "h1") d.h1++;
          if (depth && Number(t[1]) > depth + 1) d.skips++;
          depth = Number(t[1]);
        }
        if (t === "img") {
          d.images++;
          if (!e.hasAttribute("alt")) {
            d.missing++;
            if (d.examples.length < 3)
              d.examples.push(
                (
                  a("src").split("?")[0].split("/").pop() || "Inline image"
                ).slice(0, 75),
              );
          }
          if (!a("width") || !a("height")) d.unsized++;
        }
        if (t === "script" && a("src")) {
          d.scripts++;
          if (
            !e.hasAttribute("async") &&
            !e.hasAttribute("defer") &&
            (!a("type") || /javascript/.test(a("type")))
          )
            d.blocking++;
        }
        if (t === "link") {
          const rel = a("rel").toLowerCase().split(/\s+/);
          if (rel.includes("canonical") && a("href")) {
            try {
              const u = new URL(a("href"), url);
              if (/^https?:$/.test(u.protocol))
                d.canonical = u.href.slice(0, 500);
            } catch {}
          }
          if (rel.includes("stylesheet")) d.css++;
          if (rel.includes("icon") && a("href")) d.icon = true;
        }
        if (t === "a") {
          if (a("name")) ids.add(a("name"));
          const href = a("href");
          if (href) d.links++;
          if (
            href.startsWith("#") &&
            href.length > 1 &&
            !href.startsWith("#:~:") &&
            href !== "#top"
          ) {
            try {
              frags.add(decodeURIComponent(href.slice(1)));
            } catch {}
          }
        }
      },
    })
    .on("head > title", {
      text(c) {
        d.title = (d.title + c.text).slice(0, 300);
      },
    })
    .on("h1", {
      text(c) {
        if (d.h1 === 1) d.heading = (d.heading + c.text).slice(0, 200);
      },
    })
    .on("p", {
      element(e) {
        paragraph = "";
        e.onEndTag(() => {
          const s = paragraph.replace(/\s+/g, " ").trim();
          if (s.length > 35 && d.paras.length < 32)
            d.paras.push(s.slice(0, 420));
        });
      },
      text(c) {
        if (paragraph.length < 500) paragraph += c.text;
      },
    });
  await h
    .transform(
      new Response(bytes.slice().buffer, {
        headers: { "Content-Type": "text/html;charset=UTF-8" },
      }),
    )
    .arrayBuffer();
  d.title = d.title.trim();
  d.heading = d.heading.trim();
  d.anchors = frags.size;
  for (const f of frags) if (!ids.has(f)) d.broken++;
  if (!d.title && !d.h1 && !d.links && !d.paras.length && !d.images)
    throw new Notice(
      "No readable page content was returned. This page may require JavaScript or a login.",
    );
  if (
    /^(just a moment|attention required|access denied|verify you are human|robot check|checking your browser)/i.test(
      d.title,
    )
  )
    throw new Notice(
      "The site returned a verification page. No score was assigned.",
    );
  return d;
}
const json = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
async function limit(db: D1Database, key: string, max: number) {
  const minute = Math.floor(Date.now() / 60000);
  const id = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key + minute),
  );
  const bucket = Array.from(new Uint8Array(id).slice(0, 16)).join("-");
  const row = await db
    .prepare(
      "INSERT INTO limits (bucket,hits,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits",
    )
    .bind(bucket, minute + 2)
    .first<{ hits: number }>();
  if (!row || row.hits > max)
    throw new Notice("Audit limit reached. Please wait one minute and retry.");
  if (Math.random() < 0.05)
    await db.prepare("DELETE FROM limits WHERE expires < ?").bind(minute).run();
}
export async function inspect(req: Request, db: D1Database) {
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), 14500);
  try {
    if (
      req.method !== "POST" ||
      !req.headers.get("content-type")?.startsWith("application/json")
    )
      return json({ error: "Send a JSON request." }, 400);
    if (req.headers.get("sec-fetch-site") === "cross-site")
      return json({ error: "Start your audit on WebAudit." }, 403);
    if (Number(req.headers.get("content-length")) > 4096)
      return json({ error: "URL too long." }, 400);
    const body = (await req.json().catch(() => null)) as {
      url?: string;
    } | null;
    if (typeof body?.url !== "string")
      return json({ error: "A public URL is required." }, 400);
    const client = req.headers.get("cf-connecting-ip");
    let url = target(body.url);
    await limit(db, "visitor:" + (client || "shared"), client ? 12 : 90);
    const start = Date.now();
    for (let redirects = 0; redirects <= 4; redirects++) {
      await limit(db, "host:" + url.hostname, 24);
      const res = await fetch(url.toString(), {
        method: "GET",
        redirect: "manual",
        signal: ctrl.signal,
        headers: {
          Accept: "text/html,application/xhtml+xml",
          "User-Agent": "WebAudit/1.0 (single-page quality checker)",
        },
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        void res.body?.cancel();
        const dest = res.headers.get("location");
        if (!dest)
          throw new Notice("The page redirected without giving a new address.");
        url = target(new URL(dest, url).href);
        continue;
      }
      if (!res.ok) {
        void res.body?.cancel();
        throw new Notice(
          "The website returned HTTP " +
            res.status +
            ". Check that the page is public and allows automated requests.",
        );
      }
      const type = res.headers.get("content-type") || "";
      if (!/^(text\/html|application\/xhtml\+xml)\b/i.test(type)) {
        void res.body?.cancel();
        throw new Notice("This address does not return an HTML web page.");
      }
      const first = Date.now() - start,
        bytes = await consume(res, 2000000),
        elapsed = Date.now() - start;
      const d = await extract(bytes, url);
      d.charset ||= /charset=/i.test(type);
      return json({
        ...d,
        url: url.toString(),
        secure: url.protocol === "https:",
        redirects,
        first,
        elapsed,
        status: res.status,
        when: Date.now(),
      });
    }
    throw new Notice(
      "More than four redirects. Try the final address directly.",
    );
  } catch (e) {
    if (e instanceof Notice)
      return json(
        { error: e.message },
        e.message.includes("limit reached") ? 429 : 422,
      );
    return json(
      {
        error: ctrl.signal.aborted
          ? "The website took too long to respond. Try again later."
          : "We couldn’t read this page. Check its address or try a different public site.",
      },
      502,
    );
  } finally {
    clearTimeout(timer);
  }
}
