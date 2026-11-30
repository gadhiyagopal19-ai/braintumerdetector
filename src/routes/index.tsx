import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { analyzeReport } from "../lib/analyze.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NeuroScan AI — Brain Tumor Detection" },
      { name: "description", content: "Upload a brain MRI or report and get an AI tumor assessment with simple explanations." },
      { property: "og:title", content: "NeuroScan AI — Brain Tumor Detection" },
      { property: "og:description", content: "Upload a brain MRI or report and get an AI tumor assessment." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const [image, setImage] = useState<string | null>(null);
  const [fileErr, setFileErr] = useState("");
  const analyze = useServerFn(analyzeReport);
  const m = useMutation({ mutationFn: (img: string) => analyze({ data: { image: img } }) });

  function onFile(f: File | undefined) {
    setFileErr("");
    m.reset();
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setFileErr("Please upload a PNG, JPG or WEBP image of the scan or report.");
    if (f.size > 5_000_000) return setFileErr("Image must be under 5 MB.");
    const r = new FileReader();
    r.onload = () => setImage(r.result as string);
    r.readAsDataURL(f);
  }

  const res = m.data?.result;
  const err = fileErr || m.data?.error || (m.error ? "Something went wrong. Please try again." : "");
  const badge =
    res?.tumorDetected === "yes" ? "bg-destructive text-destructive-foreground" :
    res?.tumorDetected === "no" ? "bg-success text-primary-foreground" : "bg-warning text-foreground";

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
        <header className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">NeuroScan AI</p>
          <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-5xl">Brain Tumor Detection</h1>
          <p className="mt-3 text-muted-foreground">Upload a brain MRI/CT image or a photo of a brain report. AI checks for signs of a tumor and explains the result.</p>
        </header>

        <section className="mt-8 rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-primary/40 bg-muted/50 p-6 text-center hover:bg-muted">
            {image ? (
              <img src={image} alt="Uploaded brain scan" className="max-h-72 rounded-lg object-contain" />
            ) : (
              <>
                <span className="text-4xl">🧠</span>
                <span className="mt-2 font-medium text-foreground">Click to upload scan or report</span>
                <span className="text-sm text-muted-foreground">PNG, JPG or WEBP · up to 5 MB</span>
              </>
            )}
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Upload brain report" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <button
            disabled={!image || m.isPending}
            onClick={() => image && m.mutate(image)}
            className="mt-5 w-full rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {m.isPending ? "Analyzing… (takes ~20 seconds)" : "Analyze with AI"}
          </button>
          {err && <p className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}
        </section>

        {res && (
          <section className="mt-6 rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`rounded-full px-4 py-1 text-sm font-bold ${badge}`}>
                {!res.isBrainScan ? "Not a brain scan" : res.tumorDetected === "yes" ? "Tumor detected" : res.tumorDetected === "no" ? "No tumor detected" : "Uncertain"}
              </span>
              <span className="text-sm text-muted-foreground">Confidence: {Math.round(res.confidence)}%</span>
            </div>
            {res.tumorDetected === "yes" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Possible type</p><p className="font-medium text-foreground">{res.tumorType}</p></div>
                <div className="rounded-lg bg-muted p-3"><p className="text-xs text-muted-foreground">Location</p><p className="font-medium text-foreground">{res.location}</p></div>
              </div>
            )}
            <h2 className="mt-5 font-semibold text-foreground">Explanation</h2>
            <p className="mt-1 text-muted-foreground">{res.summary}</p>
            {res.findings.length > 0 && (<><h2 className="mt-5 font-semibold text-foreground">Key findings</h2><ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">{res.findings.map((f, i) => <li key={i}>{f}</li>)}</ul></>)}
            {res.nextSteps.length > 0 && (<><h2 className="mt-5 font-semibold text-foreground">Suggested next steps</h2><ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">{res.nextSteps.map((f, i) => <li key={i}>{f}</li>)}</ul></>)}
          </section>
        )}

        <p className="mt-8 text-center text-xs text-muted-foreground">⚠️ College project for educational purposes only. Not a medical diagnosis — always consult a qualified doctor.</p>
      </div>
    </main>
  );
}
