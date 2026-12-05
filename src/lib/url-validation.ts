export type UrlValidation =
  | { ok: true; url: string; hostname: string }
  | { ok: false; error: string };

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "127.0.0.1",
  "0.0.0.0",
  "::1",
  "[::1]",
  "metadata.google.internal",
]);

const BLOCKED_TLDS = [".local", ".internal", ".localhost", ".test", ".invalid", ".onion"];

function isPrivateIpv4(host: string) {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  if ([a, Number(m[2]), Number(m[3]), Number(m[4])].some((n) => n > 255)) return true;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(host: string) {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (!h.includes(":")) return false;
  return (
    h === "::" ||
    h === "::1" ||
    h.startsWith("fc") ||
    h.startsWith("fd") ||
    h.startsWith("fe80") ||
    h.startsWith("::ffff:")
  );
}

export function validateUrl(input: unknown): UrlValidation {
  if (typeof input !== "string") return { ok: false, error: "Please enter a website URL." };
  const trimmed = input.trim();

  if (!trimmed) return { ok: false, error: "Please enter a website URL." };
  if (trimmed.length > 2000) return { ok: false, error: "That URL is too long (max 2000 characters)." };
  if (/\s/.test(trimmed)) return { ok: false, error: "A URL cannot contain spaces." };

  const scheme = trimmed.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
  if (scheme && scheme !== "http" && scheme !== "https") {
    return { ok: false, error: `Unsupported protocol "${scheme}:". Only http:// and https:// are allowed.` };
  }

  let url: URL;
  try {
    url = new URL(scheme ? trimmed : `https://${trimmed}`);
  } catch {
    return { ok: false, error: "That doesn't look like a valid URL. Example: https://example.com" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Only http:// and https:// URLs can be analyzed." };
  }
  if (url.username || url.password) {
    return { ok: false, error: "URLs with embedded credentials are not allowed." };
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return { ok: false, error: "The URL is missing a hostname." };

  if (BLOCKED_HOSTNAMES.has(host) || BLOCKED_TLDS.some((t) => host.endsWith(t))) {
    return { ok: false, error: "Local and internal hostnames cannot be analyzed." };
  }
  if (isPrivateIpv4(host) || isPrivateIpv6(host)) {
    return { ok: false, error: "Private or reserved IP addresses cannot be analyzed." };
  }

  const isIpLiteral = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
  if (!isIpLiteral && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(host)) {
    return { ok: false, error: "Enter a full domain name, for example https://example.com" };
  }

  if (url.port && !["80", "443", ""].includes(url.port)) {
    return { ok: false, error: "Only standard web ports (80 and 443) are supported." };
  }

  url.hash = "";
  return { ok: true, url: url.toString(), hostname: host };
}