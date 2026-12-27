declare module 'virtual:cloudflare-web-analytics' {
  export const beaconCDN: string;
  export const cachedBeacon: { src: string; integrity: string } | null;
}
