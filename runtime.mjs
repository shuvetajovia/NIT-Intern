// Use trusted deployment configuration, not arbitrary proxy headers, for HTTPS origin checks.
export function requestOrigin(host, env = {}, port = 3000) {
  if (env.PUBLIC_ORIGIN) return new URL(env.PUBLIC_ORIGIN).origin;
  if (env.CODESPACES === "true" && env.CODESPACE_NAME && env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN) {
    return `https://${env.CODESPACE_NAME}-${port}.${env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}`;
  }
  return `http://${host}`;
}
