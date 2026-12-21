/**
 * The /markets MCP serves several data sources ("channels") from one endpoint
 * and requires each `run_python` / `create_watcher` call to name one. This app
 * offers Kite only, so every call it makes is pinned to that channel; the model
 * never chooses a data source here.
 */
export const KITE_CHANNEL = 'kite';
