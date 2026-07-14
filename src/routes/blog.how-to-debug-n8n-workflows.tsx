import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/blog/how-to-debug-n8n-workflows")({
  head: () => ({
    meta: [
      { title: "How to Debug n8n Workflows: A Step-by-Step Guide" },
      {
        name: "description",
        content:
          "Learn to debug n8n workflow executions: read execution logs, spot failing nodes, inspect input/output data, and fix common errors using a visual execution graph.",
      },
      {
        property: "og:title",
        content: "How to Debug n8n Workflows: A Step-by-Step Guide",
      },
      {
        property: "og:description",
        content:
          "Step-by-step tutorial for troubleshooting n8n workflow executions — interpret logs, isolate failing nodes, and fix errors with the execution visualizer.",
      },
      { property: "og:type", content: "article" },
    ],
  }),
  component: BlogDebugGuide,
});

function BlogDebugGuide() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 text-foreground">
      <nav className="mb-6 text-sm text-muted-foreground">
        <Link to="/" className="hover:underline">Home</Link>
        <span className="mx-2">/</span>
        <span>Blog</span>
      </nav>

      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <h1 className="text-3xl font-bold tracking-tight">
          How to Debug n8n Workflows: A Step-by-Step Guide
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A practical walkthrough for troubleshooting failing n8n workflow executions —
          reading logs, isolating the broken node, and fixing the root cause.
        </p>

        <h2>Why n8n workflows fail</h2>
        <p>
          Most n8n workflow failures fall into a handful of buckets: bad credentials,
          upstream API errors, malformed data between nodes, timeouts, and expressions
          that reference fields that don't exist on the current item. The execution log
          is where each of those shows up first, so learning to read it end-to-end is
          the single highest-leverage debugging skill.
        </p>

        <h2>Step 1: Open the failing execution</h2>
        <p>
          In your n8n instance, open <strong>Executions</strong>, filter by
          <em> Error</em>, and click the run you want to inspect. Every execution stores
          the input and output JSON for each node that ran, plus the error object for
          the node that failed. Export the execution JSON and drop it into the{" "}
          <Link to="/" className="underline">execution visualizer</Link> to see the
          whole run as a graph.
        </p>

        <h2>Step 2: Find the failing node</h2>
        <p>
          In the visualizer, failing nodes are highlighted in red and the flow lines
          show exactly which branch executed. Click the red node to open its data
          panel — you get the request it made, the response it received, and the error
          message n8n recorded. That's usually enough to identify the category of
          failure.
        </p>

        <h2>Step 3: Interpret the error</h2>
        <ul>
          <li><strong>401 / 403</strong> — expired or missing credentials. Reconnect the credential and retry.</li>
          <li><strong>429</strong> — rate limit. Add a Wait node or batch items with SplitInBatches.</li>
          <li><strong>Cannot read properties of undefined</strong> — an expression is pointing at a field the current item doesn't have. Inspect the previous node's output.</li>
          <li><strong>Node did not finish executing</strong> — timeout or crashed sub-workflow. Check execution and HTTP request timeouts.</li>
        </ul>

        <h2>Step 4: Inspect data between nodes</h2>
        <p>
          The most common n8n bug is a shape mismatch: node A emits an object with an
          <code> items</code> array, but node B expects a flat array. Open both nodes
          in the visualizer and compare the source node's output against what the
          failing node actually received. If they don't line up, add a Set or Code node
          in between to reshape the data.
        </p>

        <h2>Step 5: Reproduce with pinned data</h2>
        <p>
          Once you've found the offending item, pin it as the input to the failing node
          and re-run just that node. This avoids re-triggering upstream API calls and
          lets you iterate on the fix in seconds instead of minutes.
        </p>

        <h2>Step 6: Add guardrails so it doesn't happen again</h2>
        <ul>
          <li>Wrap flaky nodes in <strong>Continue On Fail</strong> and branch to an error handler.</li>
          <li>Use an <strong>Error Trigger</strong> workflow to notify Slack or email when any workflow fails.</li>
          <li>Validate incoming payloads with an IF or Code node before the first API call.</li>
        </ul>

        <h2>Reading n8n documentation efficiently</h2>
        <p>
          The official n8n documentation covers every node's inputs, outputs, and error
          modes. When a specific node keeps failing, jump straight to its docs page and
          scan the <em>Common issues</em> section — it usually names the exact error
          you're seeing and the fix.
        </p>

        <h2>Debug faster with the visualizer</h2>
        <p>
          Paste any execution JSON into the{" "}
          <Link to="/" className="underline">n8n Execution Log Visualizer</Link> to see
          the run as a graph, click through each node's data, and pinpoint where a
          workflow went off the rails without scrolling through raw JSON.
        </p>
      </article>
    </main>
  );
}
