/** Прапор країни (емодзі) за назвою країни — українською або англійською. Для невідомої країни — null. */
import { COUNTRIES } from '@/lib/countries';

const ISO: Record<string, string> = {
  Ukraine: 'UA', Czechia: 'CZ', Poland: 'PL', Germany: 'DE', Slovakia: 'SK', Austria: 'AT', Hungary: 'HU', Romania: 'RO',
  Moldova: 'MD', Bulgaria: 'BG', Lithuania: 'LT', Latvia: 'LV', Estonia: 'EE', Finland: 'FI', Sweden: 'SE', Norway: 'NO',
  Denmark: 'DK', Netherlands: 'NL', Belgium: 'BE', Luxembourg: 'LU', France: 'FR', Spain: 'ES', Portugal: 'PT', Italy: 'IT',
  Switzerland: 'CH', Liechtenstein: 'LI', 'United Kingdom': 'GB', Ireland: 'IE', Iceland: 'IS', Greece: 'GR', Cyprus: 'CY',
  Malta: 'MT', Croatia: 'HR', Slovenia: 'SI', Serbia: 'RS', 'Bosnia and Herzegovina': 'BA', Montenegro: 'ME',
  'North Macedonia': 'MK', Albania: 'AL', Kosovo: 'XK', Georgia: 'GE', Armenia: 'AM', Azerbaijan: 'AZ', Turkey: 'TR',
  Israel: 'IL', 'United Arab Emirates': 'AE', 'Saudi Arabia': 'SA', Qatar: 'QA', Egypt: 'EG', Morocco: 'MA', Tunisia: 'TN',
  'South Africa': 'ZA', 'United States': 'US', Canada: 'CA', Mexico: 'MX', Brazil: 'BR', Argentina: 'AR', Chile: 'CL',
  Colombia: 'CO', China: 'CN', Japan: 'JP', 'South Korea': 'KR', India: 'IN', Vietnam: 'VN', Thailand: 'TH', Indonesia: 'ID',
  Singapore: 'SG', Philippines: 'PH', Kazakhstan: 'KZ', Uzbekistan: 'UZ', Australia: 'AU', 'New Zealand': 'NZ',
};

export function flagOf(country: string | null | undefined): string | null {
  const v = (country || '').trim().toLowerCase();
  if (!v) return null;
  const c = COUNTRIES.find((x) => x.uk.toLowerCase() === v || x.en.toLowerCase() === v);
  const code = c ? ISO[c.en] : undefined;
  if (!code || code.length !== 2) return null;
  return String.fromCodePoint(...code.split('').map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}
