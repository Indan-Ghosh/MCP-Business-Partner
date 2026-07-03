declare module "@sap/xsenv" {
  export function getServices(query: Record<string, any>): Record<string, any>;
  export function loadEnv(path?: string): void;
  export function filterServices(query: Record<string, any>): any[];
  export function serviceCredentials(query: Record<string, any>): any;
}
