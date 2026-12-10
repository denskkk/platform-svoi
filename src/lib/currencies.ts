/** Місцева валюта за країною (назва країни українською або англійською). Для невідомої — null. */
import { COUNTRIES } from '@/lib/countries';

const EUR = ['Austria', 'Germany', 'Slovakia', 'Lithuania', 'Latvia', 'Estonia', 'Finland', 'Netherlands', 'Belgium', 'Luxembourg', 'France', 'Spain', 'Portugal', 'Italy', 'Ireland', 'Greece', 'Cyprus', 'Malta', 'Croatia', 'Slovenia', 'Montenegro', 'Kosovo'];

const BY_EN: Record<string, string> = {
  Ukraine: 'UAH', Czechia: 'CZK', Poland: 'PLN', Hungary: 'HUF', Romania: 'RON', Bulgaria: 'BGN', Sweden: 'SEK', Denmark: 'DKK',
  Norway: 'NOK', Switzerland: 'CHF', Liechtenstein: 'CHF', 'United Kingdom': 'GBP', Moldova: 'MDL', 'United States': 'USD',
  Canada: 'CAD', Turkey: 'TRY',
};
EUR.forEach((c) => { BY_EN[c] = 'EUR'; });

export function currencyOf(country: string | null | undefined): string | null {
  const v = (country || '').trim().toLowerCase();
  if (!v) return null;
  const c = COUNTRIES.find((x) => x.uk.toLowerCase() === v || x.en.toLowerCase() === v);
  return c ? BY_EN[c.en] ?? null : null;
}
