import { useEffect, useState } from "react";
import Dashboard from "./components/Dashboard.jsx";
import LoginPage from "./components/LoginPage.jsx";
import ReportsPage from "./components/ReportsPage.jsx";
import ResourceManager from "./components/ResourceManager.jsx";
import { navigation, resources } from "./features/resources.js";
import { apiRequest } from "./services/api.js";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionMessage, setSessionMessage] = useState("");
  const [activeModule, setActiveModule] = useState("dashboard");
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest("/auth/me", { signal: controller.signal })
      .then((response) => {
        setUser(response.data.user);
        setSessionMessage("");
      })
      .catch((error) => {
        if (error.name !== "AbortError" && !error.message.includes("Authentication required")) {
          setSessionMessage("Your session could not be checked. Sign in to continue.");
        }
      })
      .finally(() => setCheckingSession(false));

    return () => controller.abort();
  }, []);

  async function handleLogout() {
    setLogoutError("");
    try {
      await apiRequest("/auth/logout", { method: "POST" });
      setUser(null);
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  if (checkingSession) {
    return (
      <main className="loading-screen">
        <span className="loading-mark">F</span>
        <p>Loading your fleet workspace...</p>
      </main>
    );
  }

  if (!user) {
    return <LoginPage onLogin={setUser} sessionMessage={sessionMessage} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="FleetTrack home">
          <span className="brand-mark" aria-hidden="true">F</span>
          <span>FleetTrack</span>
        </a>
        <div className="account-area">
          <span className="account-email">{user.email}</span>
          <button className="button button-outline" onClick={handleLogout}>Sign out</button>
        </div>
      </header>
      <div className="workspace">
        <nav className="sidebar" aria-label="Main navigation">
          <p className="sidebar-label">Workspace</p>
          {navigation.map((item) => (
            <button
              className={`nav-link${activeModule === item.key ? " active" : ""}`}
              key={item.key}
              onClick={() => {
                setActiveModule(item.key);
                setLogoutError("");
              }}
              aria-current={activeModule === item.key ? "page" : undefined}
            >
              <span className={`nav-icon nav-icon-${item.key}`} aria-hidden="true" />
              {item.label}
            </button>
          ))}
          <div className="sidebar-foot">
            <span className="sidebar-foot-dot" />
            <span>Fleet workspace</span>
          </div>
        </nav>
        <main className="main-content">
          {logoutError && <p className="notice notice-error" role="alert">{logoutError}</p>}
          {resources[activeModule] ? (
            <ResourceManager key={activeModule} resource={resources[activeModule]} />
          ) : activeModule === "dashboard" ? (
            <Dashboard />
          ) : activeModule === "reports" ? (
            <ReportsPage />
          ) : null}
        </main>
      </div>
    </div>
  );
}
