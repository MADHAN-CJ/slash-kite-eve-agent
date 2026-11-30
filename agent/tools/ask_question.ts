import { disableTool } from "eve/tools";

// The v2 UI has no screen for a parked question (the prototype has none): the analyst asks in
// plain text and offers choices as ui:followups chips instead (agent/instructions.md).
export default disableTool();
