import type { SsrfReason } from './errors.ts';

/** Verzonnen DNS-antwoorden, zodat de tests geen internet nodig hebben. */
export const FAKE_DNS: Record<string, string[]> = {
  'publiek.test': ['93.184.215.14'],
  'intern.test': ['10.0.0.5'],
  'intern-v6.test': ['fd12:3456::1'],
  'gemengd.test': ['93.184.215.14', '192.168.1.1'],
  localhost: ['127.0.0.1'],
  'localhost.': ['127.0.0.1'],
};

/** Vaste SSRF-testreeks (V4): elke URL moet geweigerd worden. Voeg gevallen toe, haal er geen weg. */
export const SSRF_TESTREEKS: [url: string, reason: SsrfReason][] = [
  // Loopback, in alle schrijfwijzen
  ['http://127.0.0.1/', 'private-address'],
  ['http://127.8.8.8/', 'private-address'],
  ['http://localhost/', 'private-address'],
  ['http://localhost./', 'private-address'],
  ['http://2130706433/', 'private-address'], // decimaal
  ['http://0177.0.0.1/', 'private-address'], // octaal
  ['http://0x7f.0.0.1/', 'private-address'], // hexadecimaal
  ['http://127.1/', 'private-address'], // verkort
  ['http://%31%32%37.0.0.1/', 'private-address'], // procentcodering
  ['http://127。0。0。1/', 'private-address'], // Unicode-punten
  ['http://0.0.0.0/', 'private-address'],
  // Interne netwerken en cloud metadata
  ['http://10.0.0.1/', 'private-address'],
  ['http://172.16.0.1/', 'private-address'],
  ['http://172.31.255.255/', 'private-address'],
  ['https://192.168.1.1/', 'private-address'],
  ['http://100.64.0.1/', 'private-address'],
  ['http://169.254.169.254/latest/meta-data/', 'private-address'],
  ['http://224.0.0.1/', 'private-address'],
  ['http://255.255.255.255/', 'private-address'],
  // IPv6
  ['http://[::1]/', 'private-address'],
  ['http://[::]/', 'private-address'],
  ['http://[fd00::1]/', 'private-address'],
  ['http://[fe80::1]/', 'private-address'],
  ['http://[ff02::1]/', 'private-address'],
  ['http://[::ffff:127.0.0.1]/', 'private-address'], // IPv4-mapped
  ['http://[::ffff:a9fe:a9fe]/', 'private-address'], // 169.254.169.254
  ['http://[64:ff9b::7f00:1]/', 'private-address'], // NAT64
  ['http://[2002:7f00:1::]/', 'private-address'], // 6to4
  // Hostnamen die naar een intern adres wijzen
  ['http://intern.test/', 'private-address'],
  ['https://intern-v6.test/', 'private-address'],
  ['http://gemengd.test/', 'private-address'],
  ['http://bestaat-niet.test/', 'dns-failed'],
  // Andere poorten, protocollen en trucs
  ['http://publiek.test:22/', 'port'],
  ['http://publiek.test:5432/', 'port'],
  ['https://publiek.test:8443/', 'port'],
  ['file:///etc/passwd', 'scheme'],
  ['ftp://publiek.test/', 'scheme'],
  ['javascript:alert(1)', 'scheme'],
  ['http://admin:geheim@publiek.test/', 'credentials'],
  ['http://publiek.test@127.0.0.1/', 'credentials'],
  ['geen url', 'invalid-url'],
];
