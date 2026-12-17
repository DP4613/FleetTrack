import { useEffect, useState } from "react";
import { apiRequest } from "../services/api.js";

const EMPTY_SUMMARY = {
  totals: {
    totalVehicles: 0,
    availableVehicles: 0,
    activeDrivers: 0,
    tripsInProgress: 0,
    tripsToday: 0,
    openMaintenance: 0,
    monthlyMaintenanceCost: 0
  },
  upcomingTrips: [],
  upcomingMaintenance: []
};

export default function Dashboard() {
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/dashboard/summary", { signal: controller.signal })
      .then((response) => setSummary(response.data))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      })
      .finally(() => setBusy(false));
    return () => controller.abort();
  }, []);

  const metrics = [
    { label: "Fleet vehicles", value: summary.totals.totalVehicles, note: `${summary.totals.availableVehicles} available`, color: "mint" },
    { label: "Active drivers", value: summary.totals.activeDrivers, note: "Ready for assignment", color: "blue" },
    { label: "Trips in progress", value: summary.totals.tripsInProgress, note: `${summary.totals.tripsToday} scheduled today`, color: "amber" },
    { label: "Open maintenance", value: summary.totals.openMaintenance, note: `${formatNumber(summary.totals.monthlyMaintenanceCost)} maintenance cost this month`, color: "rose" }
  ];

  return (
    <section className="dashboard-page">
      <div className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">Fleet overview</p>
          <h1>Dashboard</h1>
          <p className="intro">A live snapshot of fleet readiness and the work ahead.</p>
        </div>
        <span className="dashboard-date">
          {new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(new Date())}
        </span>
      </div>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="metric-grid">
        {metrics.map((metric) => (
          <article className="metric-card" key={metric.label}>
            <div className={`metric-icon metric-${metric.color}`} aria-hidden="true" />
            <p className="metric-label">{metric.label}</p>
            <p className="metric-value">{busy ? "—" : metric.value}</p>
            <p className="metric-note">{metric.note}</p>
          </article>
        ))}
      </div>

      <div className="dashboard-section-grid">
        <section className="dashboard-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Next on the route</p>
              <h2>Upcoming trips</h2>
            </div>
            <span className="section-count">{summary.upcomingTrips.length}</span>
          </div>
          {busy ? <p className="empty-state">Loading upcoming trips...</p> : summary.upcomingTrips.length === 0 ? (
            <p className="empty-state">No planned trips in the next seven days.</p>
          ) : (
            <div className="agenda-list">
              {summary.upcomingTrips.map((trip) => (
                <article className="agenda-item" key={trip._id}>
                  <div className="agenda-time">{formatDateTime(trip.scheduledStart)}</div>
                  <div className="agenda-route">
                    <strong>{trip.startLocation} <span aria-hidden="true">→</span> {trip.endLocation}</strong>
                    <span>{trip.vehicleId?.registrationNumber || "Vehicle"} · {trip.driverId?.fullName || "Driver"}</span>
                  </div>
                  <span className="status-pill status-planned">planned</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Service schedule</p>
              <h2>Upcoming maintenance</h2>
            </div>
            <span className="section-count">{summary.upcomingMaintenance.length}</span>
          </div>
          {busy ? <p className="empty-state">Loading maintenance schedule...</p> : summary.upcomingMaintenance.length === 0 ? (
            <p className="empty-state">No upcoming service in the next seven days.</p>
          ) : (
            <div className="agenda-list">
              {summary.upcomingMaintenance.map((record) => (
                <article className="agenda-item" key={record._id}>
                  <div className="agenda-time">{formatDate(record.scheduledDate)}</div>
                  <div className="agenda-route">
                    <strong>{record.vehicleId?.registrationNumber || "Fleet vehicle"}</strong>
                    <span>{record.description}</span>
                  </div>
                  <span className={`status-pill status-${record.status}`}>{record.status.replaceAll("_", " ")}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value || 0);
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}
