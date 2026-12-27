export interface McpIdentity {
  userId: number;
  scope: "mcp";
}

export interface McpAuthContext extends McpIdentity {
  token: string;
}
