import { BlockList, isIPv4, isIPv6 } from 'node:net';

const blockedV4 = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], // "dit netwerk"
  ['10.0.0.0', 8], // privé
  ['100.64.0.0', 10], // CGNAT
  ['127.0.0.0', 8], // loopback
  ['168.63.129.16', 32], // interne dienst van Azure
  ['169.254.0.0', 16], // link-local, met cloud metadata
  ['172.16.0.0', 12], // privé
  ['192.0.0.0', 24], // IETF-protocollen
  ['192.0.2.0', 24], // documentatie
  ['192.88.99.0', 24], // oude 6to4-relay
  ['192.168.0.0', 16], // privé
  ['198.18.0.0', 15], // netwerktests
  ['198.51.100.0', 24], // documentatie
  ['203.0.113.0', 24], // documentatie
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // gereserveerd en broadcast
] as const) {
  blockedV4.addSubnet(network, prefix, 'ipv4');
}

// Bij IPv6 omgekeerd: alleen 2000::/3 is publiek. Zo vallen ::1, fc00::/7, fe80::/10, multicast,
// IPv4-mapped (::ffff:0:0/96) en NAT64 (64:ff9b::/96) vanzelf af.
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');

const blockedV6 = new BlockList();
for (const [network, prefix] of [
  ['2001::', 23], // IETF-protocollen, met Teredo
  ['2001:db8::', 32], // documentatie
  ['2002::', 16], // 6to4: bevat een IPv4-adres
  ['3fff::', 20], // documentatie
] as const) {
  blockedV6.addSubnet(network, prefix, 'ipv6');
}

/** Alles wat geen gewoon publiek IP-adres is, geeft `false`. */
export function isPublicAddress(address: string): boolean {
  if (isIPv4(address)) return !blockedV4.check(address, 'ipv4');
  if (!isIPv6(address) || address.includes('%')) return false;
  return publicV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
}
