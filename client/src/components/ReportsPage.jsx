import { useEffect, useState } from "react";
import { apiRequest, queryString } from "../services/api.js";

function defaultRange() {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10)
  };
}

export default function ReportsPage() {
  const [range, setRange] = useState(defaultRange);
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [submittedRange, setSubmittedRange] = useState(range);

  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError("");
    apiRequest(`/reports${queryString(submittedRange)}`, { signal: controller.signal })
      .then((response) => setReport(response.data))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      })
      .finally(() => setBusy(false));
    return () => controller.abort();
  }, [submittedRange]);

  function updateRange(event) {
    setRange((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function submitRange(event) {
    event.preventDefault();
    setSubmittedRange({ ...range });
  }

  const maxVehicleTrips = Math.max(1, ...(report?.byVehicle || []).map((vehicle) => vehicle.tripCount));
  const maxCategoryCost = Math.max(1, ...(report?.maintenanceByCategory || []).map((item) => item.totalCost));

  return (
    <section className="reports-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Fleet insights</p>
          <h1>Reports</h1>
          <p className="intro">Review trip activity, fleet utilization, and maintenance spend for a selected period.</p>
        </div>
      </div>

      <form className="report-filter" onSubmit={submitRange}>
        <label>
          From
          <input type="date" name="from" value={range.from} onChange={updateRange} required />
        </label>
        <label>
          To
          <input type="date" name="to" value={range.to} onChange={updateRange} required />
        </label>
        <button className="button button-primary" disabled={busy}>Apply period</button>
        {report && <span className="report-period">{formatDate(report.period.from)} – {formatDate(report.period.to)}</span>}
      </form>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="report-metric-grid">
        <ReportMetric label="Total trips" value={busy ? "—" : report?.trips.totalTrips ?? 0} note={`${report?.trips.completedTrips ?? 0} completed`} />
        <ReportMetric label="Distance covered" value={busy ? "—" : `${formatNumber(report?.trips.totalDistanceKm ?? 0)} km`} note="Recorded trip distance" />
        <ReportMetric label="Vehicle utilization" value={busy ? "—" : `${report?.utilization.percent ?? 0}%`} note={`${report?.utilization.vehiclesUsed ?? 0} of ${report?.utilization.activeVehicles ?? 0} active vehicles used`} />
        <ReportMetric label="Maintenance cost" value={busy ? "—" : formatNumber(report?.maintenance.totalCost ?? 0)} note={`${report?.maintenance.completedRecords ?? 0} completed services`} />
      </div>

      <div className="report-grid">
        <section className="dashboard-card report-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Vehicle activity</p>
              <h2>Trips by vehicle</h2>
            </div>
          </div>
          {busy ? <p className="empty-state">Loading report...</p> : !report?.byVehicle.length ? (
            <p className="empty-state">No vehicle trip activity in this period.</p>
          ) : (
            <div className="bar-list">
              {report.byVehicle.map((vehicle) => (
                <div className="bar-row" key={vehicle.vehicleId}>
                  <div className="bar-label">
                    <strong>{vehicle.registrationNumber}</strong>
                    <span>{vehicle.make} {vehicle.model} · {vehicle.tripCount} trips · {formatNumber(vehicle.distanceKm)} km</span>
                  </div>
                  <div className="bar-track">
                    <span style={{ width: `${Math.min(100, (vehicle.tripCount / maxVehicleTrips) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-card report-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Service costs</p>
              <h2>Maintenance by category</h2>
            </div>
          </div>
          {busy ? <p className="empty-state">Loading report...</p> : !report?.maintenanceByCategory.length ? (
            <p className="empty-state">No maintenance records in this period.</p>
          ) : (
            <div className="bar-list">
              {report.maintenanceByCategory.map((item) => (
                <div className="bar-row" key={item._id}>
                  <div className="bar-label">
                    <strong>{capitalize(item._id)}</strong>
                    <span>{item.recordCount} records · {formatNumber(item.totalCost)} cost</span>
                  </div>
                  <div className="bar-track bar-track-amber">
                    <span style={{ width: `${Math.min(100, (item.totalCost / maxCategoryCost) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="dashboard-card report-card driver-report">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Trip assignments</p>
              <h2>Driver activity</h2>
            </div>
          </div>
          {busy ? <p className="empty-state">Loading report...</p> : !report?.byDriver.length ? (
            <p className="empty-state">No driver trip activity in this period.</p>
          ) : (
            <div className="driver-table-wrap">
              <table>
                <thead>
                  <tr><th>Driver</th><th>Trips</th><th>Completed</th><th>Distance</th></tr>
                </thead>
                <tbody>
                  {report.byDriver.map((driver) => (
                    <tr key={driver.driverId}>
                      <td>{driver.fullName}</td>
                      <td>{driver.tripCount}</td>
                      <td>{driver.completedTrips}</td>
                      <td>{formatNumber(driver.distanceKm)} km</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </section>
  );
}

function ReportMetric({ label, value, note }) {
  return (
    <article className="metric-card report-metric">
      <p className="metric-label">{label}</p>
      <p className="metric-value">{value}</p>
      <p className="metric-note">{note}</p>
    </article>
  );
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value || 0);
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(`${value}T00:00:00Z`));
}

function capitalize(value = "") {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
