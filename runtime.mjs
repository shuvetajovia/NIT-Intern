// Use trusted deployment configuration, not arbitrary proxy headers, for HTTPS origin checks.
export function requestOrigin(host, env = {}, port = 3000) {
  if (env.PUBLIC_ORIGIN) return new URL(env.PUBLIC_ORIGIN).origin;
  if (env.CODESPACES === "true" && env.CODESPACE_NAME && env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
    return `https://${env.CODESPACE_NAME}-${port}.${env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`;
  }
  return `http://${host}`;
}

// Forwarders may present a loopback origin to the local HTTP server.
// Explicitly allow only this server's loopback port, never arbitrary forwarded headers.
export function trustedOrigins(host, env = {}, port = 3000) {
  return [...new Set([
    requestOrigin(host, env, port),
    `http://localhost:${port}`,
    `http://127.0.0.1:${port}`,
    `http://[::1]:${port}`,
  ])];
}
