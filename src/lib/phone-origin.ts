export async function phoneOrigin(pageUrl: URL): Promise<string> {
  const hostname = pageUrl.hostname;
  if (hostname !== "localhost" && hostname !== "127.0.0.1" && hostname !== "::1") {
    return pageUrl.origin;
  }
  const port = pageUrl.port || (pageUrl.protocol === "https:" ? "443" : "80");
  const { networkInterfaces } = await import("node:os");
  const addresses: string[] = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) {
      const family = entry.family as string | number;
      if ((family !== "IPv4" && family !== 4) || entry.internal || entry.address.startsWith("169.254.")) {
        continue;
      }
      addresses.push(entry.address);
    }
  }
  const address =
    addresses.find((item) => item.startsWith("192.168.")) ??
    addresses.find((item) => item.startsWith("10.")) ??
    addresses[0];
  return address ? `http://${address}:${port}` : pageUrl.origin;
}
