import { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest, queryString } from "../services/api.js";

const EMPTY_PAGE = { page: 1, limit: 20, total: 0, totalPages: 0 };

export default function ResourceManager({ resource }) {
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGE);
  const [relatedOptions, setRelatedOptions] = useState({});
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formValues, setFormValues] = useState({});

  const query = useMemo(() => queryString({ page, limit: 20, search }), [page, search]);
  const loadRecords = useCallback(async (signal) => {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest(`${resource.endpoint}${query}`, { signal });
      setRecords(response.data);
      setPagination(response.pagination || EMPTY_PAGE);
    } catch (requestError) {
      if (requestError.name !== "AbortError") {
        setError(requestError.message);
      }
    } finally {
      setBusy(false);
    }
  }, [query, resource.endpoint]);

  useEffect(() => {
    const controller = new AbortController();
    loadRecords(controller.signal);
    return () => controller.abort();
  }, [loadRecords]);

  useEffect(() => {
    if (!resource.related?.length) {
      setRelatedOptions({});
      return undefined;
    }

    const controller = new AbortController();
    Promise.all(
      resource.related.map(async (relation) => {
        const response = await apiRequest(`${relation.endpoint}?limit=100`, {
          signal: controller.signal
        });
        return [relation.key, response.data];
      })
    )
      .then((entries) => setRelatedOptions(Object.fromEntries(entries)))
      .catch((requestError) => {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      });

    return () => controller.abort();
  }, [resource]);

  function openCreateForm() {
    setEditing(null);
    setFormValues(
      Object.fromEntries(
        resource.fields.map((field) => [
          field.key,
          field.type === "select" ? field.options[0] : ""
        ])
      )
    );
    setError("");
    setFormOpen(true);
  }

  function openEditForm(record) {
    setEditing(record);
    setFormValues(
      Object.fromEntries(
        resource.fields.map((field) => [
          field.key,
          valueForInput(record[field.key], field)
        ])
      )
    );
    setError("");
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(null);
    setFormValues({});
  }

  async function handleSave(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = buildPayload(formValues, resource.fields);
      const endpoint = editing
        ? `${resource.endpoint}/${editing._id}`
        : resource.endpoint;
      await apiRequest(endpoint, {
        method: editing ? "PATCH" : "POST",
        body: payload
      });
      closeForm();
      await loadRecords();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(record) {
    const label = record[resource.fields[0].key] || resource.singular;
    if (!window.confirm(`Delete this ${resource.singular} (${label})?`)) {
      return;
    }
    setError("");
    try {
      await apiRequest(`${resource.endpoint}/${record._id}`, { method: "DELETE" });
      await loadRecords();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const countLabel = pagination.total === 1 ? resource.singular : `${resource.singular}s`;

  return (
    <section className="resource-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Fleet management</p>
          <h1>{resource.title}</h1>
          <p className="intro">{resource.description}</p>
        </div>
        <button className="button button-primary" onClick={openCreateForm}>
          <span aria-hidden="true">＋</span> Add {resource.singular}
        </button>
      </div>

      <section className="data-card">
        <div className="table-toolbar">
          <form
            className="search-form"
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(searchInput.trim());
            }}
          >
            <label className="sr-only" htmlFor={`search-${resource.endpoint}`}>
              Search {resource.title.toLowerCase()}
            </label>
            <input
              id={`search-${resource.endpoint}`}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={resource.searchPlaceholder}
            />
            <button className="button button-secondary">Search</button>
            {search && (
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setSearchInput("");
                  setSearch("");
                  setPage(1);
                }}
              >
                Clear
              </button>
            )}
          </form>
          <span className="record-count">{pagination.total} {countLabel}</span>
        </div>

        {error && !formOpen && <p className="notice notice-error" role="alert">{error}</p>}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {resource.columns.map((column) => <th key={column.key}>{column.label}</th>)}
                <th className="actions-heading">Actions</th>
              </tr>
            </thead>
            <tbody>
              {busy ? (
                <tr><td className="table-message" colSpan={resource.columns.length + 1}>Loading records...</td></tr>
              ) : records.length === 0 ? (
                <tr>
                  <td className="table-message" colSpan={resource.columns.length + 1}>
                    {search ? "No records match your search." : `No ${resource.title.toLowerCase()} yet. Add your first record to get started.`}
                  </td>
                </tr>
              ) : records.map((record) => (
                <tr key={record._id}>
                  {resource.columns.map((column) => (
                    <td key={column.key}>{renderCell(record[column.key], column)}</td>
                  ))}
                  <td className="row-actions">
                    <button className="text-button" onClick={() => openEditForm(record)}>Edit</button>
                    <button className="text-button text-danger" onClick={() => handleDelete(record)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>
            Page {pagination.totalPages ? pagination.page : 0} of {pagination.totalPages}
          </span>
          <div className="pagination-actions">
            <button
              className="button button-secondary"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || busy}
            >
              Previous
            </button>
            <button
              className="button button-secondary"
              onClick={() => setPage((current) => current + 1)}
              disabled={page >= pagination.totalPages || busy}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {formOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) closeForm();
        }}>
          <section className="form-panel" role="dialog" aria-modal="true" aria-labelledby="form-title">
            <div className="form-heading">
              <div>
                <p className="eyebrow">{editing ? "Update record" : "New record"}</p>
                <h2 id="form-title">{editing ? `Edit ${resource.singular}` : `Add ${resource.singular}`}</h2>
              </div>
              <button className="icon-button" aria-label="Close form" onClick={closeForm} disabled={saving}>×</button>
            </div>
            {error && <p className="notice notice-error" role="alert">{error}</p>}
            <form className="record-form" onSubmit={handleSave}>
              {resource.fields.map((field) => (
                <label className={field.type === "textarea" ? "field-wide" : ""} key={field.key}>
                  {field.label}{field.required && <span className="required-mark"> *</span>}
                  {renderInput(field, formValues[field.key] || "", (value) => {
                    setFormValues((current) => ({ ...current, [field.key]: value }));
                  }, relatedOptions[field.key] || [])}
                </label>
              ))}
              <div className="form-actions field-wide">
                <button type="button" className="button button-secondary" onClick={closeForm} disabled={saving}>Cancel</button>
                <button className="button button-primary" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Save changes" : `Create ${resource.singular}`}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

function renderInput(field, value, onChange, relatedOptions) {
  if (field.type === "textarea") {
    return (
      <textarea
        rows="3"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={1000}
      />
    );
  }

  if (field.type === "select" || field.type === "related") {
    const options = field.type === "select" ? field.options : relatedOptions;
    return (
      <select value={value} onChange={(event) => onChange(event.target.value)} required={field.required}>
        <option value="" disabled>{field.type === "related" ? "Choose a record" : "Choose an option"}</option>
        {options.map((option) => {
          const optionValue = typeof option === "string" ? option : option._id;
          const label = typeof option === "string"
            ? option.replaceAll("_", " ")
            : `${option[field.labelKey] || option.fullName || option.registrationNumber}${option.status ? ` · ${option.status.replaceAll("_", " ")}` : ""}`;
          return <option value={optionValue} key={optionValue}>{label}</option>;
        })}
      </select>
    );
  }

  return (
    <input
      type={field.type || "text"}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      required={field.required}
      min={field.min}
      max={field.max}
      step={field.type === "number" ? "any" : undefined}
    />
  );
}

function buildPayload(values, fields) {
  const payload = {};
  for (const field of fields) {
    const value = values[field.key];
    if (value === undefined || value === "") {
      continue;
    }
    if (field.type === "number") {
      payload[field.key] = Number(value);
    } else if (field.type === "datetime-local") {
      payload[field.key] = new Date(value).toISOString();
    } else {
      payload[field.key] = value;
    }
  }
  return payload;
}

function valueForInput(value, field) {
  if (value === undefined || value === null) {
    return "";
  }
  if (field.type === "related") {
    return typeof value === "object" ? value._id : value;
  }
  if (field.type === "date") {
    return new Date(value).toISOString().slice(0, 10);
  }
  if (field.type === "datetime-local") {
    const date = new Date(value);
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return localDate.toISOString().slice(0, 16);
  }
  return String(value);
}

function renderCell(value, column) {
  if (value === undefined || value === null || value === "") {
    return <span className="muted-value">—</span>;
  }
  if (column.kind === "related") {
    return typeof value === "object" ? value[column.labelKey] || "Record" : value;
  }
  if (column.kind === "status") {
    return <span className={`status-pill status-${String(value).toLowerCase()}`}>{String(value).replaceAll("_", " ")}</span>;
  }
  if (column.kind === "date" || column.kind === "datetime") {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      ...(column.kind === "datetime" ? { timeStyle: "short" } : {})
    }).format(new Date(value));
  }
  return `${column.prefix || ""}${value}${column.suffix || ""}`;
}
