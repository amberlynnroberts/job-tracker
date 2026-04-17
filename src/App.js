import React, { useEffect, useMemo, useState } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC9uzJw41y_4sLMO5sUYmydjmvP43EG0VM",
  authDomain: "projects-6a062.firebaseapp.com",
  projectId: "projects-6a062",
  storageBucket: "projects-6a062.firebasestorage.app",
  messagingSenderId: "100869387843",
  appId: "1:100869387843:web:f88c00b065aae7044846f6",
  measurementId: "G-G841BM0BJG"
};

const STORAGE_KEY = "jobs_react_clean_v5";

const todayString = () => new Date().toISOString().slice(0, 10);

const emptyForm = {
  house: "",
  job: "",
  type: "hourly",
  rate: "",
  hours: "",
  materials: "",
  status: "active",
  notes: "",
  firstEntryDate: todayString(),
};

const emptyEntryForm = {
  date: todayString(),
  hours: "",
  materials: "",
  notes: "",
};

const emptyPaymentForm = {
  date: todayString(),
  amount: "",
  notes: "",
};

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "";
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString();
  } catch {
    return value;
  }
}

function getDb() {
  const hasConfig = Object.values(firebaseConfig).every(Boolean);
  if (!hasConfig) return null;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return getFirestore(app);
}

function totalForJob(job) {
  if (job.type === "hourly") {
    const entries = Array.isArray(job.entries) ? job.entries : [];
    return entries.reduce((sum, entry) => sum + Number(job.rate || 0) * Number(entry.hours || 0), 0);
  }
  return Number(job.rate || 0);
}

function totalHoursForJob(job) {
  if (job.type !== "hourly") return 0;
  const entries = Array.isArray(job.entries) ? job.entries : [];
  return entries.reduce((sum, entry) => sum + Number(entry.hours || 0), 0);
}

function totalEntryMaterials(job) {
  const entries = Array.isArray(job.entries) ? job.entries : [];
  return entries.reduce((sum, entry) => sum + Number(entry.materials || 0), 0);
}

function totalPaymentsForJob(job) {
  const payments = Array.isArray(job.payments) ? job.payments : [];
  return payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
}

function profitForJob(job) {
  if (job.type === "hourly") {
    return totalForJob(job) - totalEntryMaterials(job);
  }
  return totalForJob(job) - Number(job.materials || 0);
}

function balanceForJob(job) {
  return totalForJob(job) - totalPaymentsForJob(job);
}

function paymentLabel(job) {
  if (balanceForJob(job) <= 0) return "paid";
  if (totalPaymentsForJob(job) > 0) return "partial";
  return "unpaid";
}

function cardStyle(extra = {}) {
  return {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 22,
    boxShadow: "0 10px 30px rgba(15,23,42,0.06)",
    ...extra,
  };
}

function buttonStyle(kind = "primary") {
  const base = {
    border: "none",
    borderRadius: 14,
    padding: "12px 16px",
    fontWeight: 700,
    cursor: "pointer",
    fontSize: 14,
  };

  if (kind === "secondary") return { ...base, background: "#e2e8f0", color: "#0f172a" };
  if (kind === "danger") return { ...base, background: "#fee2e2", color: "#b91c1c" };
  if (kind === "ghost") return { ...base, background: "#f8fafc", color: "#334155", border: "1px solid #e2e8f0" };
  return { ...base, background: "#2563eb", color: "white" };
}

function inputStyle() {
  return {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 14,
    border: "1px solid #d1d5db",
    fontSize: 14,
    background: "white",
    boxSizing: "border-box",
  };
}

function badgeStyle(type, value) {
  const base = {
    display: "inline-block",
    padding: "6px 10px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    textTransform: "capitalize",
  };

  if (type === "status") {
    return value === "active"
      ? { ...base, background: "#ffedd5", color: "#c2410c" }
      : { ...base, background: "#dcfce7", color: "#166534" };
  }

  if (type === "paid") {
    if (value === "paid") return { ...base, background: "#dcfce7", color: "#166534" };
    if (value === "partial") return { ...base, background: "#fef3c7", color: "#92400e" };
    return { ...base, background: "#fee2e2", color: "#b91c1c" };
  }

  return { ...base, background: "#eff6ff", color: "#1d4ed8" };
}

function StatCard({ title, value }) {
  return (
    <div style={cardStyle({ padding: 20 })}>
      <div style={{ color: "#64748b", fontSize: 13, marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 28, fontWeight: 800, color: "#0f172a" }}>{value}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 8, color: "#0f172a" }}>
        {label}
      </label>
      {children}
    </div>
  );
}

function InfoBox({ label, value }) {
  return (
    <div style={{ background: "#f8fafc", borderRadius: 14, padding: 12 }}>
      <div style={{ fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8, color: "#64748b", marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, color: "#0f172a" }}>{value}</div>
    </div>
  );
}

export default function JobTrackerClean() {
  const [jobs, setJobs] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [entryForm, setEntryForm] = useState(emptyEntryForm);
  const [paymentForm, setPaymentForm] = useState(emptyPaymentForm);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [selectedPaymentJobId, setSelectedPaymentJobId] = useState("");
  const [syncKey, setSyncKey] = useState("amber-jobs");
  const [cloudMessage, setCloudMessage] = useState("Local save is on. Add Firebase config to enable cloud sync.");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const migrated = Array.isArray(parsed)
          ? parsed.map((job) => {
              const payments = Array.isArray(job.payments)
                ? job.payments
                : Number(job.paidAmount || 0) > 0
                ? [{ id: crypto.randomUUID(), date: job.createdAt || todayString(), amount: Number(job.paidAmount || 0), notes: "" }]
                : [];
              if (job.type === "hourly") {
                const entries = Array.isArray(job.entries)
                  ? job.entries
                  : Number(job.hours || 0) > 0
                  ? [{ id: crypto.randomUUID(), date: job.createdAt || todayString(), hours: Number(job.hours || 0), materials: Number(job.materials || 0), notes: job.notes || "" }]
                  : [];
                return { ...job, entries, payments, materials: 0 };
              }
              return { ...job, payments };
            })
          : [];
        setJobs(migrated);
      } catch {
        setJobs([]);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
  }, [jobs]);

  const stats = useMemo(() => {
    const totalEarned = jobs.reduce((sum, job) => sum + totalForJob(job), 0);
    const totalProfit = jobs.reduce((sum, job) => sum + profitForJob(job), 0);
    const activeCount = jobs.filter((job) => job.status === "active").length;
    const unpaidCount = jobs.filter((job) => balanceForJob(job) > 0).length;
    const houseCount = new Set(jobs.map((job) => job.house.trim()).filter(Boolean)).size;
    return { totalEarned, totalProfit, activeCount, unpaidCount, houseCount };
  }, [jobs]);

  const activeJobs = useMemo(() => jobs.filter((job) => job.status === "active"), [jobs]);
  const hourlyJobs = useMemo(() => jobs.filter((job) => job.type === "hourly"), [jobs]);
  const selectedJob = useMemo(() => jobs.find((job) => job.id === selectedJobId) || null, [jobs, selectedJobId]);
  const selectedPaymentJob = useMemo(() => jobs.find((job) => job.id === selectedPaymentJobId) || null, [jobs, selectedPaymentJobId]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesSearch = !q || [job.house, job.job, job.notes, job.status, String(totalPaymentsForJob(job)), String(balanceForJob(job))].join(" ").toLowerCase().includes(q);
      const matchesTab = tab === "all" ? true : tab === "active" ? job.status === "active" : job.status === "completed";
      return matchesSearch && matchesTab;
    });
  }, [jobs, search, tab]);

  function updateForm(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function addJob() {
    if (!form.house.trim() || !form.job.trim()) return;
    if (!form.rate || Number(form.rate) <= 0) return;
    if (form.type === "hourly" && Number(form.hours) < 0) return;

    const newJob = {
      ...form,
      id: crypto.randomUUID(),
      rate: Number(form.rate || 0),
      hours: 0,
      materials: form.type === "flat" ? Number(form.materials || 0) : 0,
      payments: [],
      entries:
        form.type === "hourly" && Number(form.hours || 0) > 0
          ? [{ id: crypto.randomUUID(), date: form.firstEntryDate || todayString(), hours: Number(form.hours || 0), materials: Number(form.materials || 0), notes: form.notes || "" }]
          : [],
      createdAt: new Date().toISOString(),
    };

    setJobs((prev) => [newJob, ...prev]);
    if (newJob.type === "hourly") setSelectedJobId(newJob.id);
    setSelectedPaymentJobId(newJob.id);
    setForm({ ...emptyForm, firstEntryDate: todayString() });
    setEntryForm({ ...emptyEntryForm, date: todayString() });
  }

  function addEntryToJob() {
    if (!selectedJob) return;
    if (!entryForm.hours || Number(entryForm.hours) <= 0) return;

    const newEntry = {
      id: crypto.randomUUID(),
      date: entryForm.date || todayString(),
      hours: Number(entryForm.hours || 0),
      materials: Number(entryForm.materials || 0),
      notes: entryForm.notes || "",
    };

    setJobs((prev) => prev.map((job) => (job.id === selectedJob.id ? { ...job, entries: [...(job.entries || []), newEntry] } : job)));
    setEntryForm({ ...emptyEntryForm, date: todayString() });
  }

  function addPaymentToJob() {
    if (!selectedPaymentJob) return;
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) return;

    const newPayment = {
      id: crypto.randomUUID(),
      date: paymentForm.date || todayString(),
      amount: Number(paymentForm.amount || 0),
      notes: paymentForm.notes || "",
    };

    setJobs((prev) => prev.map((job) => (job.id === selectedPaymentJob.id ? { ...job, payments: [...(job.payments || []), newPayment] } : job)));
    setPaymentForm({ ...emptyPaymentForm, date: todayString() });
  }

  function deleteJob(id) {
    setJobs((prev) => prev.filter((job) => job.id !== id));
    if (selectedJobId === id) {
      setSelectedJobId("");
      setEntryForm({ ...emptyEntryForm, date: todayString() });
    }
    if (selectedPaymentJobId === id) {
      setSelectedPaymentJobId("");
      setPaymentForm({ ...emptyPaymentForm, date: todayString() });
    }
  }

  function deleteEntry(jobId, entryId) {
    setJobs((prev) => prev.map((job) => (job.id === jobId ? { ...job, entries: (job.entries || []).filter((entry) => entry.id !== entryId) } : job)));
  }

  function deletePayment(jobId, paymentId) {
    setJobs((prev) => prev.map((job) => (job.id === jobId ? { ...job, payments: (job.payments || []).filter((payment) => payment.id !== paymentId) } : job)));
  }

  function toggleStatus(id) {
    setJobs((prev) => prev.map((job) => (job.id === id ? { ...job, status: job.status === "active" ? "completed" : "active" } : job)));
  }

  async function saveToCloud() {
    try {
      const db = getDb();
      if (!db) {
        setCloudMessage("Add Firebase config in App.js first.");
        return;
      }
      await setDoc(doc(db, "jobs", syncKey), { jobs, updatedAt: new Date().toISOString() });
      setCloudMessage("Saved to cloud successfully.");
    } catch {
      setCloudMessage("Cloud save failed. Check Firebase config and Firestore permissions.");
    }
  }

  async function loadFromCloud() {
    try {
      const db = getDb();
      if (!db) {
        setCloudMessage("Add Firebase config in App.js first.");
        return;
      }
      const snap = await getDoc(doc(db, "jobs", syncKey));
      if (snap.exists()) {
        setJobs(snap.data().jobs || []);
        setCloudMessage("Loaded jobs from cloud.");
      } else {
        setCloudMessage("No cloud data found for that sync key yet.");
      }
    } catch {
      setCloudMessage("Cloud load failed. Check Firebase config and Firestore permissions.");
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: window.innerWidth < 640 ? 12 : 24, fontFamily: "Arial, Helvetica, sans-serif" }}>
      <div style={{ maxWidth: 1280, margin: "0 auto" }}>
        <div style={{ marginBottom: 24, display: "flex", flexDirection: window.innerWidth < 640 ? "column" : "row", flexWrap: "wrap", gap: 16, justifyContent: "space-between", alignItems: window.innerWidth < 640 ? "stretch" : "end" }}>
          <div>
            <div style={{ display: "inline-block", padding: "8px 12px", borderRadius: 999, background: "white", border: "1px solid #e2e8f0", fontSize: 13, fontWeight: 700, marginBottom: 12 }}>
              Job Tracker Pro
            </div>
            <h1 style={{ margin: 0, fontSize: window.innerWidth < 640 ? 28 : 40, lineHeight: 1.1, color: "#0f172a" }}>Contractor job dashboard</h1>
            <p style={{ marginTop: 10, color: "#64748b", fontSize: 16, maxWidth: 700 }}>
              Track every house, active project, what is owed, what has been paid, material costs, profit, and dated multi-day hourly entries.
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: window.innerWidth < 640 ? "column" : "row", gap: 10, flexWrap: "wrap" }}>
            <button onClick={saveToCloud} style={buttonStyle("primary")}>Save Cloud</button>
            <button onClick={loadFromCloud} style={buttonStyle("secondary")}>Load Cloud</button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 24 }}>
          <StatCard title="Total earned" value={formatMoney(stats.totalEarned)} />
          <StatCard title="Profit" value={formatMoney(stats.totalProfit)} />
          <StatCard title="Active jobs" value={String(stats.activeCount)} />
          <StatCard title="Still owed" value={String(stats.unpaidCount)} />
          <StatCard title="Houses" value={String(stats.houseCount)} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 900 ? "1fr" : "minmax(320px, 420px) minmax(0, 1fr)", gap: 24 }}>
          <div style={{ display: "grid", gap: 24 }}>
            <div style={cardStyle({ padding: 24 })}>
              <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 24, color: "#0f172a" }}>Add a job</h2>
              <p style={{ marginTop: 0, marginBottom: 20, color: "#64748b", fontSize: 14 }}>Create the job once, then keep adding hours to it over multiple days.</p>

              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "1fr 1fr", gap: 14 }}>
                  <Field label="House / Client">
                    <input style={inputStyle()} value={form.house} onChange={(e) => updateForm("house", e.target.value)} placeholder="Johnson House" />
                  </Field>
                  <Field label="Job name">
                    <input style={inputStyle()} value={form.job} onChange={(e) => updateForm("job", e.target.value)} placeholder="Tile shower walls" />
                  </Field>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "1fr 1fr", gap: 14 }}>
                  <Field label="Pay type">
                    <select style={inputStyle()} value={form.type} onChange={(e) => updateForm("type", e.target.value)}>
                      <option value="hourly">Hourly</option>
                      <option value="flat">Per job</option>
                    </select>
                  </Field>
                  <Field label={form.type === "hourly" ? "Hourly rate" : "Job amount"}>
                    <input style={inputStyle()} type="number" value={form.rate} onChange={(e) => updateForm("rate", e.target.value)} placeholder="0.00" />
                  </Field>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "1fr 1fr", gap: 14 }}>
                  <Field label="First entry date">
                    <input style={inputStyle()} type="date" value={form.firstEntryDate} onChange={(e) => updateForm("firstEntryDate", e.target.value)} disabled={form.type !== "hourly"} />
                  </Field>
                  <Field label="First entry hours">
                    <input style={{ ...inputStyle(), background: form.type === "hourly" ? "white" : "#f1f5f9" }} type="number" value={form.hours} onChange={(e) => updateForm("hours", e.target.value)} placeholder="0" disabled={form.type !== "hourly"} />
                  </Field>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "1fr 1fr", gap: 14 }}>
                  <Field label={form.type === "hourly" ? "First entry materials" : "Materials cost"}>
                    <input style={inputStyle()} type="number" value={form.materials} onChange={(e) => updateForm("materials", e.target.value)} placeholder="0.00" />
                  </Field>
                  <Field label="Status">
                    <select style={inputStyle()} value={form.status} onChange={(e) => updateForm("status", e.target.value)}>
                      <option value="active">Active</option>
                      <option value="completed">Completed</option>
                    </select>
                  </Field>
                </div>

                <Field label="Notes">
                  <textarea style={{ ...inputStyle(), minHeight: 90, resize: "vertical" }} value={form.notes} onChange={(e) => updateForm("notes", e.target.value)} placeholder="Optional note" />
                </Field>

                <button onClick={addJob} style={buttonStyle("primary")}>Add job</button>
              </div>
            </div>

            <div style={cardStyle({ padding: 24 })}>
              <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 24, color: "#0f172a" }}>Add hours to a job</h2>
              <p style={{ marginTop: 0, marginBottom: 16, color: "#64748b", fontSize: 14 }}>For jobs that take multiple days, add a dated entry here.</p>

              <div style={{ display: "grid", gap: 14 }}>
                <Field label="Select hourly job">
                  <select style={inputStyle()} value={selectedJobId} onChange={(e) => setSelectedJobId(e.target.value)}>
                    <option value="">Choose a job</option>
                    {hourlyJobs.map((job) => (
                      <option key={job.id} value={job.id}>{job.house} — {job.job}</option>
                    ))}
                  </select>
                </Field>

                <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "1fr 1fr", gap: 14 }}>
                  <Field label="Entry date">
                    <input style={inputStyle()} type="date" value={entryForm.date} onChange={(e) => setEntryForm((prev) => ({ ...prev, date: e.target.value }))} />
                  </Field>
                  <Field label="Hours for this entry">
                    <input style={inputStyle()} type="number" value={entryForm.hours} onChange={(e) => setEntryForm((prev) => ({ ...prev, hours: e.target.value }))} placeholder="0" />
                  </Field>
                </div>

                <Field label="Materials for this entry">
                  <input style={inputStyle()} type="number" value={entryForm.materials} onChange={(e) => setEntryForm((prev) => ({ ...prev, materials: e.target.value }))} placeholder="0.00" />
                </Field>

                <Field label="Entry notes">
                  <textarea style={{ ...inputStyle(), minHeight: 90, resize: "vertical" }} value={entryForm.notes} onChange={(e) => setEntryForm((prev) => ({ ...prev, notes: e.target.value }))} placeholder="What did you do this day?" />
                </Field>

                <button onClick={addEntryToJob} style={buttonStyle("primary")}>Add hours entry</button>
              </div>
            </div>

            <div style={cardStyle({ padding: 24 })}>
              <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 24, color: "#0f172a" }}>Add payment</h2>
              <p style={{ marginTop: 0, marginBottom: 16, color: "#64748b", fontSize: 14 }}>Record a dated payment after the job is created.</p>

              <div style={{ display: "grid", gap: 14 }}>
                <Field label="Select job">
                  <select style={inputStyle()} value={selectedPaymentJobId} onChange={(e) => setSelectedPaymentJobId(e.target.value)}>
                    <option value="">Choose a job</option>
                    {jobs.map((job) => (
                      <option key={job.id} value={job.id}>{job.house} — {job.job}</option>
                    ))}
                  </select>
                </Field>

                <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "1fr 1fr", gap: 14 }}>
                  <Field label="Payment date">
                    <input style={inputStyle()} type="date" value={paymentForm.date} onChange={(e) => setPaymentForm((prev) => ({ ...prev, date: e.target.value }))} />
                  </Field>
                  <Field label="Payment amount">
                    <input style={inputStyle()} type="number" value={paymentForm.amount} onChange={(e) => setPaymentForm((prev) => ({ ...prev, amount: e.target.value }))} placeholder="0.00" />
                  </Field>
                </div>

                <Field label="Payment note">
                  <input style={inputStyle()} value={paymentForm.notes} onChange={(e) => setPaymentForm((prev) => ({ ...prev, notes: e.target.value }))} placeholder="Cash, Zelle, deposit, etc." />
                </Field>

                <button onClick={addPaymentToJob} style={buttonStyle("primary")}>Add payment</button>
              </div>
            </div>

            <div style={cardStyle({ padding: 24 })}>
              <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 24, color: "#0f172a" }}>Cloud sync</h2>
              <p style={{ marginTop: 0, marginBottom: 16, color: "#64748b", fontSize: 14 }}>Use a sync key to save and load jobs from Firestore.</p>
              <Field label="Sync key">
                <input style={inputStyle()} value={syncKey} onChange={(e) => setSyncKey(e.target.value)} placeholder="amber-jobs" />
              </Field>
              <div style={{ marginTop: 14, padding: 14, borderRadius: 16, background: "#f8fafc", color: "#475569", fontSize: 14 }}>{cloudMessage}</div>
            </div>
          </div>

          <div style={{ display: "grid", gap: 24 }}>
            <div style={cardStyle({ padding: 24 })}>
              <div style={{ display: "flex", flexDirection: window.innerWidth < 640 ? "column" : "row", flexWrap: "wrap", gap: 14, justifyContent: "space-between", alignItems: window.innerWidth < 640 ? "stretch" : "center", marginBottom: 18 }}>
                <div>
                  <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 24, color: "#0f172a" }}>Jobs overview</h2>
                  <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>Search and filter your current and completed jobs.</p>
                </div>
                <input style={{ ...inputStyle(), width: window.innerWidth < 640 ? "100%" : 280 }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jobs, houses, notes..." />
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
                <button onClick={() => setTab("all")} style={tab === "all" ? buttonStyle("primary") : buttonStyle("ghost")}>All</button>
                <button onClick={() => setTab("active")} style={tab === "active" ? buttonStyle("primary") : buttonStyle("ghost")}>Active</button>
                <button onClick={() => setTab("completed")} style={tab === "completed" ? buttonStyle("primary") : buttonStyle("ghost")}>Completed</button>
              </div>

              <div style={{ display: "grid", gap: 14 }}>
                {filteredJobs.length === 0 ? (
                  <div style={{ padding: 36, border: "1px dashed #cbd5e1", borderRadius: 18, textAlign: "center", color: "#64748b" }}>No jobs found.</div>
                ) : (
                  filteredJobs.map((job) => (
                    <div key={job.id} style={{ border: "1px solid #e2e8f0", borderRadius: 18, padding: 18, background: "white" }}>
                      <div style={{ display: "flex", flexDirection: window.innerWidth < 640 ? "column" : "row", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                        <div style={{ flex: 1, minWidth: window.innerWidth < 640 ? "100%" : 240 }}>
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 8 }}>
                            <div style={{ fontSize: window.innerWidth < 640 ? 18 : 20, fontWeight: 800, color: "#0f172a" }}>{job.house}</div>
                            <span style={badgeStyle("status", job.status)}>{job.status}</span>
                            <span style={badgeStyle("paid", paymentLabel(job))}>{paymentLabel(job)}</span>
                            <span style={badgeStyle("type", job.type)}>{job.type === "hourly" ? "Hourly" : "Per job"}</span>
                          </div>
                          <div style={{ fontSize: 15, fontWeight: 700, color: "#334155", marginBottom: 10 }}>{job.job}</div>
                          {job.notes ? <div style={{ color: "#64748b", fontSize: 14, marginBottom: 12 }}>{job.notes}</div> : null}

                          <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr 1fr" : "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginBottom: 12 }}>
                            <InfoBox label="Total" value={formatMoney(totalForJob(job))} />
                            <InfoBox label="Profit" value={formatMoney(profitForJob(job))} />
                            <InfoBox label="Paid" value={formatMoney(totalPaymentsForJob(job))} />
                            <InfoBox label="Still owed" value={formatMoney(balanceForJob(job))} />
                            <InfoBox label="Entries" value={job.type === "hourly" ? String((job.entries || []).length) : "1"} />
                            <InfoBox label="Hours" value={job.type === "hourly" ? String(totalHoursForJob(job)) : "—"} />
                          </div>

                          {job.type === "hourly" && (job.entries || []).length > 0 ? (
                            <div style={{ marginBottom: 12 }}>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#475569", marginBottom: 8 }}>Time entries</div>
                              <div style={{ display: "grid", gap: 8 }}>
                                {(job.entries || []).map((entry) => (
                                  <div key={entry.id} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: 12, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                    <div>
                                      <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>{formatDate(entry.date)} · {entry.hours} hours</div>
                                      <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>Materials: {formatMoney(entry.materials)}</div>
                                      {entry.notes ? <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>{entry.notes}</div> : null}
                                    </div>
                                    <button onClick={() => deleteEntry(job.id, entry.id)} style={buttonStyle("danger")}>Delete entry</button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}

                          {(job.payments || []).length > 0 ? (
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#475569", marginBottom: 8 }}>Payments</div>
                              <div style={{ display: "grid", gap: 8 }}>
                                {(job.payments || []).map((payment) => (
                                  <div key={payment.id} style={{ background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 14, padding: 12, display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                                    <div>
                                      <div style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>{formatDate(payment.date)} · {formatMoney(payment.amount)}</div>
                                      {payment.notes ? <div style={{ fontSize: 13, color: "#64748b", marginTop: 4 }}>{payment.notes}</div> : null}
                                    </div>
                                    <button onClick={() => deletePayment(job.id, payment.id)} style={buttonStyle("danger")}>Delete payment</button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>

                        <div style={{ display: "flex", flexDirection: window.innerWidth < 640 ? "column" : "row", gap: 10, flexWrap: "wrap", alignItems: window.innerWidth < 640 ? "stretch" : "start" }}>
                          {job.type === "hourly" ? <button onClick={() => setSelectedJobId(job.id)} style={buttonStyle("ghost")}>Add hours</button> : null}
                          <button onClick={() => setSelectedPaymentJobId(job.id)} style={buttonStyle("ghost")}>Add payment</button>
                          <button onClick={() => toggleStatus(job.id)} style={buttonStyle("secondary")}>
                            {job.status === "active" ? "Mark completed" : "Reopen"}
                          </button>
                          <button onClick={() => deleteJob(job.id)} style={buttonStyle("danger")}>Delete</button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div style={cardStyle({ padding: 24 })}>
              <h2 style={{ marginTop: 0, marginBottom: 6, fontSize: 24, color: "#0f172a" }}>Active jobs</h2>
              <p style={{ marginTop: 0, marginBottom: 16, color: "#64748b", fontSize: 14 }}>Quick view of jobs still in progress.</p>
              <div style={{ display: "grid", gridTemplateColumns: window.innerWidth < 640 ? "1fr" : "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                {activeJobs.length === 0 ? (
                  <div style={{ padding: 30, border: "1px dashed #cbd5e1", borderRadius: 18, textAlign: "center", color: "#64748b" }}>No active jobs yet.</div>
                ) : (
                  activeJobs.map((job) => (
                    <div key={job.id} style={{ borderRadius: 18, background: "#f8fafc", padding: 16, border: "1px solid #e2e8f0" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 8 }}>
                        <div style={{ fontWeight: 800, color: "#0f172a" }}>{job.house}</div>
                        <span style={badgeStyle("paid", paymentLabel(job))}>{paymentLabel(job)}</span>
                      </div>
                      <div style={{ color: "#475569", fontSize: 14, marginBottom: 12 }}>{job.job}</div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}>
                        <span style={{ color: "#64748b" }}>Current total</span>
                        <span style={{ fontWeight: 800, color: "#0f172a" }}>{formatMoney(totalForJob(job))}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}>
                        <span style={{ color: "#64748b" }}>Paid</span>
                        <span style={{ fontWeight: 700, color: "#0f172a" }}>{formatMoney(totalPaymentsForJob(job))}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, marginBottom: 6 }}>
                        <span style={{ color: "#64748b" }}>Still owed</span>
                        <span style={{ fontWeight: 700, color: "#0f172a" }}>{formatMoney(balanceForJob(job))}</span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                        <span style={{ color: "#64748b" }}>Hours</span>
                        <span style={{ fontWeight: 700, color: "#0f172a" }}>{job.type === "hourly" ? totalHoursForJob(job) : "—"}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
