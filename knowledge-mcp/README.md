# Development Mcp Tool for Node in Layers Geo

Whenever you build a system using node in layers geo, you can use this MCP tool to teach the AI how to actually interact and work with your node in layers system.

## How To Use

You can use this as a CLI MCP tool with any normal AI service. Here is an example used with Cursor.

```json
{
  "mcpServers": {
    "node-in-layers-core": {
      "command": "npx",
      "args": ["-y", "@node-in-layers/geo-knowledge-mcp"]
    }
  }
}
```

### Selecting a specific version.

If you want the development knowledge to match the version of Node In Layers Geo you are using, you can put it in the npx command.

```json
{
  "mcpServers": {
    "node-in-layers-core": {
      "command": "npx",
      "args": ["-y", "@node-in-layers/geo-knowledge-mcp@1.10.10"]
    }
  }
}
```
