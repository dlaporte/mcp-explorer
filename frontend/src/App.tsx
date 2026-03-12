import { useEffect } from "react";
import { ConnectionBar } from "./components/ConnectionBar";
import { Sidebar } from "./components/Sidebar";
import { DetailPanel } from "./components/DetailPanel";
import { ParameterStorePanel } from "./components/ParameterStorePanel";
import { OAuthCallback } from "./components/OAuthCallback";
import { useStore } from "./store";

function App() {
  const checkStatus = useStore((s) => s.checkStatus);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  // Handle OAuth callback route
  if (window.location.pathname === "/oauth/callback") {
    return <OAuthCallback />;
  }

  return (
    <div className="h-screen flex flex-col bg-gray-900 text-white">
      <ConnectionBar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <DetailPanel />
      </div>
      <ParameterStorePanel />
    </div>
  );
}

export default App;
