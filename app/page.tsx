"use client";
import { useState, useEffect, useRef } from "react";
import {
  ScanLine,
  Globe2,
  History,
  Columns2,
  ArrowUpRight,
  Search,
  Accessibility,
  Smartphone,
  Gauge,
  ChevronDown,
  ChevronRight,
  Check,
  TriangleAlert,
  Download,
  RotateCw,
  Trash2,
  FileJson,
  Copy,
  Sparkles,
  BookOpen,
  X,
  LoaderCircle,
  Sun,
  Moon,
} from "lucide-react";
type Raw = {
  url: string;
  when: number;
  first: number;
  elapsed: number;
  title: string;
  status: number;
  bytes: number;
  links: number;
  images: number;
  heading: string;
  paras?: string[];
};
type Row = {
  cat: number;
  name: string;
  ok: boolean;
  evidence: string;
  fix: string;
  weight: number;
};
type Report = Raw & {
  score: number;
  groups: number[];
  checks: Row[];
  summary: string;
  keywords: string[];
};
const axes = ["SEO", "Accessibility", "Mobile", "Performance"];
const icons = [Search, Accessibility, Smartphone, Gauge];
const descriptions = [
  "Titles, search snippets, headings and on-page links.",
  "Image alternatives, language and page structure.",
  "Viewport settings, zoom and image dimensions.",
  "Response time, HTML size and blocking scripts.",
];
const tabs = ["New audit", "History", "Compare"];
const key = "webaudit.reports.v1";
const date = (r: Report) =>
  new Date(r.when).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
function compute(raw: Raw): Promise<Report> {
  return new Promise((resolve, reject) => {
    const w = new Worker("/engine/run.mjs", { type: "module" });
    const timer = setTimeout(
      () => stop("Analysis timed out. Refresh and try again."),
      30000,
    );
    function stop(msg?: string) {
      clearTimeout(timer);
      w.terminate();
      if (msg) reject(new Error(msg));
    }
    w.onerror = () =>
      stop(
        "The analysis engine could not start. Check WebAssembly support and reload.",
      );
    w.onmessage = (e) => {
      stop(e.data.error);
      if (!e.data.error) {
        const { paras, ...facts } = raw;
        resolve({ ...facts, ...e.data });
      }
    };
    w.postMessage(raw);
  });
}
function Wave() {
  return (
    <div className="wave" aria-hidden="true">
      <svg viewBox="0 0 1440 500" preserveAspectRatio="none">
        <defs>
          <linearGradient id="tones">
            <stop stopColor="#7544fb" />
            <stop offset=".22" stopColor="#9167fd" />
            <stop offset=".48" stopColor="#9a89ff" />
            <stop offset=".75" stopColor="#6388ff" />
            <stop offset="1" stopColor="#2586f8" />
          </linearGradient>
        </defs>
        {Array.from({ length: 46 }, (_, i) => (
          <path
            key={i}
            fill="none"
            stroke="url(#tones)"
            opacity={0.45 - i * 0.004}
            strokeWidth="1.2"
            d={
              "M-50 " +
              (80 + i * 7) +
              " C 160 " +
              (52 + i * 8) +
              ", 195 " +
              (446 - i * 3) +
              ", 465 " +
              (327 + i * 1.7) +
              " S 810 " +
              (259 + i * 3) +
              ", 969 " +
              (337 + i) +
              " S 1290 " +
              (82 + i * 8) +
              ", 1490 " +
              (80 + i * 6)
            }
          />
        ))}
      </svg>
    </div>
  );
}
function scoreClass(n: number) {
  return n >= 85 ? "good" : n >= 60 ? "fair" : "weak";
}
function Ring({ score }: { score: number }) {
  return (
    <div
      className={"ring " + scoreClass(score)}
      style={{
        background:
          "conic-gradient(currentColor " + score + "%, var(--line) 0)",
      }}
    >
      <div>
        <b>{score}</b>
        <small>out of 100</small>
      </div>
    </div>
  );
}
function Findings({ r }: { r: Report }) {
  const [group, set] = useState(-1),
    [filter, fset] = useState("All checks"),
    [copied, copy] = useState(false);
  const rows = [...r.checks].sort(
    (a, b) => Number(a.ok) - Number(b.ok) || b.weight - a.weight,
  );
  const chosen = rows.filter(
    (c) =>
      (group === -1 || group === c.cat) &&
      (filter === "All checks" || c.ok === (filter === "Passed")),
  );
  const failed = rows.filter((c) => !c.ok);
  return (
    <>
      <section className="box overview">
        <Ring score={r.score} />
        <div>
          <small className="label">PAGE QUALITY</small>
          <h2>{r.title || new URL(r.url).hostname}</h2>
          <p className="address">{r.url}</p>
          <p>
            {r.checks.length - failed.length} passed · {failed.length} to review
            · {date(r)}
          </p>
        </div>
      </section>
      <div className="four groups">
        {axes.map((x, i) => {
          const Icon = icons[i];
          return (
            <button
              aria-pressed={i === group}
              key={x}
              onClick={() => {
                set(group === i ? -1 : i);
                fset("All checks");
              }}
              className="box"
            >
              <span>
                <Icon />
                {x}
              </span>
              <strong>
                {r.groups[i]}
                <small> / 100</small>
              </strong>
              <div className="track">
                <div
                  className={scoreClass(r.groups[i])}
                  style={{ width: r.groups[i] + "%" }}
                />
              </div>
            </button>
          );
        })}
      </div>
      <div className="metrics">
        <span>{r.first} ms to headers</span>
        <span>{(r.bytes / 1024).toFixed(1)} KB HTML</span>
        <span>{r.images} images</span>
        <span>{r.links} links</span>
        <span>HTTP {r.status}</span>
      </div>
      <section className="box insight">
        <h3>
          <Sparkles />
          Content insights
        </h3>
        {r.summary ? (
          <>
            <p>
              TextRank selected this excerpt from the page. Review it before
              using it in search copy.
            </p>
            <blockquote>{r.summary}</blockquote>
            <div className="row chips">
              <div>
                {r.keywords.map((k) => (
                  <span key={k}>{k}</span>
                ))}
              </div>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(r.summary);
                    copy(true);
                    setTimeout(() => copy(false), 1800);
                  } catch {
                    window.prompt("Copy this excerpt", r.summary);
                  }
                }}
              >
                <Copy />
                {copied ? "Copied" : "Copy excerpt"}
              </button>
            </div>
          </>
        ) : (
          <p>
            There isn’t enough paragraph text in the HTML for an extractive
            summary.
          </p>
        )}
      </section>
      <div className="row filter">
        <h2>
          {group === -1 ? "Audit findings" : axes[group]}{" "}
          <small>{chosen.length}</small>
        </h2>
        <div>
          {group !== -1 && <button onClick={() => set(-1)}>All areas</button>}
          <select
            aria-label="Filter checks"
            value={filter}
            onChange={(e) => fset(e.target.value)}
          >
            <option>All checks</option>
            <option>Needs work</option>
            <option>Passed</option>
          </select>
        </div>
      </div>
      <section className="box findings">
        {chosen.map((c, i) => (
          <details key={c.name} open={!c.ok && i === 0}>
            <summary>
              {c.ok ? (
                <Check className="good" />
              ) : (
                <TriangleAlert className="fair" />
              )}
              <b>{c.name}</b>
              <small>{axes[c.cat]}</small>
              <span className={c.ok ? "good" : "fair"}>
                {c.ok ? "Passed" : ["", "Low", "Medium", "High"][c.weight]}
              </span>
              <ChevronDown />
            </summary>
            <div>
              <p>{c.evidence}</p>
              {!c.ok && (
                <p>
                  <b>Suggested fix</b> · {c.fix}
                </p>
              )}
            </div>
          </details>
        ))}
        {!chosen.length && (
          <p className="empty">No checks match these filters.</p>
        )}
      </section>
      <section className="forprint">
        {rows.map((c) => (
          <div key={c.name}>
            <b>
              {c.name} · {c.ok ? "Passed" : "Review"}
            </b>
            <p>{c.evidence}</p>
            {!c.ok && <p>{c.fix}</p>}
          </div>
        ))}
      </section>
      <p className="fine">
        Based on the initial HTML, without running the website’s JavaScript.
        Timings are from one server request, not Core Web Vitals. These checks
        do not certify accessibility or predict search rankings.
      </p>
    </>
  );
}
function Compare({
  saved,
  open,
}: {
  saved: Report[];
  open: (r: Report) => void;
}) {
  const [first, a] = useState(1),
    [second, b] = useState(0);
  const l = saved[first],
    r = saved[second];
  if (!l || !r) return <p>Run two audits to compare.</p>;
  return (
    <>
      <div className="duo">
        {[l, r].map((item, i) => (
          <section className="box" key={i}>
            <label>
              {i ? "Second report" : "First report"}
              <select
                value={i ? second : first}
                onChange={(e) => (i ? b : a)(+e.target.value)}
              >
                {saved.map((v, j) => (
                  <option key={v.when} value={j}>
                    {j + 1}. {new URL(v.url).hostname} · {date(v)}
                  </option>
                ))}
              </select>
            </label>
            <Ring score={item.score} />
            <p>{item.url}</p>
            <button onClick={() => open(item)}>Open report</button>
          </section>
        ))}
      </div>
      {l === r ? (
        <p>Choose two different reports.</p>
      ) : (
        <section className="box table">
          {[...axes, "Overall"].map((label, i) => {
            const v = l.groups[i] ?? l.score,
              w = r.groups[i] ?? r.score;
            return (
              <div key={i}>
                <b>{label}</b>
                <span>{v}</span>
                <span>{w}</span>
                <b className={w === v ? "" : w > v ? "good" : "weak"}>
                  {w > v ? "+" : ""}
                  {w - v}
                </b>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
function Guide({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="guide">
        <div className="row">
          <h2>How audits work</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        <h3>One public page</h3>
        <p>
          WebAudit requests the submitted HTML and follows up to four redirects.
          Use a public page you’re allowed to assess. Never submit private or
          signed links. Documents over 2 MB and sites that block automated
          access cannot be scored.
        </p>
        <h3>What we measure</h3>
        <p>
          Python checks markup and response data. Mobile checks cover viewport,
          zoom and image sizing. Link checks cover same-page fragments. Scripts,
          other pages and subresources are never loaded.
        </p>
        <h3>Score and priorities</h3>
        <p>
          The percentage of applicable points earned, rounded to a whole number. High,
          medium and low priority checks carry 3, 2 and 1 points respectively.
          The thresholds are practical guidelines. A page with little
          server-rendered content may have limited findings.
        </p>
        <h3>Content analysis</h3>
        <p>
          TextRank ranks up to 40 sentences by shared words to extract a
          representative passage and topics. It works best on English text.
          Fixes are based on the checks that failed.
        </p>
        <h3>Privacy and history</h3>
        <p>
          The last 20 reports stay in this browser until cleared. The service
          uses short-lived hashed rate-limit counters. Hosting providers and
          visited sites may log requests. Clearing history removes only this
          browser’s reports.
        </p>
      </div>
    </dialog>
  );
}
export default function Page() {
  const [dark, theme] = useState(false),
    [view, tab] = useState(0),
    [saved, save] = useState<Report[]>([]),
    [report, show] = useState<Report | null>(null);
  const [url, input] = useState(""),
    [busy, load] = useState(""),
    [error, fail] = useState(""),
    [info, guide] = useState(false),
    [warning, warn] = useState("");
  const active = useRef(false);
  useEffect(() => {
    try {
      theme(localStorage.getItem("wa.theme") === "dark");
      const items = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(items)) save(items);
    } catch {
      warn("Browser storage is unavailable. Export your report to keep it.");
    }
  }, []);
  function persist(next: Report[]) {
    save(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      warn("History could not be saved to this device.");
    }
  }
  function move(i: number) {
    tab(i);
    show(null);
    fail("");
    window.scrollTo(0, 0);
  }
  function open(r: Report) {
    move(0);
    show(r);
    input(r.url);
  }
  async function run(value: string) {
    if (active.current) return;
    if (!value.trim()) {
      fail("Enter a website URL first.");
      return;
    }
    active.current = true;
    input(value);
    move(0);
    load("Fetching page");
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: value.trim() }),
        signal: AbortSignal.timeout(23000),
      });
      const raw = (await res.json().catch(() => null)) as
        | (Raw & { error?: string })
        | null;
      if (!res.ok || !raw || !raw.url)
        throw new Error(
          raw?.error || "No report returned. Check the address and retry.",
        );
      load("Running Python checks");
      const r = await compute(raw);
      persist([r, ...saved].slice(0, 20));
      open(r);
    } catch (e) {
      fail(
        e instanceof Error
          ? e.message
          : "The audit could not finish. Try again.",
      );
    } finally {
      active.current = false;
      load("");
    }
  }
  function download(r: Report) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(r, null, 2)], { type: "application/json" }),
    );
    a.download = "webaudit-" + new URL(r.url).hostname + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  return (
    <div className={"app " + (dark ? "dark" : "")}>
      <header>
        <div className="bar">
          <button
            disabled={!!busy}
            className="brand"
            onClick={() => {
              move(0);
              input("");
            }}
          >
            <img src="/favicon.svg" alt="" />
            WebAudit<span>AI</span>
          </button>
          <nav>
            {tabs.map((t, i) => {
              const Icon = [ScanLine, History, Columns2][i];
              return (
                <button
                  key={t}
                  disabled={!!busy}
                  aria-current={view === i ? "page" : undefined}
                  onClick={() => {
                    move(i);
                    if (i === 0) input("");
                  }}
                >
                  <Icon />
                  {t}
                </button>
              );
            })}
          </nav>
          <div className="tools">
            <button onClick={() => guide(true)} aria-label="How it works">
              <BookOpen />
              <span>How it works</span>
            </button>
            <button
              aria-label="Toggle theme"
              onClick={() => {
                theme(!dark);
                try {
                  localStorage.setItem("wa.theme", dark ? "light" : "dark");
                } catch {}
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      {warning && <p className="fine">{warning}</p>}
      {view === 0 && !report ? (
        <main>
          <section className="intro">
            <Wave />
            <div className="center">
              <div className="tag">
                <Sparkles />
                AI-powered website analysis
              </div>
              <h1>
                How healthy is <em>your website?</em>
              </h1>
              <p>
                Check SEO, accessibility, mobile readiness and performance.
                <br className="break" /> Get a prioritized list of fixes in one
                report.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(url);
                }}
              >
                <Globe2 />
                <input
                  aria-label="Website URL"
                  inputMode="url"
                  autoCapitalize="none"
                  autoComplete="url"
                  spellCheck={false}
                  value={url}
                  maxLength={1600}
                  onChange={(e) => {
                    input(e.target.value);
                    fail("");
                  }}
                  disabled={!!busy}
                  placeholder="Enter a website URL"
                />
                <button disabled={!!busy} className="primary">
                  {busy ? <LoaderCircle className="spin" /> : <ScanLine />}
                  {busy ? "Auditing…" : "Run audit"}
                </button>
              </form>
              {error && <div role="alert">{error}</div>}
              {busy ? (
                <div className="trying" role="status">
                  {busy}…
                </div>
              ) : (
                <div className="trying">
                  Try{" "}
                  <button onClick={() => run("https://www.iana.org/")}>
                    iana.org
                  </button>
                  <button
                    onClick={() =>
                      run("https://en.wikipedia.org/wiki/Internet")
                    }
                  >
                    wikipedia.org
                  </button>
                  <button onClick={() => run("https://developer.mozilla.org/en-US/")}>
                    MDN Web Docs
                  </button>
                </div>
              )}
            </div>
          </section>
          <section className="content checks">
            <h2>What we check</h2>
            <div className="four">
              {axes.map((x, i) => {
                const Icon = icons[i];
                return (
                  <div className={"box check c" + i} key={x}>
                    <div className="art">
                      <Icon />
                    </div>
                    <h3>{x}</h3>
                    <p>{descriptions[i]}</p>
                  </div>
                );
              })}
            </div>
          </section>
        </main>
      ) : (
        <main className="content dashboard">
          {report ? (
            <>
              <div className="row action">
                <h1>Audit report</h1>
                <div>
                  <button onClick={() => run(report.url)}>
                    <RotateCw />
                    Re-run
                  </button>
                  <button onClick={() => download(report)}>
                    <FileJson />
                    JSON
                  </button>
                  <button className="primary" onClick={() => window.print()}>
                    <Download />
                    Save PDF
                  </button>
                </div>
              </div>
              <Findings r={report} />
            </>
          ) : (
            <>
              <div className="row action">
                <h1>{view === 1 ? "Audit history" : "Compare reports"}</h1>
                {view === 1 && saved.length > 0 && (
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          "Clear all saved reports in this browser?",
                        )
                      )
                        persist([]);
                    }}
                  >
                    <Trash2 />
                    Clear history
                  </button>
                )}
              </div>
              {saved.length < view ? (
                <div className="box empty">
                  <History />
                  <h3>
                    {view === 1 ? "No reports saved yet" : "Two reports needed"}
                  </h3>
                  <p>
                    {view === 1
                      ? "Your last 20 audits will appear in this browser."
                      : "Audit two URLs or run a page again after making changes."}
                  </p>
                  <button className="primary" onClick={() => move(0)}>
                    New audit
                  </button>
                </div>
              ) : view === 2 ? (
                <Compare saved={saved} open={open} />
              ) : (
                <>
                  <p>Up to 20 reports saved in this browser.</p>
                  <div className="box history">
                    {saved.map((r, i) => (
                      <div className="row entry" key={r.when}>
                        <button onClick={() => open(r)}>
                          <b className={scoreClass(r.score)}>{r.score}</b>
                          <div>
                            <strong>{r.url}</strong>
                            <p>{date(r)}</p>
                          </div>
                          <ChevronRight />
                        </button>
                        <button
                          aria-label={"Delete report " + (i + 1)}
                          onClick={() => persist(saved.filter((t) => t !== r))}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </main>
      )}
      <footer>
        <div className="content row">
          <span>
            WebAudit AI · Built by{" "}
            <a href="https://github.com/yogesh9o9">
              Yogesh <ArrowUpRight />
            </a>
          </span>
          <a href="https://github.com/yogesh9o9/WebAudit-AI">Source on GitHub <ArrowUpRight /></a>
          <button onClick={() => guide(true)}>Methodology & privacy</button>
        </div>
      </footer>
      {info && <Guide close={() => guide(false)} />}
    </div>
  );
}
