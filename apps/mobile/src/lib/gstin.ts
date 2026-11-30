const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman & Nicobar',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
};
const FORMAT = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function gstinCheckChar(first14: string) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v = CHARS.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v / 36) + (v % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}
export function validateGstin(raw: string): { valid: boolean; error?: string; state?: string; pan?: string } {
  const g = raw.trim().toUpperCase();
  if (g.length !== 15) return { valid: false, error: 'GSTIN must be 15 characters' };
  if (!FORMAT.test(g)) return { valid: false, error: 'Format looks wrong (e.g. 29ABCDE1234F1Z5)' };
  const state = STATE_CODES[g.slice(0, 2)];
  if (!state) return { valid: false, error: 'Unknown state code' };
  if (gstinCheckChar(g.slice(0, 14)) !== g[14]) return { valid: false, error: 'Checksum digit does not match' };
  return { valid: true, state, pan: g.slice(2, 12) };
}
