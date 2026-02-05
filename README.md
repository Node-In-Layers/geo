# Geography - Node In Layers

![Unit Tests](https://github.com/node-in-layers/geo/actions/workflows/ut.yml/badge.svg?branch=main)
[![Coverage Status](https://coveralls.io/repos/github/Node-In-Layers/geo/badge.svg?branch=try-again)](https://coveralls.io/github/Node-In-Layers/geo?branch=try-again)

<img src="./public/nil.png" width="160" height="150" />

---

# Domains Available

## geo - Core types, services, models and libs.

### How To Use

```typescript
// ./config.base.mts
```

## measurements - services and libs for making measurements on geo objects.

```typescript
import { geo, measurements } = import('@node-in-layers/geo')

```

# MCP Development Server

Node In Layers Geo ships with an MCP server for AI based development. It provides knowledge entries for the AI to have specific examples of how to work with and manipulate the data/features in this system.

## Quick Start

You can setup the server by setting up Cursor (or similar) with this configuration.

```json
{
  "mcpServers": {
    "node-in-layers-geo": {
      "command": "npx",
      "args": ["-y", "@node-in-layers/geo-knowledge-mcp"]
    }
  }
}
```

You can learn more about this here [Knowledge MCP](./knowledge-mcp/README.md)
