import { useState } from "react";
import { HomePage } from "./pages/HomePage";
import { RunTestPage } from "./pages/RunTestPage";

type Tab = "home" | "run-test";

function App() {
  const [tab, setTab] = useState<Tab>("home");

  return (
    <div className="app-shell">
      <nav className="app-nav">
        <button
          type="button"
          className={tab === "home" ? "active" : ""}
          onClick={() => setTab("home")}
        >
          Home
        </button>
        <button
          type="button"
          className={tab === "run-test" ? "active" : ""}
          onClick={() => setTab("run-test")}
        >
          Run Test
        </button>
      </nav>

      {tab === "home" ? <HomePage /> : <RunTestPage />}
    </div>
  );
}

export default App;
