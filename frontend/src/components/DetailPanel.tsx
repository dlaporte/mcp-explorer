import { useStore } from "../store";
import { ToolDetail } from "./ToolDetail";
import { ResourceDetail } from "./ResourceDetail";
import { PromptDetail } from "./PromptDetail";

export function DetailPanel() {
  const { selection, connected } = useStore();

  if (!connected) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        <div className="text-center">
          <p className="text-2xl mb-2">MCP Explorer</p>
          <p className="text-sm">
            Enter a server URL and click Connect to get started.
          </p>
        </div>
      </div>
    );
  }

  if (!selection) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        <p className="text-sm">Select a tool, resource, or prompt from the sidebar.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      {selection.type === "tool" && <ToolDetail />}
      {selection.type === "resource" && <ResourceDetail />}
      {selection.type === "prompt" && <PromptDetail />}
    </div>
  );
}
